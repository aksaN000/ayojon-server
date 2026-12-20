import { Router } from "express";
import type { Document, Filter } from "mongodb";
import { collections, toObjectId } from "../db.js";
import { verifyOwner, verifyOwnerOrAdmin, verifyToken } from "../middleware/auth.js";
import { HttpError } from "../middleware/errors.js";
import { availableForRange, bookedByDay } from "../services/availability.js";
import { addDays, DAY, dayKey, parseDay, todayInDhaka } from "../services/dates.js";
import { canonicalCategory } from "../services/categories.js";
import { priceBooking, rentalWindow } from "../services/pricing.js";
import { type BookingDoc, CATEGORIES, type EquipmentDoc } from "../types.js";
import { equipmentSchema, equipmentUpdateSchema, escapeRegex, listQuerySchema, quoteQuerySchema } from "../validation.js";
import { isDemoEmail, realOnly, realPeople } from "../services/site.js";

const router = Router();

export const PUBLIC_EQUIPMENT = { lockVersion: 0, "owner.email": 0 } as const;
export const LIVE = { status: "approved", "owner.suspended": { $ne: true }, sampleHidden: { $ne: true } } as const;

const SORTS: Record<string, Document> = {
  newest: { createdAt: -1, _id: -1 },
  price_asc: { rentalPrice: 1, _id: 1 },
  price_desc: { rentalPrice: -1, _id: 1 },
};

export function availabilityStages(now = new Date()): Document[] {
  const today = todayInDhaka(now.getTime());
  return [
    {
      $lookup: {
        from: "bookings",
        let: { id: "$_id" },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [
                  { $eq: ["$equipment.id", "$$id"] },
                  { $lte: ["$startDate", today] },
                  { $gte: ["$blockedUntil", today] },
                  {
                    $or: [
                      { $in: ["$status", ["confirmed", "handed_over"]] },
                      { $and: [{ $eq: ["$status", "pending_payment"] }, { $gt: ["$holdExpiresAt", now] }] },
                    ],
                  },
                ],
              },
            },
          },
          { $group: { _id: null, booked: { $sum: "$quantity" } } },
        ],
        as: "today",
      },
    },
    {
      $addFields: {
        availableToday: {
          $max: [0, { $subtract: ["$totalQuantity", { $ifNull: [{ $first: "$today.booked" }, 0] }] }],
        },
      },
    },
    { $project: { today: 0, ...PUBLIC_EQUIPMENT } },
  ];
}

router.get("/", async (req, res) => {
  const query = listQuerySchema.parse(req.query);
  const match: Filter<EquipmentDoc> = { ...LIVE };
  if (query.category) match.category = query.category;
  if (query.district) match["location.district"] = query.district;
  if (query.rentalType) match.rentalType = query.rentalType;
  if (query.minPrice !== undefined || query.maxPrice !== undefined) {
    match.rentalPrice = {
      ...(query.minPrice !== undefined ? { $gte: query.minPrice } : {}),
      ...(query.maxPrice !== undefined ? { $lte: query.maxPrice } : {}),
    };
  }
  if (query.search) {
    const pattern = { $regex: escapeRegex(query.search), $options: "i" };
    match.$or = [
      { name: pattern },
      { category: pattern },
      { brand: pattern },
      { "location.area": pattern },
      { "location.district": pattern },
    ];
  }

  const onlyAvailable = query.availability === "available";
  const { equipment } = await collections();
  const [result] = await equipment
    .aggregate<{ items: Document[]; total: { count: number }[] }>([
      { $match: match },
      ...(onlyAvailable ? [...availabilityStages(), { $match: { availableToday: { $gt: 0 } } }] : []),
      { $sort: SORTS[query.sort] },
      {
        $facet: {
          items: [{ $skip: (query.page - 1) * query.limit }, { $limit: query.limit }, ...(onlyAvailable ? [] : availabilityStages())],
          total: [{ $count: "count" }],
        },
      },
    ])
    .toArray();

  const total = result.total[0]?.count ?? 0;
  res.json({ items: result.items, total, page: query.page, pages: Math.max(1, Math.ceil(total / query.limit)) });
});

