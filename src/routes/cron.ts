import { Router, type Request } from "express";
import { clientUrl } from "../config.js";
import { ensureIndexes, getDb } from "../db.js";
import { HttpError } from "../middleware/errors.js";
import { refreshSampleData } from "../seed/sample-data.js";
import { updateBookingStatuses } from "../services/jobs.js";
import { isLive } from "../services/site.js";

const router = Router();

function requireCronSecret(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.authorization !== `Bearer ${secret}`) throw new HttpError(401, "Not allowed");
}

router.get("/booking-status", async (req, res) => {
  requireCronSecret(req);
  res.json(await updateBookingStatuses());
});

router.get("/daily", async (req, res) => {
  requireCronSecret(req);
  await ensureIndexes(await getDb());
  const statuses = await updateBookingStatuses();
  let sampleData: string;
  try {
    sampleData = (await isLive()) ? "Ayojon is live, so sample data was left alone" : await refreshSampleData(clientUrl());
  } catch (error) {
    sampleData = `Sample data was not refreshed: ${(error as Error).message}`;
  }
  res.json({ statuses, sampleData });
});

export default router;
