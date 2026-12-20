import { Router } from "express";
import { z } from "zod";
import { verifyAdmin, verifyToken } from "../middleware/auth.js";
import { applySiteMode, siteMode } from "../services/site.js";

const router = Router();

router.get("/", async (_req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const key = process.env.STRIPE_SECRET_KEY ?? "";
  res.json({ mode: await siteMode(true), testPayments: !key.startsWith("sk_live_") });
});

const modeSchema = z.object({ mode: z.enum(["demo", "live"], { message: "Choose demo or live" }) });

router.patch("/", verifyToken, verifyAdmin, async (req, res) => {
  const { mode } = modeSchema.parse(req.body);
  const result = await applySiteMode(mode);
  res.json({
    message:
      mode === "live"
        ? `Ayojon is live. ${result.equipment} sample listings and ${result.reviews} sample reviews are hidden, and demo sign-ins are off.`
        : `Demo is back. ${result.equipment} sample listings and ${result.reviews} sample reviews are showing again.`,
    ...result,
  });
});

export default router;
