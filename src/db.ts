import { type Db, MongoClient, ObjectId } from "mongodb";
import type { BookingDoc, EquipmentDoc, FavoriteDoc, PaymentDoc, ReviewDoc, Role } from "./types.js";

let clientPromise: Promise<MongoClient> | null = null;
let indexesReady: Promise<unknown> | null = null;

export function getClient() {
  if (!clientPromise) {
    const uri = process.env.MONGODB_URI;
    if (!uri) throw new Error("MONGODB_URI is not set");
    clientPromise = new MongoClient(uri).connect().catch((error) => {
      clientPromise = null;
      throw error;
    });
  }
  return clientPromise;
}

function ensureIndexes(db: Db) {
  const equipment = db.collection("equipment");
  const bookings = db.collection("bookings");
  return Promise.all([
    equipment.createIndex({ status: 1, createdAt: -1 }),
    equipment.createIndex({ "owner.id": 1 }),
    equipment.createIndex({ category: 1, rentalPrice: 1 }),
    bookings.createIndex({ "equipment.id": 1, status: 1, startDate: 1, blockedUntil: 1 }),
    bookings.createIndex({ "customer.id": 1, createdAt: -1 }),
    bookings.createIndex({ "owner.id": 1, createdAt: -1 }),
    bookings.createIndex({ status: 1, holdExpiresAt: 1 }),
    bookings.createIndex(
      { stripeSessionId: 1 },
      { unique: true, partialFilterExpression: { stripeSessionId: { $type: "string" } } },
    ),
    db.collection("payments").createIndex({ bookingId: 1 }, { unique: true }),
    db.collection("payments").createIndex({ ownerId: 1, createdAt: -1 }),
    db.collection("favorites").createIndex({ userId: 1, equipmentId: 1 }, { unique: true }),
    db.collection("reviews").createIndex({ bookingId: 1 }, { unique: true }),
    db.collection("reviews").createIndex({ equipmentId: 1, createdAt: -1 }),
  ]);
}

export async function getDb(): Promise<Db> {
  const client = await getClient();
  const db = client.db(process.env.DB_NAME ?? "ayojon");
  indexesReady ??= ensureIndexes(db).catch((error) => {
    indexesReady = null;
    throw error;
  });
  await indexesReady;
  return db;
}

export type UserDoc = {
  _id: ObjectId;
  name: string;
  email: string;
  image?: string | null;
  role?: Role;
  phone?: string | null;
  address?: string | null;
  ownerVerification?: { status: "none" | "pending" | "verified" | "rejected"; documentUrl: string | null; note: string | null };
  disabled?: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export async function collections() {
  const db = await getDb();
  return {
    users: db.collection<UserDoc>("user"),
    equipment: db.collection<EquipmentDoc>("equipment"),
    bookings: db.collection<BookingDoc>("bookings"),
    payments: db.collection<PaymentDoc>("payments"),
    favorites: db.collection<FavoriteDoc>("favorites"),
    reviews: db.collection<ReviewDoc>("reviews"),
  };
}

export function toObjectId(id: string) {
  return ObjectId.isValid(id) && String(new ObjectId(id)) === id ? new ObjectId(id) : null;
}

export async function closeDb() {
  if (clientPromise) await (await clientPromise).close();
}
