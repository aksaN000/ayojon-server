import { z } from "zod";
import { DISTRICT_NAMES } from "./data/districts.js";
import { addDays, parseDay, todayInDhaka } from "./services/dates.js";
import {
  CANCELLATION_POLICIES,
  CONDITIONS,
  EQUIPMENT_STATUSES,
  MAX_HOURS,
  RENTAL_TYPES,
  ROLES,
  SERVICE_KINDS,
} from "./types.js";
import { CATEGORY_NAME } from "./services/categories.js";

const money = (label: string, max: number) =>
  z.coerce
    .number({ message: `Please enter the ${label}` })
    .int(`${label[0].toUpperCase()}${label.slice(1)} must be a whole number of taka`)
    .min(0, `${label[0].toUpperCase()}${label.slice(1)} cannot be negative`)
    .max(max, `${label[0].toUpperCase()}${label.slice(1)} is too high`);

const equipmentFields = {
  name: z.string().trim().min(3, "Name must be at least 3 characters").max(100, "Name is too long"),
  description: z
    .string()
    .trim()
    .min(30, "Description must be at least 30 characters")
    .max(2000, "Description is too long"),
  category: z
    .string({ message: "Please choose a category" })
    .trim()
    .min(3, "Category must be at least 3 characters")
    .max(40, "Category name is too long")
    .regex(CATEGORY_NAME, "Use letters, numbers, spaces and & , ' - in the category name"),
  brand: z.string().trim().min(1, "Please enter the brand").max(60, "Brand is too long"),
  model: z.string().trim().min(1, "Please enter the model").max(60, "Model is too long"),
  condition: z.enum(CONDITIONS, { message: "Please choose the condition" }),
  image: z.url({ protocol: /^https?$/, message: "Please upload an image or use an http(s) image link" }),
  location: z.object({
    area: z.string().trim().min(2, "Please enter the area").max(80, "Area is too long"),
    district: z.enum(DISTRICT_NAMES as [string, ...string[]], { message: "Please choose a district" }),
  }),
  rentalPrice: money("rental price", 10_000_000).refine((price) => price >= 1, "Rental price must be at least 1 taka"),
  rentalType: z.enum(RENTAL_TYPES, { message: "Please choose hourly, daily, weekly or monthly" }),
  totalQuantity: z.coerce
    .number({ message: "Please enter the quantity" })
    .int("Quantity must be a whole number")
    .min(1, "Quantity must be at least 1")
    .max(10_000, "Quantity is too high"),
  bufferDays: z.coerce.number().int().min(0).max(14, "Buffer can be at most 14 days"),
  deposit: money("deposit", 1_000_000),
  deliveryFee: money("delivery fee", 100_000),
  serviceOption: z.object({
    kind: z.enum(SERVICE_KINDS),
    fee: money("service fee", 1_000_000),
    feeType: z.enum(["per_booking", "per_day"]),
  }),
  terms: z.string().trim().min(20, "Rental terms must be at least 20 characters").max(2000, "Terms are too long"),
  cancellationPolicy: z.enum(CANCELLATION_POLICIES, { message: "Please choose a cancellation policy" }),
};

export const equipmentSchema = z.object(equipmentFields);
export const equipmentUpdateSchema = z.object(equipmentFields).partial();

export const listQuerySchema = z.object({
  search: z.string().trim().max(100).optional().catch(undefined),
  category: z.string().trim().min(1).max(60).optional().catch(undefined),
  district: z.enum(DISTRICT_NAMES as [string, ...string[]]).optional().catch(undefined),
  rentalType: z.enum(RENTAL_TYPES).optional().catch(undefined),
  minPrice: z.coerce.number().min(0).optional().catch(undefined),
  maxPrice: z.coerce.number().min(0).optional().catch(undefined),
  availability: z.enum(["available"]).optional().catch(undefined),
  sort: z.enum(["newest", "price_asc", "price_desc"]).catch("newest"),
  page: z.coerce.number().int().min(1).catch(1),
  limit: z.coerce.number().int().min(1).max(48).catch(9),
});

export const adminListQuerySchema = listQuerySchema.extend({
  status: z.enum(EQUIPMENT_STATUSES).optional().catch(undefined),
  limit: z.coerce.number().int().min(1).max(100).catch(20),
});

