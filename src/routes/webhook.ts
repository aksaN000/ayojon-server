import type { Request, Response } from "express";
import type Stripe from "stripe";
import { confirmPaidSession, releaseExpiredSession } from "../services/payments.js";
import { stripe } from "../services/stripe.js";

export async function stripeWebhook(req: Request, res: Response) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const signature = req.headers["stripe-signature"];
  if (!secret || typeof signature !== "string") {
    res.status(400).json({ message: "Webhook is not configured" });
    return;
  }

  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(req.body as Buffer, signature, secret);
  } catch {
    res.status(400).json({ message: "Invalid webhook signature" });
    return;
  }

  if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
    await confirmPaidSession(event.data.object);
  } else if (event.type === "checkout.session.expired") {
    await releaseExpiredSession(event.data.object.id);
  }
  res.json({ received: true });
}
