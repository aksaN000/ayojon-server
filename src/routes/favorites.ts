import { Router } from "express";
import { z } from "zod";
import { collections, toObjectId } from "../db.js";
import { verifyRenter, verifyToken } from "../middleware/auth.js";
import { HttpError } from "../middleware/errors.js";
import { availabilityStages } from "./equipment.js";

const router = Router();
router.use(verifyToken, verifyRenter);

router.get("/", async (req, res) => {
  const { favorites } = await collections();
  const items = await favorites
    .aggregate([
      { $match: { userId: req.user!.id } },
      { $sort: { createdAt: -1 } },
      {
        $lookup: {
          from: "equipment",
          let: { id: "$equipmentId" },
          pipeline: [{ $match: { $expr: { $eq: ["$_id", "$$id"] } } }, ...availabilityStages()],
          as: "equipment",
        },
      },
      { $unwind: "$equipment" },
    ])
    .toArray();
  res.json(items);
});

router.get("/ids", async (req, res) => {
  const { favorites } = await collections();
  const ids = await favorites.distinct("equipmentId", { userId: req.user!.id });
  res.json(ids.map(String));
});

router.post("/", async (req, res) => {
  const { equipmentId } = z.object({ equipmentId: z.string() }).parse(req.body);
  const _id = toObjectId(equipmentId);
  const { equipment, favorites } = await collections();
  if (!_id || !(await equipment.findOne({ _id, status: "approved" }))) throw new HttpError(404, "Equipment not found");
  await favorites.updateOne(
    { userId: req.user!.id, equipmentId: _id },
    { $setOnInsert: { userId: req.user!.id, equipmentId: _id, createdAt: new Date() } },
    { upsert: true },
  );
  res.status(201).json({ message: "Saved to your favourites" });
});

router.delete("/:equipmentId", async (req, res) => {
  const _id = toObjectId(String(req.params.equipmentId));
  const { favorites } = await collections();
  if (_id) await favorites.deleteOne({ userId: req.user!.id, equipmentId: _id });
  res.json({ message: "Removed from your favourites" });
});

export default router;