export const statusSchema = z
  .object({
    status: z.enum(EQUIPMENT_STATUSES),
    reason: z.string().trim().max(300).optional(),
  })
  .refine((data) => data.status !== "rejected" || (data.reason?.length ?? 0) >= 5, {
    message: "Please give a reason for rejecting (at least 5 characters)",
    path: ["reason"],
  });

const day = z.string().transform((value, ctx) => {
  const date = parseDay(value);
  if (!date) {
    ctx.addIssue({ code: "custom", message: "Please choose a valid date" });
    return z.NEVER;
  }
  return date;
});

const hoursField = z.coerce
  .number()
  .int()
  .min(1, "Book at least 1 hour")
  .max(MAX_HOURS, `Hourly rentals can be at most ${MAX_HOURS} hours`)
  .optional();

export const quoteQuerySchema = z
  .object({
    startDate: day,
    endDate: day,
    quantity: z.coerce.number().int().min(1, "Quantity must be at least 1").max(10_000),
    hours: hoursField,
    delivery: z.enum(["true", "false"]).transform((v) => v === "true").catch(false),
    withService: z.enum(["true", "false"]).transform((v) => v === "true").catch(false),
  })
  .superRefine((data, ctx) => {
    if (data.startDate < todayInDhaka()) {
      ctx.addIssue({ code: "custom", message: "The rental cannot start in the past", path: ["startDate"] });
    }
    if (data.startDate > addDays(todayInDhaka(), 365)) {
      ctx.addIssue({ code: "custom", message: "Bookings open up to one year ahead", path: ["startDate"] });
    }
    if (data.endDate < data.startDate) {
      ctx.addIssue({ code: "custom", message: "The end date must be on or after the start date", path: ["endDate"] });
    }
    if (data.endDate > addDays(data.startDate, 89)) {
      ctx.addIssue({ code: "custom", message: "Rentals can be at most 90 days", path: ["endDate"] });
    }
  });

export const bookingSchema = z
  .object({
    equipmentId: z.string().regex(/^[a-f\d]{24}$/i, "Invalid equipment"),
    startDate: day,
    endDate: day,
    quantity: z.coerce.number().int().min(1, "Quantity must be at least 1").max(10_000),
    hours: hoursField,
    contactNumber: z
      .string()
      .trim()
      .regex(/^(?:\+?88)?01[3-9]\d{8}$/, "Please enter a valid Bangladeshi mobile number, like 01712345678"),
    deliveryAddress: z.string().trim().min(5, "Please enter the delivery address").max(200, "Address is too long"),
    delivery: z.boolean().default(false),
    withService: z.boolean().default(false),
    notes: z.string().trim().max(500, "Notes are too long").default(""),
  })
  .superRefine((data, ctx) => {
    if (data.startDate < todayInDhaka()) {
      ctx.addIssue({ code: "custom", message: "The rental cannot start in the past", path: ["startDate"] });
    }
    if (data.startDate > addDays(todayInDhaka(), 365)) {
      ctx.addIssue({ code: "custom", message: "Bookings open up to one year ahead", path: ["startDate"] });
    }
    if (data.endDate < data.startDate) {
      ctx.addIssue({ code: "custom", message: "The end date must be on or after the start date", path: ["endDate"] });
    }
    if (data.endDate > addDays(data.startDate, 89)) {
      ctx.addIssue({ code: "custom", message: "Rentals can be at most 90 days", path: ["endDate"] });
    }
  });

export const roleSchema = z.object({ role: z.enum(ROLES, { message: "Please choose a valid role" }) });

export const profileSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(60, "Name is too long").optional(),
  image: z.url({ protocol: /^https?$/, message: "Please use an http(s) image link" }).optional(),
  phone: z
    .string()
    .trim()
    .regex(/^(?:\+?88)?01[3-9]\d{8}$/, "Please enter a valid Bangladeshi mobile number")
    .or(z.literal(""))
    .optional(),
  address: z.string().trim().max(200, "Address is too long").optional(),
});

export function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function sortBy(query: Record<string, unknown>, allowed: Record<string, string>) {
  const field = typeof query.sort === "string" ? allowed[query.sort] : undefined;
  if (!field) return null;
  return { [field]: query.dir === "asc" ? 1 : -1, _id: -1 } as Record<string, 1 | -1>;
}
