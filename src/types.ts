import type { ObjectId } from "mongodb";

export const ROLES = ["customer", "owner", "admin"] as const;
export type Role = (typeof ROLES)[number];

export const CATEGORIES = [
  "Event Equipment",
  "Decoration & Party",
  "Catering & Kitchen",
  "Sound & Lighting",
  "Power & Generators",
  "Photography Equipment",
  "Electronics",
  "Construction Equipment",
  "Vehicles & Transportation",
  "Agriculture Equipment",
  "Medical & Care",
  "Camping & Outdoor",
  "Sports & Fitness",
  "Venues & Spaces",
  "Tools & DIY",
] as const;
export type Category = string;

export const RENTAL_TYPES = ["hourly", "daily", "weekly", "monthly"] as const;
export const MAX_HOURS = 12;
export type RentalType = (typeof RENTAL_TYPES)[number];

export const CONDITIONS = ["New", "Like new", "Good", "Fair"] as const;
export const EQUIPMENT_STATUSES = ["pending", "approved", "rejected"] as const;
export type EquipmentStatus = (typeof EQUIPMENT_STATUSES)[number];

export const SERVICE_KINDS = ["none", "setup", "operator"] as const;
export const CANCELLATION_POLICIES = ["flexible", "moderate", "strict"] as const;

export const BOOKING_STATUSES = [
  "pending_payment",
  "confirmed",
  "handed_over",
  "completed",
  "cancelled",
  "expired",
] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const PAYMENT_STATUSES = ["unpaid", "paid", "refunded", "partially_refunded"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export type UserInfo = {
  id: string;
  name: string;
  email: string;
  image?: string | null;
};

export type AuthUser = UserInfo & { role: Role };

export type OwnerInfo = UserInfo & { verified: boolean; phone?: string | null; suspended?: boolean };

export type ServiceOption = {
  kind: (typeof SERVICE_KINDS)[number];
  fee: number;
  feeType: "per_booking" | "per_day";
};

export type EquipmentDoc = {
  _id?: ObjectId;
  name: string;
  description: string;
  category: Category;
  brand: string;
  model: string;
  condition: (typeof CONDITIONS)[number];
  image: string;
  location: { area: string; district: string };
  rentalPrice: number;
  rentalType: RentalType;
  totalQuantity: number;
  bufferDays: number;
  deposit: number;
  deliveryFee: number;
  serviceOption: ServiceOption;
  terms: string;
  cancellationPolicy: (typeof CANCELLATION_POLICIES)[number];
  status: EquipmentStatus;
  rejectionReason: string | null;
  owner: OwnerInfo;
  ratingAvg: number;
  ratingCount: number;
  bookingCount: number;
  lockVersion?: number;
  createdAt: Date;
  updatedAt: Date;
  seed?: boolean;
  sampleRecord?: boolean;
  sampleHidden?: boolean;
};

export type PriceBreakdown = {
  days: number;
  units: number;
  unitPrice: number;
  rental: number;
  service: number;
  delivery: number;
  deposit: number;
  total: number;
};

export type ConditionCheck = { photos: string[]; note: string; at: Date };

export const CLAIM_STATUSES = ["pending", "accepted", "disputed", "upheld", "refunded", "split"] as const;

export type ClaimDoc = {
  amount: number;
  reason: string;
  status: (typeof CLAIM_STATUSES)[number];
  respondBy: Date;
  reply: string | null;
  replyPhotos: string[];
  decision: { keep: number; note: string; by?: string; at: Date } | null;
  settledAt: Date | null;
};

export type BookingDoc = {
  _id?: ObjectId;
  equipment: { id: ObjectId; name: string; image: string; category: Category; rentalType: RentalType };
  customer: UserInfo;
  owner: UserInfo;
  startDate: Date;
  endDate: Date;
  blockedUntil: Date;
  quantity: number;
  contactNumber: string;
  deliveryAddress: string;
  delivery: boolean;
  withService: boolean;
  notes: string;
  cancellationPolicy?: EquipmentDoc["cancellationPolicy"];
  price: PriceBreakdown;
  status: BookingStatus;
  paymentStatus: PaymentStatus;
  holdExpiresAt: Date | null;
  stripeSessionId: string | null;
  handover: ConditionCheck | null;
  returned: (ConditionCheck & { damageClaim: number; claimReason: string }) | null;
  claim?: ClaimDoc | null;
  overdue?: boolean;
  pickupCode: string;
  returnCode: string;
  codeAttempts?: number;
  codeLockedUntil?: Date | null;
  sampleRenter?: boolean;
  reviewed: boolean;
  createdAt: Date;
  updatedAt: Date;
  seed?: boolean;
  sampleRecord?: boolean;
  sampleHidden?: boolean;
};

export type PaymentDoc = {
  _id?: ObjectId;
  bookingId: ObjectId;
  customerId: string;
  ownerId: string;
  equipmentName: string;
  stripeSessionId: string;
  paymentIntentId: string | null;
  amount: number;
  currency: string;
  status: PaymentStatus;
  refunded: number;
  createdAt: Date;
  updatedAt: Date;
  seed?: boolean;
  sampleRecord?: boolean;
  sampleHidden?: boolean;
};

export type FavoriteDoc = {
  _id?: ObjectId;
  userId: string;
  equipmentId: ObjectId;
  createdAt: Date;
};

export type ReviewDoc = {
  _id?: ObjectId;
  bookingId: ObjectId;
  equipmentId: ObjectId;
  ownerId: string;
  customer: UserInfo;
  rating: number;
  comment: string;
  createdAt: Date;
  seed?: boolean;
  sampleRecord?: boolean;
  sampleHidden?: boolean;
};
