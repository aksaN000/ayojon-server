import type { ObjectId } from "mongodb";
import { collections } from "../db.js";
import type { BookingDoc } from "../types.js";
import { addDays, todayInDhaka } from "./dates.js";
import { refundBooking } from "./payments.js";

export const AUTO_CLOSE_AFTER_DAYS = 3;

export async function updateBookingStatuses(now = new Date()) {
  const { bookings } = await collections();
  const expired = await bookings.updateMany(
    { status: "pending_payment", holdExpiresAt: { $lt: now } },
    { $set: { status: "expired", holdExpiresAt: null, updatedAt: now } },
  );

  const cutoff = addDays(todayInDhaka(now.getTime()), -AUTO_CLOSE_AFTER_DAYS);
  const stale = await bookings
    .find({ status: { $in: ["confirmed", "handed_over"] }, endDate: { $lt: cutoff } })
    .limit(50)
    .toArray();

  let closed = 0;
  let noShows = 0;
  let refundFailures = 0;
  for (const booking of stale as (BookingDoc & { _id: ObjectId })[]) {
    const neverHandedOver = booking.status === "confirmed";
    const claimed = await bookings.updateOne(
      { _id: booking._id, status: booking.status },
      { $set: { status: neverHandedOver ? "cancelled" : "completed", updatedAt: now } },
    );
    if (!claimed.modifiedCount) continue;
    const amount = neverHandedOver ? booking.price.total : booking.price.deposit;
    const result =
      amount > 0
        ? await refundBooking(booking, amount, neverHandedOver ? "owner_no_show" : "auto_closed").catch((error: Error) => {
            refundFailures++;
            console.error(`Refund failed for booking ${String(booking._id)}: ${error.message}`);
            return null;
          })
        : null;
    await bookings.updateOne(
      { _id: booking._id },
      {
        $set: {
          ...(neverHandedOver
            ? {}
            : { returned: { photos: [], note: "Closed automatically after the rental ended", at: now, damageClaim: 0, claimReason: "" } }),
          ...(result ? { paymentStatus: result.status } : {}),
        },
      },
    );
    if (neverHandedOver) noShows++;
    else closed++;
  }

  return { expiredHolds: expired.modifiedCount, autoClosed: closed, ownerNoShows: noShows, refundFailures };
}
