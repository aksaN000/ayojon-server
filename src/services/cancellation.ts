import type { BookingDoc, EquipmentDoc } from "../types.js";

const HOUR = 60 * 60 * 1000;
const DHAKA_OFFSET = 6 * HOUR;

export function startInstant(booking: Pick<BookingDoc, "startDate">) {
  return booking.startDate.getTime() - DHAKA_OFFSET;
}

export function rentalRefundShare(policy: EquipmentDoc["cancellationPolicy"], hoursBefore: number) {
  if (policy === "flexible") return hoursBefore >= 24 ? 1 : 0.5;
  if (policy === "moderate") return hoursBefore >= 5 * 24 ? 1 : hoursBefore >= 24 ? 0.5 : 0;
  return hoursBefore >= 7 * 24 ? 0.5 : 0;
}

export function cancellationRefund(
  booking: Pick<BookingDoc, "startDate" | "price">,
  policy: EquipmentDoc["cancellationPolicy"],
  now = Date.now(),
) {
  const hoursBefore = (startInstant(booking) - now) / HOUR;
  const share = rentalRefundShare(policy, hoursBefore);
  const { rental, service, delivery, deposit } = booking.price;
  return { share, amount: Math.round(rental * share) + service + delivery + deposit };
}

export const POLICY_TEXT: Record<EquipmentDoc["cancellationPolicy"], string> = {
  flexible: "Full refund up to 24 hours before the rental starts, 50% of the rental after that.",
  moderate: "Full refund up to 5 days before, 50% of the rental up to 24 hours before, no rental refund after that.",
  strict: "50% of the rental refunded up to 7 days before, no rental refund after that.",
};
