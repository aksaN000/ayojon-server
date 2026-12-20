import { Router } from "express";
import { collections } from "../db.js";
import { verifyAdmin, verifyOwner, verifyToken } from "../middleware/auth.js";
import { addDays, DAY, todayInDhaka } from "../services/dates.js";
import { realOnly, realPeople } from "../services/site.js";
import type { BookingStatus } from "../types.js";

const router = Router();
router.use(verifyToken);

const ACTIVE: BookingStatus[] = ["confirmed", "handed_over"];
const BOOKED: BookingStatus[] = ["confirmed", "handed_over", "completed"];

function lastMonths(count: number) {
  const now = new Date();
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (count - 1 - i), 1));
    return d.toISOString().slice(0, 7);
  });
}

function fillMonths<T extends { _id: string }>(rows: T[], months: string[], empty: Omit<T, "_id">) {
  const byMonth = new Map(rows.map((row) => [row._id, row]));
  return months.map((month) => ({ month, ...(byMonth.get(month) ?? empty) }));
}

router.get("/admin", verifyAdmin, async (_req, res) => {
  const { users, equipment, bookings, payments } = await collections();
  const months = lastMonths(12);
  const since = new Date(`${months[0]}-01T00:00:00Z`);
  const people = await realPeople();
  const real = await realOnly<Record<string, unknown>>();

  const [roleRows, equipmentRows, bookingRows, revenueRows, monthlyBookings, monthlyRevenue, categories] = await Promise.all([
    users.aggregate<{ _id: string | null; count: number }>([{ $match: people }, { $group: { _id: "$role", count: { $sum: 1 } } }]).toArray(),
    equipment.aggregate<{ _id: string; count: number }>([{ $match: real }, { $group: { _id: "$status", count: { $sum: 1 } } }]).toArray(),
    bookings.aggregate<{ _id: string; count: number }>([{ $match: real }, { $group: { _id: "$status", count: { $sum: 1 } } }]).toArray(),
    payments.aggregate<{ gross: number; refunded: number }>([{ $match: real }, { $group: { _id: null, gross: { $sum: "$amount" }, refunded: { $sum: "$refunded" } } }]).toArray(),
    bookings
      .aggregate<{ _id: string; bookings: number; completed: number }>([
        { $match: { ...real, status: { $in: [...BOOKED, "cancelled"] }, startDate: { $gte: since } } },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m", date: "$startDate" } },
            bookings: { $sum: 1 },
            completed: { $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] } },
          },
        },
      ])
      .toArray(),
    payments
      .aggregate<{ _id: string; revenue: number }>([
        { $match: { ...real, createdAt: { $gte: since } } },
        { $group: { _id: { $dateToString: { format: "%Y-%m", date: "$createdAt" } }, revenue: { $sum: { $subtract: ["$amount", "$refunded"] } } } },
      ])
      .toArray(),
    bookings
      .aggregate<{ _id: string; bookings: number }>([
        { $match: { ...real, status: { $in: BOOKED } } },
        { $group: { _id: "$equipment.category", bookings: { $sum: 1 } } },
        { $sort: { bookings: -1 } },
      ])
      .toArray(),
  ]);

  const count = (rows: { _id: string | null; count: number }[], keys: (string | null)[]) =>
    rows.filter((row) => keys.includes(row._id)).reduce((sum, row) => sum + row.count, 0);
  const revenue = revenueRows[0] ?? { gross: 0, refunded: 0 };

  res.json({
    totals: {
      users: count(roleRows, [null, "customer", "owner", "admin"]),
      customers: count(roleRows, [null, "customer"]),
      owners: count(roleRows, ["owner"]),
      admins: count(roleRows, ["admin"]),
      equipment: count(equipmentRows, ["approved", "pending", "rejected"]),
      pendingApprovals: count(equipmentRows, ["pending"]),
      bookings: count(bookingRows, [...BOOKED, "cancelled"]),
      activeRentals: count(bookingRows, ACTIVE),
      completedRentals: count(bookingRows, ["completed"]),
      cancelled: count(bookingRows, ["cancelled"]),
      revenue: revenue.gross - revenue.refunded,
    },
    monthly: fillMonths(monthlyBookings, months, { bookings: 0, completed: 0 }).map((row, i) => ({
      ...row,
      revenue: fillMonths(monthlyRevenue, months, { revenue: 0 })[i].revenue,
    })),
    categories: categories.map((row) => ({ category: row._id, bookings: row.bookings })),
  });
});

