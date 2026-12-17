import type Stripe from "stripe";
import type { ObjectId } from "mongodb";
import { collections } from "../db.js";
import { HttpError } from "../middleware/errors.js";
import type { BookingDoc, PaymentStatus } from "../types.js";
import { stripe, toPoisha } from "./stripe.js";

export async function confirmPaidSession(session: Stripe.Checkout.Session) {
  const bookingId = session.metadata?.bookingId;
  if (!bookingId || session.payment_status !== "paid") return null;

  const { bookings, payments, equipment } = await collections();
  const booking = await bookings.findOne({ stripeSessionId: session.id });
  if (!booking) return null;

  const paymentIntentId = typeof session.payment_intent === "string" ? session.payment_intent : (session.payment_intent?.id ?? null);
  const now = new Date();
  const updated = await bookings.findOneAndUpdate(
    { _id: booking._id, status: { $in: ["pending_payment", "expired"] } },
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
        createdAt: now,
        updatedAt: now,
      },
    },
    { upsert: true },
  );

  if (updated) await equipment.updateOne({ _id: booking.equipment.id }, { $inc: { bookingCount: 1 } });
  return (await bookings.findOne({ _id: booking._id }))!;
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

  if (!payment.seed && payment.paymentIntentId) {
    await stripe().refunds.create({
      payment_intent: payment.paymentIntentId,
      amount: toPoisha(refundable),
      metadata: { bookingId: String(booking._id), reason },
    });
  }

  const refunded = payment.refunded + refundable;
  const status: PaymentStatus = refunded >= payment.amount ? "refunded" : "partially_refunded";
  await payments.updateOne({ _id: payment._id }, { $set: { refunded, status, updatedAt: new Date() } });
  return { refunded: refundable, status };
}
