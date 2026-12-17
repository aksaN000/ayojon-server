import type { ObjectId } from "mongodb";
import { collections } from "../db.js";
import { HttpError } from "../middleware/errors.js";
import type { BookingDoc, ClaimDoc } from "../types.js";
import { refundBooking } from "./payments.js";

export const CLAIM_RESPONSE_HOURS = 48;
export const OPEN_CLAIM_STATUSES: ClaimDoc["status"][] = ["pending", "disputed"];

type Booking = BookingDoc & { _id: ObjectId };

export function newClaim(amount: number, reason: string, now = new Date()): ClaimDoc {
  return {
    amount,
    reason,
    status: "pending",
    respondBy: new Date(now.getTime() + CLAIM_RESPONSE_HOURS * 3600 * 1000),
    reply: null,
    replyPhotos: [],
    decision: null,
    settledAt: null,
  };
}

export async function respondToClaim(booking: Booking, response: { action: "accept" } | { action: "dispute"; reply: string; photos: string[] }) {
  const now = new Date();
  if (!booking.claim || booking.claim.status !== "pending") throw new HttpError(409, "This claim is no longer open");
  if (booking.claim.respondBy < now) throw new HttpError(409, `The ${CLAIM_RESPONSE_HOURS} hours to respond have passed`);
  const { bookings } = await collections();
  const set =
    response.action === "accept"
      ? { "claim.status": "accepted", "claim.settledAt": now }
      : { "claim.status": "disputed", "claim.reply": response.reply, "claim.replyPhotos": response.photos };
  const updated = await bookings.updateOne({ _id: booking._id, "claim.status": "pending" }, { $set: { ...set, updatedAt: now } });
  if (!updated.modifiedCount) throw new HttpError(409, "This claim is no longer open");
  return response.action === "accept"
    ? `You accepted the claim. ৳${booking.claim.amount} goes to ${booking.owner.name}.`
    : "Your dispute was sent to our team. We will review the photos and both explanations.";
}

export async function decideDispute(booking: Booking, keep: number, note: string, adminId: string) {
  const claim = booking.claim;
  if (!claim || claim.status !== "disputed") throw new HttpError(409, "This claim is not waiting for a decision");
  if (keep > claim.amount) throw new HttpError(400, `The owner can keep at most the ৳${claim.amount} claimed`);
  const status: ClaimDoc["status"] = keep === claim.amount ? "upheld" : keep === 0 ? "refunded" : "split";
  const { bookings } = await collections();
  const now = new Date();
  const claimed = await bookings.updateOne(
    { _id: booking._id, "claim.status": "disputed" },
    { $set: { "claim.status": status, "claim.decision": { keep, note, by: adminId, at: now }, "claim.settledAt": now, updatedAt: now } },
  );
  if (!claimed.modifiedCount) throw new HttpError(409, "This dispute was already decided");
  const refund = claim.amount - keep;
  try {
    if (refund > 0) {
      const result = await refundBooking(booking, refund, "dispute_decision");
      await bookings.updateOne({ _id: booking._id }, { $set: { paymentStatus: result.status } });
    }
  } catch (error) {
    await bookings.updateOne({ _id: booking._id }, { $set: { "claim.status": "disputed", "claim.decision": null, "claim.settledAt": null } });
    throw error;
  }
  return refund > 0
    ? `Decision saved. ৳${refund} refunded to ${booking.customer.name}${keep > 0 ? ` and ৳${keep} kept by ${booking.owner.name}` : ""}.`
    : `Decision saved. ${booking.owner.name} keeps the ৳${keep} claimed.`;
}

export async function settleOverdue(booking: Booking, keep: number, note: string) {
  if (booking.status !== "handed_over" || !booking.overdue) throw new HttpError(409, "Only overdue rentals can be settled here");
  const deposit = booking.price.deposit;
  if (keep > deposit) throw new HttpError(400, `The owner can keep at most the ৳${deposit} deposit`);
  const { bookings } = await collections();
  const now = new Date();
  const claimed = await bookings.updateOne(
    { _id: booking._id, status: "handed_over" },
    {
      $set: {
        status: "completed",
        overdue: false,
        returned: { photos: [], note: `Settled by an admin: ${note}`, at: now, damageClaim: keep, claimReason: keep ? note : "" },
        updatedAt: now,
      },
    },
  );
  if (!claimed.modifiedCount) throw new HttpError(409, "This rental was already settled");
  const refund = deposit - keep;
  try {
    if (refund > 0) {
      const result = await refundBooking(booking, refund, "overdue_settled");
      await bookings.updateOne({ _id: booking._id }, { $set: { paymentStatus: result.status } });
    }
  } catch (error) {
    await bookings.updateOne({ _id: booking._id }, { $set: { status: "handed_over", overdue: true, returned: null } });
    throw error;
  }
  return refund > 0
    ? `Rental settled. ৳${refund} of the deposit refunded to ${booking.customer.name}${keep > 0 ? ` and ৳${keep} released to ${booking.owner.name}` : ""}.`
    : `Rental settled. The ৳${keep} deposit is released to ${booking.owner.name}.`;
}

export async function acceptExpiredClaims(now = new Date()) {
  const { bookings } = await collections();
  const result = await bookings.updateMany(
    { "claim.status": "pending", "claim.respondBy": { $lt: now } },
    { $set: { "claim.status": "accepted", "claim.settledAt": now, updatedAt: now } },
  );
  return result.modifiedCount;
}
