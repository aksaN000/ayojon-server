import { Router } from "express";
import { HttpError } from "../middleware/errors.js";
import { updateBookingStatuses } from "../services/jobs.js";

const router = Router();

router.get("/booking-status", async (req, res) => {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.authorization !== `Bearer ${secret}`) throw new HttpError(401, "Not allowed");
  res.json(await updateBookingStatuses());
});

export default router;
