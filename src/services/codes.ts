import { randomInt, timingSafeEqual } from "node:crypto";
import type { ObjectId } from "mongodb";
import { collections } from "../db.js";
import { HttpError } from "../middleware/errors.js";
import type { BookingDoc } from "../types.js";

export const MAX_CODE_ATTEMPTS = 5;
export const CODE_LOCK_MINUTES = 15;

export function newCode() {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

type Viewer = "customer" | "owner" | "admin";
type CodeFields = "pickupCode" | "returnCode" | "codeAttempts" | "codeLockedUntil";

export function bookingFor(booking: BookingDoc, viewer: Viewer) {
  const { pickupCode, returnCode, codeAttempts: _attempts, codeLockedUntil: _locked, ...rest } = booking;
  if (viewer === "customer") return { ...rest, pickupCode, returnCode };
  if (viewer === "owner" && booking.sampleRenter) return { ...rest, sampleCodes: { pickup: pickupCode, return: returnCode } };
  return rest satisfies Omit<BookingDoc, CodeFields>;
}

export async function checkCode(booking: BookingDoc & { _id: ObjectId }, kind: "pickup" | "return", code: string) {
  const { bookings } = await collections();
  const now = new Date();
  if (booking.codeLockedUntil && booking.codeLockedUntil > now) {
    const minutes = Math.ceil((booking.codeLockedUntil.getTime() - now.getTime()) / 60_000);
    throw new HttpError(429, `Too many wrong codes. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`);
  }
  const expected = Buffer.from(kind === "pickup" ? booking.pickupCode : booking.returnCode);
  const given = Buffer.from(code);
  if (expected.length === given.length && timingSafeEqual(expected, given)) {
    await bookings.updateOne({ _id: booking._id }, { $set: { codeAttempts: 0, codeLockedUntil: null } });
    return;
  }
  const attempts = (booking.codeAttempts ?? 0) + 1;
  const locked = attempts >= MAX_CODE_ATTEMPTS;
  await bookings.updateOne(
    { _id: booking._id },
    { $set: locked ? { codeAttempts: 0, codeLockedUntil: new Date(now.getTime() + CODE_LOCK_MINUTES * 60_000) } : { codeAttempts: attempts } },
  );
  if (locked) throw new HttpError(429, `Too many wrong codes. Try again in ${CODE_LOCK_MINUTES} minutes.`);
  const left = MAX_CODE_ATTEMPTS - attempts;
  throw new HttpError(
    400,
    `That ${kind} code is not right. Ask the renter for the code on their My Rentals page. ${left} ${left === 1 ? "try" : "tries"} left.`,
  );
}
