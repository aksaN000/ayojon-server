import type { ObjectId } from "mongodb";
import { collections, getClient } from "../db.js";
import { HttpError } from "../middleware/errors.js";
import type { BookingDoc, UserInfo } from "../types.js";
import { availableForRange } from "./availability.js";
import { newCode } from "./codes.js";
import { priceBooking, rentalWindow } from "./pricing.js";
import { isDemoEmail } from "./site.js";

export const HOLD_MINUTES = 30;
export const MAX_OPEN_HOLDS = 3;

export type ReserveInput = {
  equipmentId: ObjectId;
  customer: UserInfo;
  start: Date;
  end: Date;
  quantity: number;
  hours?: number;
  contactNumber: string;
  deliveryAddress: string;
  delivery: boolean;
  withService: boolean;
  notes: string;
};

export async function reserve(input: ReserveInput) {
  const client = await getClient();
  const session = client.startSession();
  try {
    let created: BookingDoc | null = null;
    await session.withTransaction(async () => {
      const { equipment, bookings } = await collections();
      const item = await equipment.findOneAndUpdate(
        { _id: input.equipmentId, status: "approved", "owner.suspended": { $ne: true }, sampleHidden: { $ne: true } },
        { $inc: { lockVersion: 1 } },
        { session, returnDocument: "after" },
      );
      if (!item) throw new HttpError(404, "This equipment is not available for booking");
      if (item.owner.id === input.customer.id) throw new HttpError(400, "You cannot book your own equipment");
      if (input.quantity > item.totalQuantity) {
        throw new HttpError(400, `Only ${item.totalQuantity} of this item exist in total`);
      }

      const openHolds = await bookings.countDocuments(
        { "customer.id": input.customer.id, status: "pending_payment", holdExpiresAt: { $gt: new Date() } },
        { session },
      );
      if (openHolds >= MAX_OPEN_HOLDS) {
        throw new HttpError(429, `You already have ${MAX_OPEN_HOLDS} unpaid checkouts open. Finish one or wait ${HOLD_MINUTES} minutes for them to expire.`);
      }

      const { start, end, hours } = rentalWindow(item.rentalType, input.start, input.end, input.hours);
      const { available, blockedUntil } = await availableForRange(item, start, end, session);
      if (available < input.quantity) {
        throw new HttpError(
          409,
          available === 0
            ? "This item is fully booked for those dates"
            : `Only ${available} left for those dates`,
        );
      }

      const now = new Date();
      const booking: BookingDoc = {
        equipment: { id: item._id, name: item.name, image: item.image, category: item.category, rentalType: item.rentalType },
        customer: input.customer,
        owner: { id: item.owner.id, name: item.owner.name, email: item.owner.email, image: item.owner.image ?? null },
        startDate: start,
        endDate: end,
        blockedUntil,
        quantity: input.quantity,
        contactNumber: input.contactNumber,
        deliveryAddress: input.deliveryAddress,
        delivery: input.delivery,
        withService: input.withService,
        notes: input.notes,
        price: priceBooking(item, { ...input, start, end, hours }),
        cancellationPolicy: item.cancellationPolicy,
        ...(isDemoEmail(input.customer.email) || isDemoEmail(item.owner.email) ? { sampleRecord: true } : {}),
        status: "pending_payment",
        paymentStatus: "unpaid",
        holdExpiresAt: new Date(now.getTime() + HOLD_MINUTES * 60 * 1000),
        stripeSessionId: null,
        handover: null,
        returned: null,
        pickupCode: newCode(),
        returnCode: newCode(),
        reviewed: false,
        createdAt: now,
        updatedAt: now,
      };
      const result = await bookings.insertOne(booking, { session });
      created = { ...booking, _id: result.insertedId };
    });
    return created!;
  } finally {
    await session.endSession();
  }
}
