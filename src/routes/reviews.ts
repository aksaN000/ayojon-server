import { Router } from "express";
import { z } from "zod";
import { collections, toObjectId } from "../db.js";
import { verifyRenter, verifyToken } from "../middleware/auth.js";
import { HttpError } from "../middleware/errors.js";
import { isDemoEmail } from "../services/site.js";

const router = Router();

router.get("/latest", async (_req, res) => {
  const { reviews } = await collections();
  const items = await reviews
    .aggregate([
      { $match: { rating: { $gte: 4 }, sampleHidden: { $ne: true } } },
      { $sort: { createdAt: -1 } },
      { $limit: 8 },
      { $lookup: { from: "equipment", localField: "equipmentId", foreignField: "_id", as: "equipment" } },
      { $addFields: { equipmentName: { $first: "$equipment.name" } } },
      { $project: { equipment: 0, "customer.email": 0 } },
    ])
    .toArray();
  res.json(items);
});

router.get("/equipment/:id", async (req, res) => {
  const _id = toObjectId(String(req.params.id));
  if (!_id) throw new HttpError(404, "Equipment not found");
  const { reviews } = await collections();
  const items = await reviews.find({ equipmentId: _id, sampleHidden: { $ne: true } }, { projection: { "customer.email": 0 } }).sort({ createdAt: -1 }).limit(100).toArray();
  res.json(items);
});

router.post("/", verifyToken, verifyRenter, async (req, res) => {
  const { bookingId, rating, comment } = z
    .object({
      bookingId: z.string(),
      rating: z.coerce.number().int().min(1, "Please choose a rating").max(5),
      comment: z.string().trim().min(10, "Please write at least 10 characters").max(600, "Review is too long"),
    })
    .parse(req.body);

  const _id = toObjectId(bookingId);
  const { bookings, reviews, equipment } = await collections();
  const booking = _id ? await bookings.findOne({ _id, "customer.id": req.user!.id }) : null;
  if (!booking) throw new HttpError(404, "Rental not found");
  if (booking.status !== "completed") throw new HttpError(409, "You can review a rental once it is completed");
  if (booking.reviewed) throw new HttpError(409, "You have already reviewed this rental");

  await reviews
    .insertOne({
      bookingId: booking._id,
      equipmentId: booking.equipment.id,
      ownerId: booking.owner.id,
      customer: { id: req.user!.id, name: req.user!.name, email: req.user!.email, image: req.user!.image ?? null },
      rating,
      comment,
      ...(isDemoEmail(req.user!.email) ? { sampleRecord: true } : {}),
      createdAt: new Date(),
    })
    .catch((error: { code?: number }) => {
      if (error.code === 11000) throw new HttpError(409, "You have already reviewed this rental");
      throw error;
    });
  await bookings.updateOne({ _id: booking._id }, { $set: { reviewed: true } });

  const [stats] = await reviews
    .aggregate<{ avg: number; count: number }>([
      { $match: { equipmentId: booking.equipment.id } },
      { $group: { _id: null, avg: { $avg: "$rating" }, count: { $sum: 1 } } },
    ])
    .toArray();
  await equipment.updateOne(
    { _id: booking.equipment.id },
    { $set: { ratingAvg: Math.round((stats?.avg ?? 0) * 10) / 10, ratingCount: stats?.count ?? 0 } },
  );
  res.status(201).json({ message: "Thanks for your review" });
});

export default router;
