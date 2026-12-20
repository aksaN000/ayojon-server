import { Router } from "express";
import type { Filter } from "mongodb";
import { collections, type UserDoc } from "../db.js";
import { verifyToken } from "../middleware/auth.js";
import { addDays, DAY, todayInDhaka } from "../services/dates.js";
import { type Activity, type Attention, metricOf, newestFirst, parseRange, since, windowOf } from "../services/insights.js";
import { realOnly, realPeople } from "../services/site.js";
import type { BookingDoc, EquipmentDoc, PaymentDoc, ReviewDoc } from "../types.js";

const router = Router();
router.use(verifyToken);

const BOOKED: BookingDoc["status"][] = ["confirmed", "handed_over", "completed", "cancelled"];
const DATE_ONLY = { createdAt: 1 };
const PAY_FIELDS = { amount: 1, refunded: 1, createdAt: 1 };
const DAY_FIELDS = { startDate: 1, endDate: 1, quantity: 1 };
const EVENT_FIELDS = { status: 1, quantity: 1, createdAt: 1, "equipment.name": 1, "customer.name": 1, "owner.name": 1 };
const REVIEW_FIELDS = { rating: 1, comment: 1, createdAt: 1, equipmentId: 1, "customer.name": 1 };
const one = <T extends { createdAt: Date }>(rows: T[]) => rows.map((row) => ({ at: row.createdAt, v: 1 }));
const net = (rows: PaymentDoc[]) => rows.map((row) => ({ at: row.createdAt, v: row.amount - row.refunded }));
const rentalDays = (rows: BookingDoc[]) =>
  rows.map((row) => ({ at: row.startDate, v: (Math.round((row.endDate.getTime() - row.startDate.getTime()) / DAY) + 1) * row.quantity }));

function bookingEvent(booking: BookingDoc, href: string, viewer: "admin" | "owner" | "customer"): Activity {
  const who = viewer === "customer" ? booking.owner.name : booking.customer.name;
  const text =
    viewer === "customer"
      ? `You booked ${booking.equipment.name}`
      : viewer === "owner"
        ? `${booking.customer.name} booked ${booking.quantity > 1 ? `${booking.quantity} x ` : ""}${booking.equipment.name}`
        : `${booking.customer.name} booked ${booking.equipment.name} from ${booking.owner.name}`;
  return { type: booking.status === "cancelled" ? "cancelled" : "booking", at: booking.createdAt, text: booking.status === "cancelled" ? `${text}, later cancelled` : text, by: viewer === "admin" ? null : who, href };
}

