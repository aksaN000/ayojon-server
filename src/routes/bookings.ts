import { Router } from "express";
import type { Document, Filter, ObjectId } from "mongodb";
import { z } from "zod";
import { clientUrl } from "../config.js";
import { collections, toObjectId } from "../db.js";
import { verifyOwner, verifyRenter, verifyToken } from "../middleware/auth.js";
import { HttpError } from "../middleware/errors.js";
import { bookingFor, checkCode } from "../services/codes.js";
import { cancellationRefund, startInstant } from "../services/cancellation.js";
import { confirmPaidSession, refundBooking } from "../services/payments.js";
import { HOLD_MINUTES, reserve } from "../services/reserve.js";
import { stripe, toPoisha } from "../services/stripe.js";
import { BOOKING_STATUSES, type BookingDoc } from "../types.js";
import { bookingSchema } from "../validation.js";

const router = Router();

const pageQuery = z.object({
  status: z.enum(BOOKING_STATUSES).optional().catch(undefined),
  page: z.coerce.number().int().min(1).catch(1),
  limit: z.coerce.number().int().min(1).max(50).catch(10),
});

const photosSchema = z.object({
  photos: z.array(z.url({ message: "Invalid photo link" })).min(1, "Please add at least one photo").max(6, "Add at most 6 photos"),
  note: z.string().trim().max(500, "Note is too long").default(""),
});

router.post("/checkout", verifyToken, verifyRenter, async (req, res) => {
  const data = bookingSchema.parse(req.body);
  const booking = await reserve({
    equipmentId: toObjectId(data.equipmentId)!,
    customer: { id: req.user!.id, name: req.user!.name, email: req.user!.email, image: req.user!.image ?? null },
    start: data.startDate,
    end: data.endDate,
    quantity: data.quantity,
    hours: data.hours,
    contactNumber: data.contactNumber,
    deliveryAddress: data.deliveryAddress,
    delivery: data.delivery,
    withService: data.withService,
    notes: data.notes,
  });

  const { bookings } = await collections();
  const { price, equipment, quantity } = booking;
  const line = (name: string, taka: number, description?: string) => ({
    quantity: 1,
    price_data: { currency: "bdt", unit_amount: toPoisha(taka), product_data: { name, ...(description ? { description } : {}) } },
  });
  const unitLabel = { hourly: "hour", daily: "day", weekly: "week", monthly: "month" }[equipment.rentalType];

  try {
    const session = await stripe().checkout.sessions.create({
      mode: "payment",
      customer_email: req.user!.email,
      client_reference_id: String(booking._id),
      metadata: { bookingId: String(booking._id) },
      expires_at: Math.floor(Date.now() / 1000) + HOLD_MINUTES * 60,
      success_url: `${clientUrl()}/payment/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${clientUrl()}/equipment/${equipment.id}?payment=cancelled`,
      line_items: [
        line(
          `${equipment.name} x ${quantity}`,
          price.rental,
          `${price.units} ${unitLabel}${price.units === 1 ? "" : "s"} at ৳${price.unitPrice.toLocaleString("en-IN")} each`,
        ),
        ...(price.service > 0 ? [line("Setup or operator service", price.service)] : []),
        ...(price.delivery > 0 ? [line("Delivery and pickup", price.delivery)] : []),
        ...(price.deposit > 0 ? [line("Refundable security deposit", price.deposit, "Returned after the equipment comes back in good condition")] : []),
      ],
    });
    await bookings.updateOne(
      { _id: booking._id },
      { $set: { stripeSessionId: session.id, holdExpiresAt: new Date((session.expires_at + 120) * 1000) } },
    );
    res.status(201).json({ url: session.url, bookingId: booking._id });
  } catch (error) {
    await bookings.deleteOne({ _id: booking._id });
    throw error;
  }
});

router.post("/confirm", verifyToken, async (req, res) => {
  const { sessionId } = z.object({ sessionId: z.string().startsWith("cs_") }).parse(req.body);
  const { bookings } = await collections();
  const booking = await bookings.findOne({ stripeSessionId: sessionId });
  if (!booking || booking.customer.id !== req.user!.id) throw new HttpError(404, "Booking not found");
  if (booking.paymentStatus === "unpaid") {
    const session = await stripe().checkout.sessions.retrieve(sessionId);
    if (session.payment_status !== "paid") throw new HttpError(402, "This payment has not been completed");
    await confirmPaidSession(session);
  }
  res.json(await bookings.findOne({ _id: booking._id }));
});

function actionFirst(filter: Filter<BookingDoc>, page: number, limit: number): Document[] {
  return [
    { $match: filter },
    {
      $addFields: {
        rank: { $switch: { branches: [{ case: { $eq: ["$status", "handed_over"] }, then: 0 }, { case: { $eq: ["$status", "confirmed"] }, then: 1 }], default: 2 } },
        startMs: { $toLong: "$startDate" },
      },
    },
    { $addFields: { order: { $cond: [{ $lt: ["$rank", 2] }, "$startMs", { $multiply: ["$startMs", -1] }] } } },
    { $sort: { rank: 1, order: 1, createdAt: -1 } },
    { $skip: (page - 1) * limit },
    { $limit: limit },
    { $project: { rank: 0, startMs: 0, order: 0 } },
  ];
}

router.get("/mine", verifyToken, verifyRenter, async (req, res) => {
  const query = pageQuery.parse(req.query);
  const filter: Filter<BookingDoc> = { "customer.id": req.user!.id, status: query.status ?? { $nin: ["pending_payment", "expired"] } };
  const { bookings } = await collections();
  const [items, total] = await Promise.all([
    bookings.aggregate<BookingDoc>(actionFirst(filter, query.page, query.limit)).toArray(),
    bookings.countDocuments(filter),
  ]);
  res.json({ items: items.map((b) => bookingFor(b, "customer")), total, page: query.page, pages: Math.max(1, Math.ceil(total / query.limit)) });
});

