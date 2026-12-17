import "dotenv/config";
import assert from "node:assert/strict";

process.env.DB_NAME = "ayojon_test";

const { closeDb, collections } = await import("../src/db.js");
const { reserve } = await import("../src/services/reserve.js");
const { availableForRange } = await import("../src/services/availability.js");
const { parseDay } = await import("../src/services/dates.js");

const { equipment, bookings } = await collections();
await bookings.deleteMany({});
await equipment.deleteMany({});

const now = new Date();
const { insertedId } = await equipment.insertOne({
  name: "Plastic chair",
  description: "Race test item",
  category: "Event Equipment",
  brand: "RFL",
  model: "Classic",
  condition: "Good",
  image: "https://example.org/chair.jpg",
  location: { area: "Mirpur", district: "Dhaka" },
  rentalPrice: 25,
  rentalType: "daily",
  totalQuantity: 200,
  bufferDays: 1,
  deposit: 2000,
  deliveryFee: 800,
  serviceOption: { kind: "none", fee: 0, feeType: "per_booking" },
  terms: "Test",
  cancellationPolicy: "flexible",
  status: "approved",
  rejectionReason: null,
  owner: { id: "owner-1", name: "Owner", email: "owner@example.org", image: null, verified: true },
  ratingAvg: 0,
  ratingCount: 0,
  bookingCount: 0,
  createdAt: now,
  updatedAt: now,
});

const start = parseDay("2027-01-14")!;
const end = parseDay("2027-01-15")!;
const attempt = (i: number, quantity: number) =>
  reserve({
    equipmentId: insertedId,
    customer: { id: `customer-${i}`, name: `Customer ${i}`, email: `c${i}@example.org` },
    start,
    end,
    quantity,
    contactNumber: "01700000000",
    deliveryAddress: "Mirpur 10, Dhaka",
    delivery: false,
    withService: false,
    notes: "",
  }).then(
    () => "booked",
    (error: { status?: number }) => (error.status === 409 ? "refused" : `error ${String(error)}`),
  );

const item = (await equipment.findOne({ _id: insertedId }))!;
let passed = 0;
const check = async (label: string, run: () => Promise<void>) => {
  await bookings.deleteMany({});
  await run();
  passed++;
  console.log(`PASS ${label}`);
};

try {
  await check("100 simultaneous requests for 50 of 200 chairs: exactly 4 succeed", async () => {
    const results = await Promise.all(Array.from({ length: 100 }, (_, i) => attempt(i, 50)));
    assert.equal(results.filter((r) => r === "booked").length, 4);
    assert.equal(results.filter((r) => r === "refused").length, 96);
    assert.equal((await availableForRange(item, start, end)).available, 0);
  });

  await check("two customers racing for the last 50: one wins", async () => {
    assert.equal(await attempt(0, 150), "booked");
    const results = await Promise.all([attempt(1, 50), attempt(2, 50)]);
    assert.deepEqual([...results].sort(), ["booked", "refused"]);
  });

  await check("mixed quantities never exceed stock", async () => {
    const sizes = Array.from({ length: 60 }, (_, i) => (i % 5) * 10 + 5);
    await Promise.all(sizes.map((q, i) => attempt(i, q)));
    const total = (await bookings.find({}).toArray()).reduce((sum, b) => sum + b.quantity, 0);
    assert.ok(total <= 200, `booked ${total} of 200`);
    assert.equal((await availableForRange(item, start, end)).available, 200 - total);
  });

  await check("buffer day after the rental is blocked, the next day is free", async () => {
    await attempt(0, 200);
    const nextDay = parseDay("2027-01-16")!;
    const dayAfter = parseDay("2027-01-17")!;
    assert.equal((await availableForRange(item, nextDay, nextDay)).available, 0);
    assert.equal((await availableForRange(item, dayAfter, dayAfter)).available, 200);
  });

  await check("expired payment holds release their stock", async () => {
    await attempt(0, 200);
    await bookings.updateMany({}, { $set: { holdExpiresAt: new Date(Date.now() - 1000) } });
    assert.equal((await availableForRange(item, start, end)).available, 200);
  });

  await check("hourly rentals price by the hour, need hours and stay on one day", async () => {
    const hourly = await equipment.insertOne({ ...item, _id: undefined, name: "Mini excavator", rentalType: "hourly", rentalPrice: 3000, totalQuantity: 1, bufferDays: 0 });
    const book = (i: number, hours?: number) =>
      reserve({
        equipmentId: hourly.insertedId,
        customer: { id: `customer-${i}`, name: `Customer ${i}`, email: `c${i}@example.org` },
        start,
        end,
        quantity: 1,
        hours,
        contactNumber: "01700000000",
        deliveryAddress: "Fatullah, Narayanganj",
        delivery: false,
        withService: false,
        notes: "",
      });
    await assert.rejects(book(0), (error: { status?: number }) => error.status === 400);
    const booking = await book(1, 5);
    assert.equal(booking.price.units, 5);
    assert.equal(booking.price.rental, 15000);
    assert.equal(booking.endDate.getTime(), start.getTime());
    const results = await Promise.all([book(2, 3).then(() => "booked", () => "refused"), book(3, 3).then(() => "booked", () => "refused")]);
    assert.deepEqual(results, ["refused", "refused"]);
    await equipment.deleteOne({ _id: hourly.insertedId });
  });

  console.log(`\n${passed} passed, 0 double bookings`);
} finally {
  await bookings.deleteMany({});
  await equipment.deleteMany({});
  await closeDb();
}
