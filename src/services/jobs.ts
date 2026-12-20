import type { ObjectId } from "mongodb";
import { collections } from "../db.js";
import type { BookingDoc } from "../types.js";
import { addDays, todayInDhaka } from "./dates.js";
import { acceptExpiredClaims } from "./claims.js";
import { refundBooking } from "./payments.js";

export const AUTO_CLOSE_AFTER_DAYS = 3;

export async function updateBookingStatuses(now = new Date()) {
  const { bookings } = await collections();
  const expired = await bookings.updateMany(
    { status: "pending_payment", holdExpiresAt: { $lt: now } },
    { $set: { status: "expired", holdExpiresAt: null, updatedAt: now } },
  );

  const cutoff = addDays(todayInDhaka(now.getTime()), -AUTO_CLOSE_AFTER_DAYS);
  const noShowsDue = await bookings
    .find({ status: "confirmed", endDate: { $lt: cutoff } })
    .limit(50)
    .toArray();

  let noShows = 0;
  let refundFailures = 0;
  for (const booking of noShowsDue as (BookingDoc & { _id: ObjectId })[]) {
    const claimed = await bookings.updateOne({ _id: booking._id, status: "confirmed" }, { $set: { status: "cancelled", updatedAt: now } });
    if (!claimed.modifiedCount) continue;
    noShows++;
    const result = await refundBooking(booking, booking.price.total, "owner_no_show").catch((error: Error) => {
      refundFailures++;
      console.error(`Refund failed for booking ${String(booking._id)}: ${error.message}`);
      return null;
    });
    if (!result) {
      noShows--;
      await bookings.updateOne({ _id: booking._id, status: "cancelled" }, { $set: { status: "confirmed", updatedAt: new Date() } });
      continue;
    }
    await bookings.updateOne({ _id: booking._id }, { $set: { paymentStatus: result.status } });
  }

  const overdue = await bookings.updateMany(
    { status: "handed_over", endDate: { $lt: cutoff }, overdue: { $ne: true } },
    { $set: { overdue: true, updatedAt: now } },
  );
  const claimsAccepted = await acceptExpiredClaims(now);

  return { expiredHolds: expired.modifiedCount, ownerNoShows: noShows, newlyOverdue: overdue.modifiedCount, claimsAccepted, refundFailures };
}