router.get("/owner", verifyOwner, async (req, res) => {
  const ownerId = req.user!.id;
  const { equipment, bookings, payments } = await collections();
  const months = lastMonths(12);
  const since = new Date(`${months[0]}-01T00:00:00Z`);
  const today = todayInDhaka();
  const windowStart = addDays(today, -29);

  const [listingRows, bookingRows, paymentRows, heldDeposits, monthly, items, recentBookings, upcoming] = await Promise.all([
    equipment.aggregate<{ _id: string; count: number }>([{ $match: { "owner.id": ownerId } }, { $group: { _id: "$status", count: { $sum: 1 } } }]).toArray(),
    bookings.aggregate<{ _id: string; count: number }>([{ $match: { "owner.id": ownerId } }, { $group: { _id: "$status", count: { $sum: 1 } } }]).toArray(),
    payments.aggregate<{ gross: number; refunded: number }>([{ $match: { ownerId } }, { $group: { _id: null, gross: { $sum: "$amount" }, refunded: { $sum: "$refunded" } } }]).toArray(),
    bookings
      .aggregate<{ held: number }>([
        { $match: { "owner.id": ownerId, $or: [{ status: { $in: ACTIVE } }, { "claim.status": { $in: ["pending", "disputed"] } }] } },
        { $group: { _id: null, held: { $sum: { $cond: [{ $in: ["$status", ACTIVE] }, "$price.deposit", "$claim.amount"] } } } },
      ])
      .toArray(),
    payments
      .aggregate<{ _id: string; earnings: number; rentals: number }>([
        { $match: { ownerId, createdAt: { $gte: since } } },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m", date: "$createdAt" } },
            earnings: { $sum: { $subtract: ["$amount", "$refunded"] } },
            rentals: { $sum: 1 },
          },
        },
      ])
      .toArray(),
    equipment.find({ "owner.id": ownerId, status: "approved" }, { projection: { name: 1, totalQuantity: 1 } }).toArray(),
    bookings
      .find(
        { "owner.id": ownerId, status: { $in: BOOKED }, startDate: { $lte: today }, blockedUntil: { $gte: windowStart } },
        { projection: { "equipment.id": 1, startDate: 1, endDate: 1, quantity: 1 } },
      )
      .toArray(),
    bookings.countDocuments({ "owner.id": ownerId, status: "confirmed", startDate: { $gte: today, $lte: addDays(today, 7) } }),
  ]);

  const unitDays = new Map<string, number>();
  for (const booking of recentBookings) {
    const first = Math.max(booking.startDate.getTime(), windowStart.getTime());
    const last = Math.min(booking.endDate.getTime(), today.getTime());
    if (last < first) continue;
    const days = Math.round((last - first) / DAY) + 1;
    const key = String(booking.equipment.id);
    unitDays.set(key, (unitDays.get(key) ?? 0) + days * booking.quantity);
  }
  const utilisation = items
    .map((item) => ({
      name: item.name,
      utilisation: Math.round(((unitDays.get(String(item._id)) ?? 0) / (item.totalQuantity * 30)) * 100),
    }))
    .sort((a, b) => b.utilisation - a.utilisation);

  const count = (rows: { _id: string; count: number }[], keys: string[]) =>
    rows.filter((row) => keys.includes(row._id)).reduce((sum, row) => sum + row.count, 0);
  const paid = paymentRows[0] ?? { gross: 0, refunded: 0 };

  res.json({
    totals: {
      equipment: count(listingRows, ["approved", "pending", "rejected"]),
      approved: count(listingRows, ["approved"]),
      pending: count(listingRows, ["pending"]),
      activeRentals: count(bookingRows, ACTIVE),
      completedRentals: count(bookingRows, ["completed"]),
      earnings: paid.gross - paid.refunded - (heldDeposits[0]?.held ?? 0),
      depositsHeld: heldDeposits[0]?.held ?? 0,
      upcomingHandovers: upcoming,
      averageUtilisation: utilisation.length
        ? Math.round(utilisation.reduce((sum, item) => sum + item.utilisation, 0) / utilisation.length)
        : 0,
    },
    monthly: fillMonths(monthly, months, { earnings: 0, rentals: 0 }),
    utilisation,
  });
});

export default router;