router.get("/featured", async (_req, res) => {
  const { equipment } = await collections();
  const items = await equipment
    .aggregate([
      { $match: LIVE },
      { $sort: { bookingCount: -1, ratingAvg: -1, createdAt: -1 } },
      { $limit: 6 },
      ...availabilityStages(),
    ])
    .toArray();
  res.json(items);
});

router.get("/recent", async (_req, res) => {
  const { equipment } = await collections();
  const items = await equipment
    .aggregate([{ $match: LIVE }, { $sort: { createdAt: -1 } }, { $limit: 4 }, ...availabilityStages()])
    .toArray();
  res.json(items);
});

router.get("/categories", async (_req, res) => {
  const { equipment } = await collections();
  const rows = await equipment
    .aggregate<{ _id: string; count: number; minPrice: number; image: string }>([
      { $match: LIVE },
      { $sort: { bookingCount: -1 } },
      { $group: { _id: "$category", count: { $sum: 1 }, minPrice: { $min: "$rentalPrice" }, image: { $first: "$image" } } },
    ])
    .toArray();
  const byName = new Map(rows.map((row) => [row._id, row]));
  const custom = rows
    .filter((row) => !(CATEGORIES as readonly string[]).includes(row._id))
    .sort((a, b) => b.count - a.count || a._id.localeCompare(b._id))
    .map((row) => row._id);
  res.json(
    [...CATEGORIES, ...custom].map((name) => ({
      name,
      count: byName.get(name)?.count ?? 0,
      minPrice: byName.get(name)?.minPrice ?? null,
      image: byName.get(name)?.image ?? null,
      builtIn: (CATEGORIES as readonly string[]).includes(name),
    })),
  );
});

router.get("/stats", async (_req, res) => {
  const { equipment, bookings, users } = await collections();
  const [listings, owners, completed] = await Promise.all([
    equipment.countDocuments(LIVE),
    users.countDocuments({ role: "owner", "ownerVerification.status": "verified", ...(await realPeople()) }),
    bookings.countDocuments({ status: "completed", ...(await realOnly<BookingDoc>()) }),
  ]);
  res.json({ listings, owners, rentals: completed });
});

router.get("/owners", async (_req, res) => {
  const { equipment } = await collections();
  const owners = await equipment
    .aggregate([
      { $match: LIVE },
      {
        $group: {
          _id: "$owner.id",
          name: { $first: "$owner.name" },
          image: { $first: "$owner.image" },
          verified: { $max: "$owner.verified" },
          listings: { $sum: 1 },
          rentals: { $sum: "$bookingCount" },
          ratingSum: { $sum: { $multiply: ["$ratingAvg", "$ratingCount"] } },
          ratingCount: { $sum: "$ratingCount" },
          areas: { $addToSet: "$location.area" },
        },
      },
      { $match: { verified: true } },
      {
        $addFields: {
          rating: { $cond: [{ $gt: ["$ratingCount", 0] }, { $round: [{ $divide: ["$ratingSum", "$ratingCount"] }, 1] }, null] },
        },
      },
      { $sort: { rentals: -1, listings: -1 } },
      { $limit: 4 },
      { $project: { ratingSum: 0 } },
    ])
    .toArray();
  res.json(owners);
});

router.get("/mine", verifyToken, verifyOwner, async (req, res) => {
  const { equipment } = await collections();
  const items = await equipment
    .aggregate([{ $match: { "owner.id": req.user!.id } }, { $sort: { createdAt: -1 } }, ...availabilityStages()])
    .toArray();
  res.json(items);
});

async function loadVisible(id: string, user: NonNullable<Express.Request["user"]>) {
  const _id = toObjectId(id);
  const { equipment } = await collections();
  const item = _id ? await equipment.findOne({ _id }, { projection: { lockVersion: 0 } }) : null;
  if (!item) throw new HttpError(404, "Equipment not found");
  const isOwner = item.owner.id === user.id;
  const live = item.status === "approved" && !item.owner.suspended && !item.sampleHidden;
  if (!live && !isOwner && user.role !== "admin") throw new HttpError(404, "Equipment not found");
  return { item, isOwner };
}