router.get("/", async (req, res) => {
  const range = parseRange(req.query.range);
  const window = windowOf(range);
  const from = since(window);
  const today = todayInDhaka();
  const { users, equipment, bookings, payments, reviews } = await collections();
  const user = req.user!;

  if (user.role === "admin") {
    const real = await realOnly<BookingDoc>();
    const realItems = await realOnly<EquipmentDoc>();
    const realPay = await realOnly<PaymentDoc>();
    const people = (await realPeople()) as Filter<UserDoc>;
    const [pay, booked, joined, listed, pendingItems, pendingOwners, disputed, overdue, recentBookings, recentReviews, recentUsers, recentItems] = await Promise.all([
      payments.find({ ...realPay, createdAt: { $gte: from } }, { projection: PAY_FIELDS }).toArray(),
      bookings.find({ ...real, status: { $in: BOOKED }, createdAt: { $gte: from } }, { projection: DATE_ONLY }).toArray(),
      users.find({ ...people, createdAt: { $gte: from } }, { projection: { createdAt: 1 } }).toArray(),
      equipment.find({ ...realItems, createdAt: { $gte: from } }, { projection: { createdAt: 1 } }).toArray(),
      equipment.countDocuments({ ...realItems, status: "pending" }),
      users.countDocuments({ ...people, "ownerVerification.status": "pending" }),
      bookings.countDocuments({ ...real, "claim.status": "disputed" }),
      bookings.countDocuments({ ...real, status: "handed_over", endDate: { $lt: today } }),
      bookings.find({ ...real, status: { $in: BOOKED } }, { projection: EVENT_FIELDS }).sort({ createdAt: -1 }).limit(8).toArray(),
      reviews.find({ ...(await realOnly<ReviewDoc>()) }, { projection: REVIEW_FIELDS }).sort({ createdAt: -1 }).limit(5).toArray(),
      users.find(people, { projection: { name: 1, role: 1, createdAt: 1 } }).sort({ createdAt: -1 }).limit(5).toArray(),
      equipment.find(realItems, { projection: { name: 1, "owner.name": 1, createdAt: 1, status: 1 } }).sort({ createdAt: -1 }).limit(5).toArray(),
    ]);
    const attention: Attention[] = [
      { count: disputed, title: "Disputed damage claims", text: "The renter disagreed with a claim. Decide how much of the deposit the owner keeps.", href: "/dashboard/admin/disputes", tone: "urgent" },
      { count: overdue, title: "Overdue returns", text: "Equipment that was not returned on time. Contact both sides or settle.", href: "/dashboard/admin/disputes", tone: "urgent" },
      { count: pendingItems, title: "Listings to review", text: "New or edited equipment waiting for approval before it goes live.", href: "/dashboard/admin/equipment?status=pending" },
      { count: pendingOwners, title: "Owners to verify", text: "Owners sent an ID or trade licence for the verified badge.", href: "/dashboard/admin/verifications" },
    ];
    const activity = newestFirst([
      ...recentBookings.map((b) => bookingEvent(b, "/dashboard/admin/rentals", "admin")),
      ...recentReviews.map((r): Activity => ({ type: "review", at: r.createdAt, text: `${r.customer.name} left a ${r.rating} star review`, by: null, href: `/equipment/${String(r.equipmentId)}` })),
      ...recentUsers.map((u): Activity => ({ type: "person", at: u.createdAt, text: `${u.name} joined as ${u.role === "owner" ? "an owner" : u.role === "admin" ? "an admin" : "a customer"}`, by: null, href: "/dashboard/admin/users" })),
      ...recentItems.map((e): Activity => ({ type: "listing", at: e.createdAt, text: `${e.owner.name} listed ${e.name}`, by: e.status === "pending" ? "waiting for review" : null, href: "/dashboard/admin/equipment" })),
    ]);
    return res.json({
      range,
      metrics: {
        revenue: metricOf(net(pay), window),
        bookings: metricOf(one(booked), window),
        people: metricOf(one(joined), window),
        listings: metricOf(one(listed), window),
      },
      attention,
      activity,
    });
  }

  if (user.role === "owner") {
    const mine = { "owner.id": user.id };
    const [pay, booked, rented, rated, handovers, returnsDue, pending, rejected, me, recentBookings, recentReviews] = await Promise.all([
      payments.find({ ownerId: user.id, createdAt: { $gte: from } }, { projection: PAY_FIELDS }).toArray(),
      bookings.find({ ...mine, status: { $in: BOOKED }, createdAt: { $gte: from } }, { projection: DATE_ONLY }).toArray(),
      bookings.find({ ...mine, status: { $in: ["confirmed", "handed_over", "completed"] }, startDate: { $gte: from } }, { projection: DAY_FIELDS }).toArray(),
      reviews.find({ ownerId: user.id, createdAt: { $gte: from } }, { projection: DATE_ONLY }).toArray(),
      bookings.countDocuments({ ...mine, status: "confirmed", startDate: { $lte: addDays(today, 1) } }),
      bookings.countDocuments({ ...mine, status: "handed_over", endDate: { $lte: today } }),
      equipment.countDocuments({ ...mine, status: "pending" }),
      equipment.countDocuments({ ...mine, status: "rejected" }),
      users.findOne({ email: user.email }, { projection: { ownerVerification: 1 } }),
      bookings.find({ ...mine, status: { $in: BOOKED } }, { projection: EVENT_FIELDS }).sort({ createdAt: -1 }).limit(10).toArray(),
      reviews.find({ ownerId: user.id }, { projection: REVIEW_FIELDS }).sort({ createdAt: -1 }).limit(5).toArray(),
    ]);
    const verification = me?.ownerVerification?.status ?? "none";
    const attention: Attention[] = [
      { count: returnsDue, title: "Returns due", text: "Rentals ending today or earlier. Check the gear and enter the return code.", href: "/dashboard/owner/rentals", tone: "urgent" },
      { count: handovers, title: "Handovers today or tomorrow", text: "Confirmed rentals starting soon. Hand over the gear and take the pickup code.", href: "/dashboard/owner/rentals" },
      { count: rejected, title: "Listings to fix", text: "An admin asked for changes. Edit and resubmit to go live.", href: "/dashboard/owner/equipment", tone: "urgent" },
      { count: pending, title: "Listings waiting for approval", text: "They go live as soon as an admin approves them.", href: "/dashboard/owner/equipment" },
      {
        count: verification === "verified" || verification === "pending" ? 0 : 1,
        title: "Get the verified badge",
        text: "Upload an NID or trade licence. Verified owners get more bookings.",
        href: "/dashboard/profile",
      },
    ];
    const activity = newestFirst([
      ...recentBookings.map((b) => bookingEvent(b, "/dashboard/owner/rentals", "owner")),
      ...recentReviews.map((r): Activity => ({ type: "review", at: r.createdAt, text: `${r.customer.name} rated your gear ${r.rating} out of 5`, by: r.comment ? `"${r.comment.slice(0, 60)}${r.comment.length > 60 ? "..." : ""}"` : null, href: `/equipment/${String(r.equipmentId)}` })),
    ]);
    return res.json({
      range,
      metrics: {
        earnings: metricOf(net(pay), window),
        bookings: metricOf(one(booked), window),
        days: metricOf(rentalDays(rented), window),
        reviews: metricOf(one(rated), window),
      },
      attention,
      activity,
    });
  }

  const mine = { "customer.id": user.id };
  const [pay, booked, rented, unpaid, pickups, returnsDue, toReview, claims, recentBookings] = await Promise.all([
    payments.find({ customerId: user.id, createdAt: { $gte: from } }, { projection: PAY_FIELDS }).toArray(),
    bookings.find({ ...mine, status: { $in: BOOKED }, createdAt: { $gte: from } }, { projection: DATE_ONLY }).toArray(),
    bookings.find({ ...mine, status: { $in: ["confirmed", "handed_over", "completed"] }, startDate: { $gte: from } }, { projection: DAY_FIELDS }).toArray(),
    bookings.countDocuments({ ...mine, status: "pending_payment", holdExpiresAt: { $gt: new Date() } }),
    bookings.countDocuments({ ...mine, status: "confirmed", startDate: { $lte: addDays(today, 2) } }),
    bookings.countDocuments({ ...mine, status: "handed_over", endDate: { $lte: addDays(today, 1) } }),
    bookings.countDocuments({ ...mine, status: "completed", reviewed: { $ne: true } }),
    bookings.countDocuments({ ...mine, "claim.status": "pending" }),
    bookings.find({ ...mine, status: { $in: BOOKED } }, { projection: EVENT_FIELDS }).sort({ createdAt: -1 }).limit(10).toArray(),
  ]);
  const attention: Attention[] = [
    { count: claims, title: "Damage claims to answer", text: "An owner asked to keep part of your deposit. Accept or dispute it before the deadline.", href: "/dashboard/rentals", tone: "urgent" },
    { count: unpaid, title: "Bookings waiting for payment", text: "Your dates are held for 30 minutes. Finish paying to keep them.", href: "/dashboard/rentals", tone: "urgent" },
    { count: returnsDue, title: "Returns due soon", text: "Hand the gear back by the end date and give the owner your return code.", href: "/dashboard/rentals", tone: "urgent" },
    { count: pickups, title: "Pickups in the next two days", text: "Show your pickup code when the owner hands the gear over.", href: "/dashboard/rentals" },
    { count: toReview, title: "Rentals to review", text: "Tell other renters how it went. It takes a minute.", href: "/dashboard/rentals" },
  ];
  return res.json({
    range,
    metrics: {
      spent: metricOf(net(pay), window),
      bookings: metricOf(one(booked), window),
      days: metricOf(rentalDays(rented), window),
    },
    attention,
    activity: newestFirst(recentBookings.map((b) => bookingEvent(b, "/dashboard/rentals", "customer"))),
  });
});

export default router;