router.get("/owner", verifyToken, verifyOwner, async (req, res) => {
  const query = pageQuery.parse(req.query);
  const filter: Filter<BookingDoc> = { "owner.id": req.user!.id, status: query.status ?? { $nin: ["pending_payment", "expired"] } };
  const { bookings } = await collections();
  const [items, total] = await Promise.all([
    bookings.aggregate<BookingDoc>(actionFirst(filter, query.page, query.limit)).toArray(),
    bookings.countDocuments(filter),
  ]);
  res.json({ items: items.map((b) => bookingFor(b, "owner")), total, page: query.page, pages: Math.max(1, Math.ceil(total / query.limit)) });
});

async function loadBooking(id: string, user: NonNullable<Express.Request["user"]>) {
  const _id = toObjectId(id);
  const { bookings } = await collections();
  const booking = _id ? await bookings.findOne({ _id }) : null;
  if (!booking) throw new HttpError(404, "Booking not found");
  const role = booking.customer.id === user.id ? "customer" : booking.owner.id === user.id ? "owner" : user.role === "admin" ? "admin" : null;
  if (!role) throw new HttpError(404, "Booking not found");
  return { booking: booking as BookingDoc & { _id: ObjectId }, role };
}

router.get("/:id", verifyToken, async (req, res) => {
  const { booking, role } = await loadBooking(String(req.params.id), req.user!);
  res.json(bookingFor(booking, role as "customer" | "owner" | "admin"));
});

const codeField = z.string({ message: "Enter the renter's 6-digit code" }).trim().regex(/^\d{6}$/, "Enter the renter's 6-digit code");

router.patch("/:id/handover", verifyToken, verifyOwner, async (req, res) => {
  const { booking, role } = await loadBooking(String(req.params.id), req.user!);
  if (role !== "owner") throw new HttpError(403, "Only the owner can hand over this equipment");
  if (booking.status !== "confirmed") throw new HttpError(409, "Only confirmed rentals can be handed over");
  const { photos, note, code } = photosSchema.extend({ code: codeField }).parse(req.body);
  await checkCode(booking, "pickup", code);
  const { bookings } = await collections();
  const now = new Date();
  await bookings.updateOne({ _id: booking._id }, { $set: { status: "handed_over", handover: { photos, note, at: now }, updatedAt: now } });
  res.json({ message: "Handover recorded with condition photos" });
});

router.patch("/:id/return", verifyToken, verifyOwner, async (req, res) => {
  const { booking, role } = await loadBooking(String(req.params.id), req.user!);
  if (role !== "owner") throw new HttpError(403, "Only the owner can record the return");
  if (booking.status !== "handed_over") throw new HttpError(409, "Only equipment that was handed over can be returned");
  const { photos, note, damageClaim, claimReason, code } = photosSchema
    .extend({
      code: codeField,
      damageClaim: z.coerce.number().int().min(0, "Claim cannot be negative").default(0),
      claimReason: z.string().trim().max(300).default(""),
    })
    .refine((d) => d.damageClaim === 0 || d.claimReason.length >= 5, { message: "Please explain the damage claim", path: ["claimReason"] })
    .parse(req.body);
  if (damageClaim > booking.price.deposit) throw new HttpError(400, `The claim cannot be more than the ৳${booking.price.deposit} deposit`);
  await checkCode(booking, "return", code);

  const refund = booking.price.deposit - damageClaim;
  const result = refund > 0 ? await refundBooking(booking, refund, damageClaim ? "deposit_partly_returned" : "deposit_returned") : { refunded: 0, status: booking.paymentStatus };
  const { bookings } = await collections();
  const now = new Date();
  await bookings.updateOne(
    { _id: booking._id },
    {
      $set: {
        status: "completed",
        returned: { photos, note, at: now, damageClaim, claimReason },
        paymentStatus: result.status,
        updatedAt: now,
      },
    },
  );
  res.json({
    message: damageClaim
      ? `Return recorded. ৳${damageClaim} kept for damage, ৳${refund} of the deposit refunded`
      : `Return recorded and the ৳${refund} deposit refunded`,
  });
});

router.post("/:id/cancel", verifyToken, async (req, res) => {
  const { booking, role } = await loadBooking(String(req.params.id), req.user!);
  if (role === "admin") throw new HttpError(403, "Admins cannot cancel bookings for customers");
  if (booking.status !== "confirmed") throw new HttpError(409, "Only confirmed rentals that have not started can be cancelled");
  if (role === "customer" && startInstant(booking) <= Date.now()) {
    throw new HttpError(409, "This rental has already started, so it can no longer be cancelled");
  }

  const { equipment, bookings } = await collections();
  const item = await equipment.findOne({ _id: booking.equipment.id });
  const { amount, share } =
    role === "owner"
      ? { amount: booking.price.total, share: 1 }
      : cancellationRefund(booking, item?.cancellationPolicy ?? "flexible");
  const result = await refundBooking(booking, amount, role === "owner" ? "cancelled_by_owner" : "cancelled_by_customer");
  await bookings.updateOne({ _id: booking._id }, { $set: { status: "cancelled", paymentStatus: result.status, updatedAt: new Date() } });
  res.json({
    message:
      role === "owner"
        ? `Rental cancelled and the customer refunded ৳${result.refunded} in full`
        : `Rental cancelled. ৳${result.refunded} refunded${share < 1 ? " under the cancellation policy" : ""}`,
  });
});

export default router;
