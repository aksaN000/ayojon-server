import Stripe from "stripe";
import { HttpError } from "../middleware/errors.js";

let client: Stripe | null = null;

export function stripe() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new HttpError(503, "Payments are not set up yet. Please try again later");
  client ??= new Stripe(key);
  return client;
}

export const toPoisha = (taka: number) => Math.round(taka * 100);
