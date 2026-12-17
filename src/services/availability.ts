import type { ClientSession, Filter, ObjectId } from "mongodb";
import { collections } from "../db.js";
import type { BookingDoc } from "../types.js";
import { addDays, DAY, dayKey } from "./dates.js";

export function activeBookingFilter(equipmentId: ObjectId, from: Date, to: Date, now = new Date()): Filter<BookingDoc> {
  return {
    "equipment.id": equipmentId,
    startDate: { $lte: to },
    blockedUntil: { $gte: from },
    $or: [
      { status: { $in: ["confirmed", "handed_over"] } },
      { status: "pending_payment", holdExpiresAt: { $gt: now } },
    ],
  };
}

export async function bookedByDay(equipmentId: ObjectId, from: Date, to: Date, session?: ClientSession) {
  const { bookings } = await collections();
  const overlapping = await bookings
    .find(activeBookingFilter(equipmentId, from, to), {
      projection: { startDate: 1, blockedUntil: 1, quantity: 1 },
      session,
    })
    .toArray();

  const booked = new Map<string, number>();
  for (let t = from.getTime(); t <= to.getTime(); t += DAY) booked.set(dayKey(new Date(t)), 0);
  for (const booking of overlapping) {
    const first = Math.max(booking.startDate.getTime(), from.getTime());
    const last = Math.min(booking.blockedUntil.getTime(), to.getTime());
    for (let t = first; t <= last; t += DAY) {
      const key = dayKey(new Date(t));
      booked.set(key, (booked.get(key) ?? 0) + booking.quantity);
    }
  }
  return booked;
}

export async function availableForRange(
  equipment: { _id?: ObjectId; totalQuantity: number; bufferDays: number },
  start: Date,
  end: Date,
  session?: ClientSession,
) {
  const blockedUntil = addDays(end, equipment.bufferDays);
  const booked = await bookedByDay(equipment._id!, start, blockedUntil, session);
  const peak = Math.max(0, ...booked.values());
  return { available: Math.max(0, equipment.totalQuantity - peak), blockedUntil };
}
