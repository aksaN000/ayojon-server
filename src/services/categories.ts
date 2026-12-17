import { collections } from "../db.js";
import { CATEGORIES } from "../types.js";

export const CATEGORY_NAME = /^[\p{L}\p{N}][\p{L}\p{N} &,'-]*$/u;

export function cleanCategory(name: string) {
  const text = name.replace(/\s+/g, " ").trim();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export async function canonicalCategory(name: string) {
  const cleaned = cleanCategory(name);
  const key = cleaned.toLowerCase();
  const builtIn = CATEGORIES.find((category) => category.toLowerCase() === key);
  if (builtIn) return builtIn;
  const { equipment } = await collections();
  const used = (await equipment.distinct("category", { status: { $in: ["approved", "pending"] } })) as string[];
  return used.find((category) => category.toLowerCase() === key) ?? cleaned;
}
