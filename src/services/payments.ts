import type Stripe from "stripe";
import type { ObjectId } from "mongodb";
import { collections, getClient } from "../db.js";
import { HttpError } from "../middleware/errors.js";
import type { BookingDoc, PaymentStatus } from "../types.js";
import { availableForRange } from "./availability.js";
import { stripe, toPoisha } from "./stripe.js";

export async function confirmPaidSession(session: Stripe.Checkout.Session) {
  const bookingId = session.metadata?.bookingId;
  if (!bookingId || session.payment_status !== "paid") return null;

  const { bookings, payments, equipment } = await collections();
  const booking = await bookings.findOne({ stripeSessionId: session.id });
  if (!booking) return null;

  const paymentIntentId = typeof session.payment_intent === "string" ? session.payment_intent : (session.payment_intent?.id ?? null);
  const now = new Date();
  const item = await equipment.findOne({ _id: booking.equipment.id }, { projection: { status: 1 } });
  const listed = item?.status === "approved";
  const updated = !listed
    ? null
    : booking.status === "expired"
      ? await confirmLatePayment(booking as BookingDoc & { _id: ObjectId })
      : await bookings.findOneAndUpdate(
          { _id: booking._id, status: "pending_payment" },
          { $set: { status: "confirmed", paymentStatus: "paid", holdExpiresAt: null, updatedAt: now } },
          { returnDocument: "after" },
        );

  await payments.updateOne(
    { bookingId: booking._id },
    {
      $setOnInsert: {
        bookingId: booking._id,
        customerId: booking.customer.id,
        ownerId: booking.owner.id,
        equipmentName: booking.equipment.name,
        stripeSessionId: session.id,
        paymentIntentId,
        amount: (session.amount_total ?? toPoisha(booking.price.total)) / 100,
        currency: session.currency ?? "bdt",
        status: "paid",
        refunded: 0,
        ...(booking.sampleRecord ? { sampleRecord: true } : {}),
        createdAt: now,
        updatedAt: now,
      },
    },
    { upsert: true },
  );

  if (updated) await equipment.updateOne({ _id: booking.equipment.id }, { $inc: { bookingCount: 1 } });
  const latest = (await bookings.findOne({ _id: booking._id }))!;
  if (!updated && (latest.status === "expired" || latest.status === "pending_payment")) {
    const reason = listed ? "paid_after_hold_expired" : "equipment_unavailable";
    const result = await refundBooking(latest as BookingDoc & { _id: ObjectId }, latest.price.total, reason);
    await bookings.updateOne({ _id: booking._id, status: latest.status }, { $set: { status: "cancelled", paymentStatus: result.status, holdExpiresAt: null, updatedAt: new Date() } });
    return (await bookings.findOne({ _id: booking._id }))!;
  }
  return latest;
}

async function confirmLatePayment(booking: BookingDoc & { _id: ObjectId }) {
  const client = await getClient();
  const session = client.startSession();
  try {
    let confirmed: BookingDoc | null = null;
    await session.withTransaction(async () => {
      const { equipment, bookings } = await collections();
      const item = await equipment.findOneAndUpdate({ _id: booking.equipment.id }, { $inc: { lockVersion: 1 } }, { session, returnDocument: "after" });
      if (!item) return;
      const { available } = await availableForRange(item, booking.startDate, booking.endDate, session);
      if (available < booking.quantity) return;
      confirmed = await bookings.findOneAndUpdate(
        { _id: booking._id, status: "expired" },
        { $set: { status: "confirmed", paymentStatus: "paid", holdExpiresAt: null, updatedAt: new Date() } },
        { session, returnDocument: "after" },
      );
    });
    return confirmed;
  } finally {
    await session.endSession();
  }
}

export async function releaseExpiredSession(sessionId: string) {
  const { bookings } = await collections();
  await bookings.updateOne(
    { stripeSessionId: sessionId, status: "pending_payment" },
    { $set: { status: "expired", holdExpiresAt: null, updatedAt: new Date() } },
  );
}

export async function refundBooking(booking: BookingDoc & { _id: ObjectId }, amount: number, reason: string) {
  const { payments } = await collections();
  const payment = await payments.findOne({ bookingId: booking._id });
  if (!payment) throw new HttpError(400, "No payment was found for this booking");
  const refundable = Math.min(amount, payment.amount - payment.refunded);
  if (refundable <= 0) return { refunded: 0, status: payment.status };

  const reserved = await payments.findOneAndUpdate(
    { _id: payment._id, refunded: payment.refunded },
    { $inc: { refunded: refundable }, $set: { updatedAt: new Date() } },
    { returnDocument: "after" },
  );
  if (!reserved) throw new HttpError(409, "Another refund for this booking is in progress. Please refresh and try again.");

  if (!payment.seed && payment.paymentIntentId) {
    try {
      await stripe().refunds.create(
        { payment_intent: payment.paymentIntentId, amount: toPoisha(refundable), metadata: { bookingId: String(booking._id), reason } },
        { idempotencyKey: `refund-${String(booking._id)}-${reason}-${payment.refunded}` },
      );
    } catch (error) {
      await payments.updateOne({ _id: payment._id }, { $inc: { refunded: -refundable } });
      throw error;
    }
  }

  const status: PaymentStatus = reserved.refunded >= payment.amount ? "refunded" : "partially_refunded";
  await payments.updateOne({ _id: payment._id }, { $set: { status } });
  return { refunded: refundable, status };
}
