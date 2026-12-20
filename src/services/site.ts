import type { Filter } from "mongodb";
import { collections, getDb } from "../db.js";

export type SiteMode = "demo" | "live";

export const DEMO_EMAILS = ["demo.customer@ayojon.app", "demo.owner@ayojon.app"];
export const isDemoEmail = (email: string | null | undefined) => Boolean(email && DEMO_EMAILS.includes(email.toLowerCase()));

const KEY = "site-mode";
const TTL = 30_000;
let cached: { mode: SiteMode; until: number } | null = null;

async function meta() {
  return (await getDb()).collection<{ _id: string; mode: SiteMode; at: Date }>("meta");
}

export async function siteMode(fresh = false): Promise<SiteMode> {
  if (!fresh && cached && cached.until > Date.now()) return cached.mode;
  const doc = await (await meta()).findOne({ _id: KEY });
  const mode = doc?.mode ?? "demo";
  cached = { mode, until: Date.now() + TTL };
  return mode;
}

export const isLive = async () => (await siteMode()) === "live";

export async function realOnly<T>(): Promise<Filter<T>> {
  return ((await isLive()) ? { seed: { $ne: true }, sampleRecord: { $ne: true } } : {}) as Filter<T>;
}

export async function realPeople(): Promise<Record<string, unknown>> {
  return (await isLive()) ? { seed: { $ne: true }, email: { $nin: DEMO_EMAILS } } : {};
}

const SAMPLE = { $or: [{ seed: true }, { sampleRecord: true }] };

export async function hideSamples() {
  const { equipment, reviews } = await collections();
  const [items, notes] = await Promise.all([
    equipment.updateMany({ ...SAMPLE, sampleHidden: { $ne: true } }, { $set: { sampleHidden: true } }),
    reviews.updateMany({ ...SAMPLE, sampleHidden: { $ne: true } }, { $set: { sampleHidden: true } }),
  ]);
  return { equipment: items.modifiedCount, reviews: notes.modifiedCount };
}

export async function applySiteMode(mode: SiteMode) {
  const db = await getDb();
  const { equipment, reviews, users } = await collections();
  let changed: { equipment: number; reviews: number };
  if (mode === "live") {
    changed = await hideSamples();
    const demo = await users.find({ email: { $in: DEMO_EMAILS } }, { projection: { _id: 1 } }).toArray();
    const ids = demo.flatMap((user) => [user._id, String(user._id)]);
    if (ids.length) await db.collection("session").deleteMany({ userId: { $in: ids } });
  } else {
    const [items, notes] = await Promise.all([
      equipment.updateMany({ sampleHidden: true }, { $unset: { sampleHidden: "" } }),
      reviews.updateMany({ sampleHidden: true }, { $unset: { sampleHidden: "" } }),
    ]);
    changed = { equipment: items.modifiedCount, reviews: notes.modifiedCount };
  }
  await (await meta()).updateOne({ _id: KEY }, { $set: { mode, at: new Date() } }, { upsert: true });
  cached = { mode, until: Date.now() + TTL };
  return { mode, ...changed };
}
