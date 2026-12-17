import { HttpError } from "../middleware/errors.js";
import type { EquipmentDoc, PriceBreakdown, RentalType } from "../types.js";
import { daysBetweenInclusive } from "./dates.js";

const DAYS_PER_UNIT: Record<Exclude<RentalType, "hourly">, number> = { daily: 1, weekly: 7, monthly: 30 };

export function unitsFor(rentalType: Exclude<RentalType, "hourly">, days: number) {
  return Math.max(1, Math.ceil(days / DAYS_PER_UNIT[rentalType]));
}

export function rentalWindow(rentalType: RentalType, start: Date, end: Date, hours?: number) {
  if (rentalType !== "hourly") return { start, end, hours: undefined };
  if (!hours) throw new HttpError(400, "Please choose how many hours you need");
  return { start, end: start, hours };
}

export function priceBooking(
  equipment: Pick<EquipmentDoc, "rentalPrice" | "rentalType" | "deposit" | "deliveryFee" | "serviceOption">,
  options: { start: Date; end: Date; quantity: number; delivery: boolean; withService: boolean; hours?: number },
): PriceBreakdown {
  const days = daysBetweenInclusive(options.start, options.end);
  const units = equipment.rentalType === "hourly" ? Math.max(1, options.hours ?? 1) : unitsFor(equipment.rentalType, days);
  const rental = units * equipment.rentalPrice * options.quantity;
  const { kind, fee, feeType } = equipment.serviceOption;
  const service = options.withService && kind !== "none" ? (feeType === "per_day" ? fee * days : fee) : 0;
  const delivery = options.delivery ? equipment.deliveryFee : 0;
  const deposit = equipment.deposit;
  return {
    days,
    units,
    unitPrice: equipment.rentalPrice,
    rental,
    service,
    delivery,
    deposit,
    total: rental + service + delivery + deposit,
  };
}