router.get("/:id", verifyToken, async (req, res) => {
  const { item, isOwner } = await loadVisible(String(req.params.id), req.user!);
  const { users, equipment: all } = await collections();
  const [owner, ownerListings, [withToday]] = await Promise.all([
    users.findOne({ _id: toObjectId(item.owner.id)! }, { projection: { createdAt: 1, phone: 1 } }),
    all.countDocuments({ "owner.id": item.owner.id, status: "approved" }),
    all.aggregate([{ $match: { _id: item._id } }, ...availabilityStages()]).toArray(),
  ]);
  res.json({
    ...withToday,
    owner: {
      id: item.owner.id,
      name: item.owner.name,
      image: item.owner.image ?? null,
      verified: item.owner.verified,
      memberSince: owner?.createdAt ?? null,
      phone: item.seed ? null : (owner?.phone ?? null),
      listings: ownerListings,
    },
    isOwner,
  });
});

router.get("/:id/calendar", verifyToken, async (req, res) => {
  const { item } = await loadVisible(String(req.params.id), req.user!);
  const from = parseDay(String(req.query.from ?? "")) ?? todayInDhaka();
  const days = Math.min(Math.max(Number(req.query.days) || 42, 1), 120);
  const to = addDays(from, days - 1);
  const booked = await bookedByDay(item._id!, from, to);
  res.json({
    totalQuantity: item.totalQuantity,
    bufferDays: item.bufferDays,
    days: [...booked.entries()].map(([date, qty]) => ({ date, available: Math.max(0, item.totalQuantity - qty) })),
  });
});

router.get("/:id/quote", verifyToken, async (req, res) => {
  const { item } = await loadVisible(String(req.params.id), req.user!);
  const parsed = quoteQuerySchema.parse(req.query);
  const slot = rentalWindow(item.rentalType, parsed.startDate, parsed.endDate, parsed.hours);
  const query = { ...parsed, startDate: slot.start, endDate: slot.end };
  const { available } = await availableForRange(item, query.startDate, query.endDate);
  const price = priceBooking(item, {
    start: query.startDate,
    end: query.endDate,
    quantity: query.quantity,
    hours: slot.hours,
    delivery: query.delivery,
    withService: query.withService,
  });

  let suggestions: { startDate: string; endDate: string }[] = [];
  if (available < query.quantity && query.quantity <= item.totalQuantity) {
    const length = Math.round((query.endDate.getTime() - query.startDate.getTime()) / DAY);
    const searchFrom = todayInDhaka();
    const searchTo = addDays(query.startDate, 45 + length + item.bufferDays);
    const booked = await bookedByDay(item._id!, searchFrom, searchTo);
    const fits = (start: Date) => {
      for (let i = 0; i <= length + item.bufferDays; i++) {
        if (item.totalQuantity - (booked.get(dayKey(addDays(start, i))) ?? 0) < query.quantity) return false;
      }
      return true;
    };
    const candidates: Date[] = [];
    for (let offset = 1; offset <= 30 && candidates.length < 3; offset++) {
      for (const start of [addDays(query.startDate, offset), addDays(query.startDate, -offset)]) {
        if (start >= searchFrom && candidates.length < 3 && fits(start)) candidates.push(start);
      }
    }
    suggestions = candidates
      .sort((a, b) => a.getTime() - b.getTime())
      .map((start) => ({ startDate: dayKey(start), endDate: dayKey(addDays(start, length)) }));
  }

  res.json({ available, enough: available >= query.quantity, price, suggestions });
});

