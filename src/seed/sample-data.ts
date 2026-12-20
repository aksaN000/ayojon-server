import { createHash } from "node:crypto";
import { ObjectId } from "mongodb";
import { collections, type UserDoc } from "../db.js";
import { addDays, DAY, dayKey, todayInDhaka } from "../services/dates.js";
import { priceBooking } from "../services/pricing.js";
import type { BookingDoc, ClaimDoc, EquipmentDoc, PaymentDoc, ReviewDoc, UserInfo } from "../types.js";
import { ITEMS, OWNERS } from "./catalog.js";

const SEED = 20261217;
let state = SEED;
const random = () => {
  state = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(state ^ (state >>> 15), 1 | state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const between = (min: number, max: number) => Math.floor(random() * (max - min + 1)) + min;
const pick = <T>(list: T[]) => list[Math.floor(random() * list.length)];

const CUSTOMER_NAMES = [
  "Sadia Islam", "Rafiq Uddin", "Mehedi Hasan", "Tasnim Rahman", "Nafis Chowdhury", "Jannatul Ferdous", "Imran Kabir",
  "Sumaiya Khan", "Rakib Hasan", "Lamia Sultana", "Shuvo Saha", "Anika Tabassum", "Zubair Alam", "Priya Barua",
];

const REVIEW_LINES: Record<string, string[]> = {
  "Event Equipment": [
    "Everything arrived on time and the crew set it up before the guests came. Chairs were clean.",
    "Exactly the number we booked, no last minute excuses. Will book again for my brother's wedding.",
    "Setup crew was polite and fast. The deposit came back the day after.",
    "Good quality for the price. The live stock count saved me calling ten decorators.",
  ],
  "Sound & Lighting": [
    "Sound was clear all evening and the operator handled the mic changes smoothly.",
    "The lights made the stage look beautiful in the photos. Very professional team.",
    "Fair price and no hidden charges. Delivery fee was exactly what was shown.",
  ],
  "Power & Generators": [
    "The generator ran quietly through the whole reception during load-shedding. Nobody noticed.",
    "Operator stayed the whole night and handled the fuel. Peace of mind for the family.",
    "Coolers made a huge difference in the May heat. Easy pickup and return.",
  ],
  "Photography Equipment": [
    "Camera was spotless with charged batteries. Perfect for my client's holud shoot.",
    "Drone kit was in great condition and the handover photos made the deposit return quick.",
    "Great gear, fair deposit, and the owner explained everything at pickup.",
  ],
  "Decoration & Party": [
    "The flower wall was the most photographed corner of the holud. Setup was done in an hour.",
    "Letters looked exactly like the pictures and the crew collected everything the next morning.",
    "Photo booth operator was friendly and the prints came out in seconds. Guests loved it.",
  ],
  "Catering & Kitchen": [
    "Pots were clean and heavy enough for proper biryani. Saved us buying new ones.",
    "Everything was counted at handover and the deposit came back the next day.",
  ],
  "Medical & Care": [
    "Bed arrived the same day my father was discharged and the team set it up in his room.",
    "The concentrator was spotless and the technician explained everything to my mother.",
    "Much cheaper than buying for a few weeks of recovery. Pickup was on time.",
  ],
  "Camping & Outdoor": [
    "Tent stayed dry through a night of rain at Sajek. Good quality for the price.",
    "Everything was clean and packed neatly. Will rent again for Bandarban.",
  ],
  "Sports & Fitness": [
    "Everything was in the bag as listed and the balls were new. Our office tournament went smoothly.",
    "Great for our winter badminton nights on the roof. Will rent again next month.",
  ],
  "Venues & Spaces": [
    "The hall was clean, the generator kicked in during load-shedding and the staff were helpful.",
    "Perfect field for our office league. Floodlights were bright and the changing room was clean.",
  ],
  "Tools & DIY": [
    "Saved me buying a drill I would use twice a year. Kit was complete.",
    "Washer cleaned our roof and water tank in an afternoon. Easy pickup.",
  ],
  "Construction Equipment": [
    "Machine started first time and the operator knew his job. Finished the casting by afternoon.",
    "Fair hourly rate and no surprise charges at the end.",
  ],
  default: [
    "Good condition and fair price. The handover was quick and well documented.",
    "Exactly as described. Would rent again.",
  ],
};

const SEASON: Record<number, number> = { 0: 1.8, 1: 1.6, 2: 1.2, 3: 1.0, 4: 0.9, 5: 1.0, 6: 0.6, 7: 0.6, 8: 0.7, 9: 0.9, 10: 1.6, 11: 2.0 };

async function findUser(email: string) {
  const { users } = await collections();
  return users.findOne({ email });
}

const PENDING_VERIFICATION: Record<string, string> = { buildeasy: "sample-trade-licence.svg", agrohire: "sample-nid.svg" };

const SHOWCASE = ["round-table", "flower-stand", "moving-head-light", "toolbox-kit", "trekking-backpack", "football-field"];
const NEWEST = [
  "popcorn-machine",
  "fog-machine",
  "telephoto-lens",
  "portable-generator-3kva",
  "camera-drone",
  "cushioned-banquet-chair",
  "stage-sofa",
  "chafing-dish",
  "camera-gimbal",
  "led-par-light",
  "walkie-talkie",
  "rotary-hammer",
  "fairy-lights",
  "concrete-mixer",
];

const stableId = (label: string) => new ObjectId(createHash("md5").update(`ayojon:${label}`).digest("hex").slice(0, 24));

export async function refreshSampleData(clientUrl: string) {
  state = SEED;
  const demoCustomer = await findUser("demo.customer@ayojon.app");
  const demoOwner = await findUser("demo.owner@ayojon.app");
  if (!demoCustomer || !demoOwner) throw new Error("Demo accounts not found. Run `npm run demo-users` in the client first.");

  const { users, equipment, bookings, payments, reviews, favorites } = await collections();
  const oldEquipment = await equipment.distinct("_id", { seed: true });
  await Promise.all([
    equipment.deleteMany({ seed: true }),
    bookings.deleteMany({ seed: true }),
    payments.deleteMany({ seed: true }),
    reviews.deleteMany({ seed: true }),
    favorites.deleteMany({ userId: String(demoCustomer._id), equipmentId: { $in: oldEquipment } }),
    users.deleteMany({ seed: true } as object),
  ]);

  const now = new Date();
  const today = todayInDhaka();
  const monthsAgo = (n: number) => new Date(now.getTime() - n * 30 * DAY);

  await users.updateOne({ _id: demoOwner._id }, { $set: { createdAt: monthsAgo(15) } });
  await users.updateOne({ _id: demoCustomer._id }, { $set: { createdAt: monthsAgo(9) } });

  const ownerInfo = new Map<string, UserInfo & { verified: boolean }>();
  for (const owner of OWNERS) {
    if (owner.key === "demo") {
      ownerInfo.set("demo", { id: String(demoOwner._id), name: demoOwner.name, email: demoOwner.email, image: demoOwner.image ?? null, verified: true });
      continue;
    }
    const _id = stableId(`owner:${owner.key}`);
    const email = `${owner.key}@owners.ayojon.app`;
    const pendingDocument = PENDING_VERIFICATION[owner.key];
    await users.insertOne({
      _id,
      name: owner.name,
      email,
      emailVerified: false,
      image: null,
      role: "owner",
      phone: owner.phone,
      address: `${owner.area}, ${owner.district}`,
      ownerVerification: owner.verified
        ? { status: "verified", documentUrl: null, note: "Verified during setup" }
        : pendingDocument
          ? { status: "pending", documentUrl: `${clientUrl}/samples/${pendingDocument}`, note: null }
          : { status: "none", documentUrl: null, note: null },
      createdAt: monthsAgo(between(13, 30)),
      updatedAt: now,
      seed: true,
    } as UserDoc);
    ownerInfo.set(owner.key, { id: String(_id), name: owner.name, email, image: null, verified: owner.verified });
  }

  const customers: UserInfo[] = [];
  for (const [i, name] of CUSTOMER_NAMES.entries()) {
    const _id = stableId(`customer:${i}`);
    const email = `customer${i + 1}@customers.ayojon.app`;
    await users.insertOne({
      _id, name, email, emailVerified: false, image: null, role: "customer", phone: null, address: "Dhaka",
      createdAt: monthsAgo(between(1, 14)), updatedAt: now, seed: true,
    } as UserDoc);
    customers.push({ id: String(_id), name, email, image: null });
  }
  const nusrat: UserInfo = { id: String(demoCustomer._id), name: demoCustomer.name, email: demoCustomer.email, image: demoCustomer.image ?? null };

  const items: (EquipmentDoc & { _id: ObjectId; key: string; typicalQty: [number, number] })[] = [];
  for (const [i, seed] of ITEMS.entries()) {
    const owner = ownerInfo.get(seed.owner)!;
    const location = OWNERS.find((o) => o.key === seed.owner)!;
    const { key, owner: _owner, typicalQty, status, rejectionReason, ...fields } = seed;
    const doc = {
      ...fields,
      _id: stableId(`equipment:${key}`),
      image: `${clientUrl}/gear/${key}.jpg`,
      location: { area: location.area, district: location.district },
      status: status ?? "approved",
      rejectionReason: rejectionReason ?? null,
      owner,
      ratingAvg: 0,
      ratingCount: 0,
      bookingCount: 0,
      createdAt: status
        ? addDays(today, -between(1, 4))
        : NEWEST.includes(key)
          ? addDays(today, -(2 + NEWEST.indexOf(key) * 3))
          : monthsAgo(14 + (i % 6)),
      updatedAt: now,
      seed: true,
      key,
      typicalQty,
    };
    items.push(doc as never);
  }
  const bookable = items.filter((item) => item.status === "approved");

  const usage = new Map<string, number>();
  const fits = (item: (typeof items)[number], start: Date, blockedUntil: Date, qty: number) => {
    for (let t = start.getTime(); t <= blockedUntil.getTime(); t += DAY) {
      if ((usage.get(`${item.key}:${dayKey(new Date(t))}`) ?? 0) + qty > item.totalQuantity) return false;
    }
    return true;
  };
  const occupy = (item: (typeof items)[number], start: Date, blockedUntil: Date, qty: number) => {
    for (let t = start.getTime(); t <= blockedUntil.getTime(); t += DAY) {
      const k = `${item.key}:${dayKey(new Date(t))}`;
      usage.set(k, (usage.get(k) ?? 0) + qty);
    }
  };

  const itemById = new Map(items.map((item) => [String(item._id), item]));
  const realBookings = await bookings.find({ seed: { $ne: true }, "equipment.id": { $in: items.map((item) => item._id) } }).toArray();
  for (const booking of realBookings) {
    const item = itemById.get(String(booking.equipment.id));
    if (!item) continue;
    const holding = booking.status === "pending_payment" && booking.holdExpiresAt && booking.holdExpiresAt > now;
    if (booking.status === "confirmed" || booking.status === "handed_over" || holding) occupy(item, booking.startDate, booking.blockedUntil, booking.quantity);
    if (["confirmed", "handed_over", "completed"].includes(booking.status)) item.bookingCount += 1;
  }
  const realReviews = await reviews.find({ seed: { $ne: true }, equipmentId: { $in: items.map((item) => item._id) } }).toArray();

  const bookingDocs: BookingDoc[] = [];
  const paymentDocs: PaymentDoc[] = [];
  const reviewDocs: ReviewDoc[] = [];

  const weightFor = (item: (typeof items)[number]) =>
    SHOWCASE.includes(item.key)
      ? 30
      : (
      {
        "Event Equipment": 5,
        "Sound & Lighting": 4,
        "Power & Generators": 4,
        "Photography Equipment": 3,
        "Decoration & Party": 3,
        "Catering & Kitchen": 3,
        "Medical & Care": 2,
        "Camping & Outdoor": 2,
        "Sports & Fitness": 2,
        "Venues & Spaces": 2,
        "Tools & DIY": 2,
      } as Record<string, number>
    )[item.category] ?? 1;
  const lengthFor = (item: (typeof items)[number]) =>
    item.rentalType === "hourly" ? 1 : item.rentalType === "weekly" ? between(7, 14) : item.rentalType === "monthly" ? between(30, 60) : between(1, 3);
  const weighted = bookable.flatMap((item) => Array.from({ length: weightFor(item) }, () => item));

  const makeBooking = (
    item: (typeof items)[number],
    customer: UserInfo,
    start: Date,
    days: number,
    status: BookingDoc["status"],
    options: { qty?: number; claim?: number; claimReason?: string; claimStatus?: ClaimDoc["status"]; reply?: string; overdue?: boolean; reviewed?: boolean } = {},
  ) => {
    const end = addDays(start, days - 1);
    const blockedUntil = addDays(end, item.bufferDays);
    const qty = Math.min(options.qty ?? between(item.typicalQty[0], item.typicalQty[1]), item.totalQuantity);
    const createdAt = new Date(Math.min(start.getTime() - between(3, 21) * DAY - between(0, 20) * 3600 * 1000, Date.now() - between(1, 72) * 3600 * 1000));
    if (createdAt < item.createdAt) return null;
    if (!fits(item, start, blockedUntil, qty)) return null;
    occupy(item, start, blockedUntil, qty);

    const delivery = item.deliveryFee > 0 && random() < 0.75;
    const withService = item.serviceOption.kind !== "none" && random() < 0.6;
    const hours = item.rentalType === "hourly" ? between(3, 8) : undefined;
    const price = priceBooking(item, { start, end, quantity: qty, delivery, withService, hours });
    const _id = new ObjectId();
    const owner = item.owner;
    const claim = options.claim ?? 0;

    const handedOver = ["handed_over", "completed"].includes(status);
    const returnedAt = new Date(end.getTime() + 20 * 3600 * 1000);
    const claimReason = claim
      ? (options.claimReason ?? pick(["Two chairs returned with cracked legs.", "One light returned with a broken lens.", "Fabric torn near one pole."]))
      : "";
    const booking: BookingDoc & { _id: ObjectId } = {
      _id,
      equipment: { id: item._id, name: item.name, image: item.image, category: item.category, rentalType: item.rentalType },
      customer,
      owner: { id: owner.id, name: owner.name, email: owner.email, image: owner.image ?? null },
      startDate: start,
      endDate: end,
      blockedUntil,
      quantity: qty,
      contactNumber: `017${between(10000000, 99999999)}`,
      deliveryAddress: pick(["House 21, Road 7, Dhanmondi", "Block C, Section 12, Mirpur", "Sector 7, Uttara", "Lalbagh Road, Old Dhaka", "Bashundhara R/A, Block D", "Khilgaon Taltola", "Mohammadpur Town Hall area"]) + ", Dhaka",
      delivery,
      withService,
      notes: random() < 0.3 ? pick(["Please call 30 minutes before arrival.", "Rooftop event, lift available.", "Gate is on the lane behind the mosque."]) : "",
      price,
      status,
      paymentStatus: status === "cancelled" ? "partially_refunded" : status === "completed" ? (claim >= price.deposit ? "paid" : "partially_refunded") : "paid",
      holdExpiresAt: null,
      stripeSessionId: null,
      handover: handedOver
        ? { photos: claim ? [item.image] : [], note: "Counted and checked with the customer at handover.", at: new Date(start.getTime() + 9 * 3600 * 1000) }
        : null,
      returned:
        status === "completed"
          ? {
              photos: claim ? [item.image] : [],
              note: claim ? "Returned with damage noted below." : "Returned complete and in good condition.",
              at: returnedAt,
              damageClaim: claim,
              claimReason,
            }
          : null,
      claim:
        status === "completed" && claim
          ? {
              amount: claim,
              reason: claimReason,
              status: options.claimStatus ?? "accepted",
              respondBy: new Date(returnedAt.getTime() + 48 * 3600 * 1000),
              reply: options.reply ?? null,
              replyPhotos: [],
              decision: null,
              settledAt: ["pending", "disputed"].includes(options.claimStatus ?? "accepted") ? null : new Date(returnedAt.getTime() + 48 * 3600 * 1000),
            }
          : null,
      overdue: options.overdue ?? false,
      pickupCode: String(between(0, 999_999)).padStart(6, "0"),
      returnCode: String(between(0, 999_999)).padStart(6, "0"),
      sampleRenter: customer.id !== nusrat.id,
      reviewed: options.reviewed ?? false,
      createdAt,
      updatedAt: now,
      seed: true,
    };
    bookingDocs.push(booking);

    const refunded = status === "cancelled" ? price.total - Math.round(price.rental * 0.5) : status === "completed" ? price.deposit - claim : 0;
    paymentDocs.push({
      bookingId: _id,
      customerId: customer.id,
      ownerId: owner.id,
      equipmentName: item.name,
      stripeSessionId: `cs_seed_${_id}`,
      paymentIntentId: null,
      amount: price.total,
      currency: "bdt",
      status: booking.paymentStatus,
      refunded,
      createdAt,
      updatedAt: now,
      seed: true,
    });
    item.bookingCount += 1;
    return booking;
  };

  for (let monthBack = 11; monthBack >= 0; monthBack--) {
    const monthStart = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - monthBack, 1));
    const daysInMonth = new Date(Date.UTC(monthStart.getUTCFullYear(), monthStart.getUTCMonth() + 1, 0)).getUTCDate();
    const target = Math.round(20 * SEASON[monthStart.getUTCMonth()]);
    for (let n = 0; n < target; n++) {
      const item = pick(weighted);
      const start = addDays(monthStart, between(0, daysInMonth - 1));
      const days = lengthFor(item);
      const end = addDays(start, days - 1);
      if (start > addDays(today, 30)) continue;
      let status: BookingDoc["status"];
      if (end < addDays(today, -3)) status = random() < 0.09 ? "cancelled" : "completed";
      else if (start <= today && end >= today) status = "handed_over";
      else if (start > today) status = "confirmed";
      else continue;
      const claim = status === "completed" && random() < 0.1 ? Math.min(item.deposit, pick([500, 900, 1500])) : 0;
      makeBooking(item, pick(customers), start, days, status, { claim });
    }
  }

  for (let n = 0; n < 14; n++) {
    const item = pick(weighted);
    const start = addDays(today, between(1, 28));
    makeBooking(item, pick(customers), start, lengthFor(item), "confirmed");
  }

  const byKey = (key: string) => items.find((item) => item.key === key)!;
  makeBooking(byKey("wireless-microphone"), nusrat, addDays(today, -40), 1, "completed", { qty: 1, reviewed: true });
  makeBooking(byKey("plastic-chair"), nusrat, addDays(today, -12), 2, "completed", { qty: 150 });
  makeBooking(byKey("fairy-lights"), nusrat, addDays(today, 2), 2, "confirmed", { qty: 6 });
  const pendingClaim = makeBooking(byKey("deg-cooking-pot"), nusrat, addDays(today, -3), 2, "completed", {
    qty: 4,
    claim: 300,
    claimReason: "One deg returned with a dented lid that no longer closes.",
    claimStatus: "pending",
  });
  if (pendingClaim?.claim) pendingClaim.claim.respondBy = new Date(now.getTime() + 40 * 3600 * 1000);
  makeBooking(byKey("round-table"), pick(customers), addDays(today, -5), 1, "completed", {
    qty: 12,
    claim: 1200,
    claimReason: "Two tablecloths came back with burn marks from a chafing dish burner and cannot be used again.",
    claimStatus: "disputed",
    reply: "The marks were already there at delivery. The handover photo is taken from far away and does not show the cloths up close.",
  });
  makeBooking(byKey("generator-20kva"), pick(customers), addDays(today, -9), 3, "handed_over", { qty: 1, overdue: true });
  makeBooking(byKey("stand-fan"), nusrat, addDays(today, -1), 3, "handed_over", { qty: 10 });

  const completed = bookingDocs.filter((b) => b.status === "completed");
  for (const booking of completed) {
    const isNusratUnreviewed = booking.customer.id === nusrat.id && !booking.reviewed;
    if (isNusratUnreviewed || (booking.customer.id !== nusrat.id && random() > 0.65)) continue;
    const rating = random() < 0.7 ? 5 : random() < 0.85 ? 4 : 3;
    const lines = REVIEW_LINES[booking.equipment.category] ?? REVIEW_LINES.default;
    booking.reviewed = true;
    reviewDocs.push({
      bookingId: booking._id!,
      equipmentId: booking.equipment.id,
      ownerId: booking.owner.id,
      customer: { id: booking.customer.id, name: booking.customer.name, email: booking.customer.email, image: null },
      rating,
      comment: pick(lines),
      createdAt: new Date(Math.min(booking.endDate.getTime() + between(1, 5) * DAY, Date.now() - between(1, 48) * 3600 * 1000)),
      seed: true,
    });
  }

  for (const item of items) {
    const itemReviews = [...reviewDocs, ...realReviews].filter((r) => String(r.equipmentId) === String(item._id));
    item.ratingCount = itemReviews.length;
    item.ratingAvg = itemReviews.length ? Math.round((itemReviews.reduce((s, r) => s + r.rating, 0) / itemReviews.length) * 10) / 10 : 0;
  }

  await equipment.insertMany(items.map(({ key: _key, typicalQty: _qty, ...doc }) => doc));
  await bookings.insertMany(bookingDocs);
  await payments.insertMany(paymentDocs);
  if (reviewDocs.length) await reviews.insertMany(reviewDocs);
  await favorites.insertMany(
    ["generator-20kva", "shamiana-section", "mirrorless-camera"].map((key, i) => ({
      userId: nusrat.id,
      equipmentId: byKey(key)._id,
      createdAt: new Date(now.getTime() - i * DAY),
    })),
  );

  const statusCount = (s: string) => bookingDocs.filter((b) => b.status === s).length;
  return (
    `Seeded ${items.length} listings, ${bookingDocs.length} bookings (${statusCount("completed")} completed, ${statusCount("handed_over")} out now, ${statusCount("confirmed")} upcoming, ${statusCount("cancelled")} cancelled), ${paymentDocs.length} payments, ${reviewDocs.length} reviews.`
  );
}
