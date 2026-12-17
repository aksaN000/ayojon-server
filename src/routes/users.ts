import { Router } from "express";
import { z } from "zod";
import { collections, toObjectId } from "../db.js";
import { verifyOwner, verifyToken } from "../middleware/auth.js";
import { HttpError } from "../middleware/errors.js";
import { profileSchema } from "../validation.js";

const router = Router();

const PROFILE = { name: 1, email: 1, image: 1, role: 1, phone: 1, address: 1, ownerVerification: 1, createdAt: 1 } as const;

router.get("/me", verifyToken, async (req, res) => {
  const { users } = await collections();
  const user = await users.findOne({ _id: toObjectId(req.user!.id)! }, { projection: PROFILE });
  res.json({ ...user, role: req.user!.role, ownerVerification: user?.ownerVerification ?? { status: "none", documentUrl: null, note: null } });
});

router.patch("/me", verifyToken, async (req, res) => {
  const data = profileSchema.parse(req.body);
  const { users, equipment } = await collections();
  const _id = toObjectId(req.user!.id)!;
  await users.updateOne({ _id }, { $set: { ...data, updatedAt: new Date() } });

  if (data.name || data.image) {
    const ownerChanges: Record<string, string> = {};
    if (data.name) ownerChanges["owner.name"] = data.name;
    if (data.image) ownerChanges["owner.image"] = data.image;
    await equipment.updateMany({ "owner.id": req.user!.id }, { $set: ownerChanges });
  }
  res.json({ ...(await users.findOne({ _id }, { projection: PROFILE })), message: "Profile updated" });
});

router.post("/me/verification", verifyToken, verifyOwner, async (req, res) => {
  const { documentUrl } = z.object({ documentUrl: z.url({ protocol: /^https?$/, message: "Please upload your NID or trade licence" }) }).parse(req.body);
  const { users } = await collections();
  const _id = toObjectId(req.user!.id)!;
  const user = await users.findOne({ _id });
  if (user?.ownerVerification?.status === "verified") throw new HttpError(400, "Your account is already verified");
  await users.updateOne(
    { _id },
    { $set: { ownerVerification: { status: "pending", documentUrl, note: null }, updatedAt: new Date() } },
  );
  res.json({ message: "Document submitted. An admin will review it soon" });
});

export default router;