router.post("/", verifyToken, verifyOwner, async (req, res) => {
  const data = equipmentSchema.parse(req.body);
  data.category = await canonicalCategory(data.category);
  const { equipment, users } = await collections();
  const owner = await users.findOne({ _id: toObjectId(req.user!.id)! });
  const now = new Date();
  const doc: EquipmentDoc = {
    ...data,
    serviceOption: data.serviceOption.kind === "none" ? { kind: "none", fee: 0, feeType: "per_booking" } : data.serviceOption,
    status: "pending",
    rejectionReason: null,
    owner: {
      id: req.user!.id,
      name: req.user!.name,
      email: req.user!.email,
      image: req.user!.image ?? null,
      verified: owner?.ownerVerification?.status === "verified",
    },
    ratingAvg: 0,
    ratingCount: 0,
    bookingCount: 0,
    ...(isDemoEmail(req.user!.email) ? { sampleRecord: true } : {}),
    createdAt: now,
    updatedAt: now,
  };
  const result = await equipment.insertOne(doc);
  res.status(201).json({ ...doc, _id: result.insertedId, message: "Equipment submitted. It will appear once an admin approves it" });
});

router.patch("/:id", verifyToken, verifyOwnerOrAdmin, async (req, res) => {
  const _id = toObjectId(String(req.params.id));
  const { equipment } = await collections();
  const item = _id ? await equipment.findOne({ _id }) : null;
  if (!item) throw new HttpError(404, "Equipment not found");
  if (req.user!.role !== "admin" && item.owner.id !== req.user!.id) {
    throw new HttpError(403, "You can only update your own equipment");
  }

  const data = equipmentUpdateSchema.parse(req.body);
  if (data.category) data.category = await canonicalCategory(data.category);
  const changes: Partial<EquipmentDoc> = { ...data, updatedAt: new Date() };
  if (data.serviceOption?.kind === "none") changes.serviceOption = { kind: "none", fee: 0, feeType: "per_booking" };

  if (data.totalQuantity !== undefined && data.totalQuantity < item.totalQuantity) {
    const today = todayInDhaka();
    const booked = await bookedByDay(item._id, today, addDays(today, 365));
    const [peakDay, peak] = [...booked.entries()].reduce((best, entry) => (entry[1] > best[1] ? entry : best), ["", 0]);
    if (peak > data.totalQuantity) {
      throw new HttpError(409, `${peak} units are already booked on ${peakDay}, so the stock cannot go below ${peak}`);
    }
  }

  const isAdmin = req.user!.role === "admin";
  const reviewFields = ["name", "description", "image", "category", "brand", "model"] as const;
  const contentChanged = reviewFields.some((field) => data[field] !== undefined && data[field] !== item[field]);
  let message = "Equipment updated";
  if (!isAdmin && item.status === "rejected") {
    changes.status = "pending";
    changes.rejectionReason = null;
    message = "Equipment updated and sent back for review";
  } else if (!isAdmin && item.status === "approved" && contentChanged) {
    changes.status = "pending";
    message = "Saved. The name, description, photo or category changed, so the listing is back with our team for a quick review";
  }
  await equipment.updateOne({ _id: item._id }, { $set: changes });
  res.json({ ...(await equipment.findOne({ _id: item._id }, { projection: { lockVersion: 0 } })), message });
});

router.delete("/:id", verifyToken, verifyOwnerOrAdmin, async (req, res) => {
  const _id = toObjectId(String(req.params.id));
  const { equipment, bookings, favorites } = await collections();
  const item = _id ? await equipment.findOne({ _id }) : null;
  if (!item) throw new HttpError(404, "Equipment not found");
  if (req.user!.role !== "admin" && item.owner.id !== req.user!.id) {
    throw new HttpError(403, "You can only delete your own equipment");
  }
  const active = await bookings.countDocuments({
    "equipment.id": item._id,
    $or: [{ status: { $in: ["confirmed", "handed_over"] } }, { status: "pending_payment", holdExpiresAt: { $gt: new Date() } }],
  });
  if (active > 0) {
    throw new HttpError(409, `This equipment has ${active} active ${active === 1 ? "rental" : "rentals"}. Finish or cancel them before deleting`);
  }
  await equipment.deleteOne({ _id: item._id });
  await favorites.deleteMany({ equipmentId: item._id });
  res.json({ message: "Equipment deleted" });
});

export default router;
