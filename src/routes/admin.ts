import { Router } from "express";
import type { Filter } from "mongodb";
import { z } from "zod";
import { collections, toObjectId, type UserDoc } from "../db.js";
import { verifyAdmin, verifyToken } from "../middleware/auth.js";
import { HttpError } from "../middleware/errors.js";
import { decideDispute, settleOverdue } from "../services/claims.js";
import { bookingFor } from "../services/codes.js";
import { BOOKING_STATUSES, type BookingDoc, type EquipmentDoc, ROLES } from "../types.js";
import { adminListQuerySchema, escapeRegex, roleSchema, sortBy, statusSchema } from "../validation.js";
import { realOnly, realPeople } from "../services/site.js";
import { availabilityStages } from "./equipment.js";

const router = Router();
router.use(verifyToken, verifyAdmin);

const pageQuery = z.object({
  search: z.string().trim().max(100).optional().catch(undefined),
  page: z.coerce.number().int().min(1).catch(1),
  limit: z.coerce.number().int().min(1).max(100).catch(20),
});

router.get("/users", async (req, res) => {
  const query = pageQuery.extend({ role: z.enum(ROLES).optional().catch(undefined) }).parse(req.query);
  const filter: Filter<UserDoc> = { ...(await realPeople()) };
  if (query.search) {
    const pattern = { $regex: escapeRegex(query.search), $options: "i" };
    filter.$or = [{ name: pattern }, { email: pattern }];
  }
  if (query.role === "customer") filter.role = { $nin: ["owner", "admin"] };
  else if (query.role) filter.role = query.role;

  const { users } = await collections();
  const [items, total] = await Promise.all([
    users
      .find(filter, { projection: { name: 1, email: 1, image: 1, role: 1, disabled: 1, ownerVerification: 1, createdAt: 1 } })
      .sort(sortBy(req.query, { name: "name", email: "email", role: "role", createdAt: "createdAt" }) ?? { createdAt: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .toArray(),
    users.countDocuments(filter),
  ]);
  res.json({
    items: items.map((u) => ({ ...u, role: u.role ?? "customer" })),
    total,
    page: query.page,
    pages: Math.max(1, Math.ceil(total / query.limit)),
  });
});

const LIVE: BookingDoc["status"][] = ["confirmed", "handed_over", "completed", "cancelled"];
const ACTIVE: BookingDoc["status"][] = ["confirmed", "handed_over", "completed"];

function rentalSummary(b: BookingDoc, other: "customer" | "owner") {
  return {
    _id: String(b._id),
    equipment: { id: b.equipment.id, name: b.equipment.name, image: b.equipment.image },
    with: b[other].name,
    startDate: b.startDate,
    endDate: b.endDate,
    status: b.status,
    total: b.price.total,
  };
}

async function valueOf(match: Filter<BookingDoc>) {
  const { bookings } = await collections();
  const [row] = await bookings
    .aggregate<{ count: number; value: number }>([
      { $match: match },
      { $group: { _id: null, count: { $sum: 1 }, value: { $sum: { $add: ["$price.rental", "$price.service", "$price.delivery"] } } } },
    ])
    .toArray();
  return { count: row?.count ?? 0, value: row?.value ?? 0 };
}

router.get("/users/:id", async (req, res) => {
  const _id = toObjectId(String(req.params.id));
  const { users, bookings, equipment } = await collections();
  const user = _id
    ? await users.findOne({ _id }, { projection: { name: 1, email: 1, image: 1, role: 1, phone: 1, address: 1, disabled: 1, ownerVerification: 1, createdAt: 1 } })
    : null;
  if (!user) throw new HttpError(404, "User not found");
  const id = String(user._id);
  const [asCustomer, asOwner, listings, customerTotals, ownerTotals, customerCount, ownerCount] = await Promise.all([
    bookings.find({ "customer.id": id, status: { $in: LIVE } }).sort({ createdAt: -1 }).limit(5).toArray(),
    bookings.find({ "owner.id": id, status: { $in: LIVE } }).sort({ createdAt: -1 }).limit(5).toArray(),
    equipment
      .find({ "owner.id": id }, { projection: { name: 1, image: 1, status: 1, rentalPrice: 1, rentalType: 1, category: 1 } })
      .sort({ createdAt: -1 })
      .limit(8)
      .toArray(),
    valueOf({ "customer.id": id, status: { $in: ACTIVE } }),
    valueOf({ "owner.id": id, status: "completed" }),
    bookings.countDocuments({ "customer.id": id, status: { $in: LIVE } }),
    bookings.countDocuments({ "owner.id": id, status: { $in: LIVE } }),
  ]);
  const listingCount = await equipment.countDocuments({ "owner.id": id });
  res.json({
    user: { ...user, role: user.role ?? "customer", verification: user.ownerVerification?.status ?? "none", ownerVerification: undefined },
    renter: { rentals: customerCount, spent: customerTotals.value, recent: asCustomer.map((b) => rentalSummary(b, "owner")) },
    owner: { listings: listingCount, rentals: ownerCount, earned: ownerTotals.value, completed: ownerTotals.count, recentListings: listings, recent: asOwner.map((b) => rentalSummary(b, "customer")) },
  });
});

async function otherUser(id: string, adminId: string) {
  const _id = toObjectId(id);
  const { users } = await collections();
  const user = _id ? await users.findOne({ _id }) : null;
  if (!user) throw new HttpError(404, "User not found");
  if (id === adminId) throw new HttpError(400, "You cannot change your own account here");
  return user;
}

router.patch("/users/:id/role", async (req, res) => {
  const { role } = roleSchema.parse(req.body);
  const user = await otherUser(String(req.params.id), req.user!.id);
  const { users } = await collections();
  await users.updateOne({ _id: user._id }, { $set: { role, updatedAt: new Date() } });
  const { equipment } = await collections();
  await equipment.updateMany({ "owner.id": String(user._id) }, { $set: { "owner.suspended": role !== "owner" || Boolean(user.disabled) } });
  res.json({ message: `${user.name} is now ${role === "admin" ? "an admin" : `a ${role}`}` });
});

router.patch("/users/:id/status", async (req, res) => {
  const { disabled } = z.object({ disabled: z.boolean() }).parse(req.body);
  const user = await otherUser(String(req.params.id), req.user!.id);
  const { users } = await collections();
  await users.updateOne({ _id: user._id }, { $set: { disabled, updatedAt: new Date() } });
  const { equipment } = await collections();
  await equipment.updateMany({ "owner.id": String(user._id) }, { $set: { "owner.suspended": disabled || user.role !== "owner" } });
  res.json({ message: disabled ? `${user.name} has been suspended` : `${user.name} can use Ayojon again` });
});

router.get("/verifications", async (_req, res) => {
  const { users } = await collections();
  const items = await users
    .find({ "ownerVerification.status": "pending", ...(await realPeople()) }, { projection: { name: 1, email: 1, image: 1, ownerVerification: 1, createdAt: 1 } })
    .sort({ updatedAt: 1 })
    .toArray();
  res.json(items);
});

router.patch("/users/:id/verification", async (req, res) => {
  const { status, note } = z
    .object({ status: z.enum(["verified", "rejected"]), note: z.string().trim().max(300).optional() })
    .refine((d) => d.status === "verified" || (d.note?.length ?? 0) >= 5, { message: "Please give a reason (at least 5 characters)", path: ["note"] })
    .parse(req.body);
  const user = await otherUser(String(req.params.id), req.user!.id);
  if (!user.ownerVerification?.documentUrl) throw new HttpError(400, "This user has not submitted a document");
  const { users, equipment } = await collections();
  await users.updateOne(
    { _id: user._id },
    { $set: { ownerVerification: { ...user.ownerVerification, status, note: note ?? null }, updatedAt: new Date() } },
  );
  await equipment.updateMany({ "owner.id": String(user._id) }, { $set: { "owner.verified": status === "verified" } });
  res.json({ message: status === "verified" ? `${user.name} is now a verified owner` : `Verification for ${user.name} was rejected` });
});

router.get("/equipment", async (req, res) => {
  const query = adminListQuerySchema.parse(req.query);
  const match: Filter<EquipmentDoc> = { ...(await realOnly<EquipmentDoc>()) };
  if (query.status) match.status = query.status;
  if (query.category) match.category = query.category;
  if (query.search) {
    const pattern = { $regex: escapeRegex(query.search), $options: "i" };
    match.$or = [{ name: pattern }, { "owner.name": pattern }, { "location.area": pattern }];
  }
  const { equipment } = await collections();
  const [result] = await equipment
    .aggregate<{ items: unknown[]; total: { count: number }[] }>([
      { $match: match },
      { $sort: sortBy(req.query, { name: "name", owner: "owner.name", price: "rentalPrice", quantity: "totalQuantity", status: "status", createdAt: "createdAt" }) ?? { status: 1, createdAt: -1 } },
      {
        $facet: {
          items: [{ $skip: (query.page - 1) * query.limit }, { $limit: query.limit }, ...availabilityStages()],
          total: [{ $count: "count" }],
        },
      },
    ])
    .toArray();
  const total = result.total[0]?.count ?? 0;
  res.json({ items: result.items, total, page: query.page, pages: Math.max(1, Math.ceil(total / query.limit)) });
});

router.patch("/equipment/:id/status", async (req, res) => {
  const { status, reason } = statusSchema.parse(req.body);
  const _id = toObjectId(String(req.params.id));
  const { equipment } = await collections();
  const result = _id
    ? await equipment.updateOne(
        { _id },
        { $set: { status, rejectionReason: status === "rejected" ? reason! : null, updatedAt: new Date() } },
      )
    : null;
  if (!result?.matchedCount) throw new HttpError(404, "Equipment not found");
  res.json({ message: status === "approved" ? "Equipment approved and now public" : status === "rejected" ? "Equipment rejected" : "Equipment moved back to pending" });
});

router.get("/rentals", async (req, res) => {
  const query = pageQuery.extend({ status: z.enum(BOOKING_STATUSES).optional().catch(undefined) }).parse(req.query);
  const filter: Filter<BookingDoc> = {
    ...(await realOnly<BookingDoc>()),
    ...(query.status ? { status: query.status } : { status: { $nin: ["pending_payment", "expired"] } }),
  };
  if (query.search) {
    const pattern = { $regex: escapeRegex(query.search), $options: "i" };
    filter.$or = [{ "equipment.name": pattern }, { "customer.name": pattern }, { "owner.name": pattern }];
  }
  const { bookings } = await collections();
  const [items, total] = await Promise.all([
    bookings.find(filter).sort(sortBy(req.query, { customer: "customer.name", owner: "owner.name", equipment: "equipment.name", startDate: "startDate", total: "price.total", status: "status", createdAt: "createdAt" }) ?? { createdAt: -1 }).skip((query.page - 1) * query.limit).limit(query.limit).toArray(),
    bookings.countDocuments(filter),
  ]);
  res.json({ items: items.map((b) => bookingFor(b, "admin")), total, page: query.page, pages: Math.max(1, Math.ceil(total / query.limit)) });
});

async function loadBookingForAdmin(id: string) {
  const _id = toObjectId(id);
  const { bookings } = await collections();
  const booking = _id ? await bookings.findOne({ _id }) : null;
  if (!booking) throw new HttpError(404, "Rental not found");
  return booking as BookingDoc & { _id: NonNullable<BookingDoc["_id"]> };
}

router.get("/disputes", async (_req, res) => {
  const { bookings } = await collections();
  const [disputed, overdue] = await Promise.all([
    bookings.find({ "claim.status": "disputed", ...(await realOnly<BookingDoc>()) }).sort({ updatedAt: 1 }).toArray(),
    bookings.find({ status: "handed_over", overdue: true, ...(await realOnly<BookingDoc>()) }).sort({ endDate: 1 }).toArray(),
  ]);
  const ownerIds = [...new Set([...disputed, ...overdue].map((b) => b.owner.id))];
  const records = await bookings
    .aggregate<{ _id: string; claims: number; overturned: number; rentals: number }>([
      { $match: { "owner.id": { $in: ownerIds }, status: "completed" } },
      {
        $group: {
          _id: "$owner.id",
          rentals: { $sum: 1 },
          claims: { $sum: { $cond: [{ $gt: [{ $ifNull: ["$claim.amount", 0] }, 0] }, 1, 0] } },
          overturned: { $sum: { $cond: [{ $in: [{ $ifNull: ["$claim.status", ""] }, ["refunded", "split"]] }, 1, 0] } },
        },
      },
    ])
    .toArray();
  const recordOf = new Map(records.map((r) => [r._id, { rentals: r.rentals, claims: r.claims, overturned: r.overturned }]));
  const withRecord = (b: BookingDoc) => ({ ...bookingFor(b, "admin"), ownerRecord: recordOf.get(b.owner.id) ?? { rentals: 0, claims: 0, overturned: 0 } });
  res.json({ disputes: disputed.map(withRecord), overdue: overdue.map(withRecord) });
});

const decisionSchema = z.object({
  keep: z.coerce.number().int("Use a whole number").min(0, "Cannot be negative"),
  note: z.string().trim().min(5, "Explain the decision in at least 5 characters").max(500, "Keep it under 500 characters"),
});

router.patch("/disputes/:id", async (req, res) => {
  const { keep, note } = decisionSchema.parse(req.body);
  const booking = await loadBookingForAdmin(String(req.params.id));
  res.json({ message: await decideDispute(booking, keep, note, req.user!.id) });
});

router.patch("/rentals/:id/settle", async (req, res) => {
  const { keep, note } = decisionSchema.parse(req.body);
  const booking = await loadBookingForAdmin(String(req.params.id));
  res.json({ message: await settleOverdue(booking, keep, note) });
});

export default router;
