import type { NextFunction, Request, Response } from "express";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { clientUrl } from "../config.js";
import { collections, toObjectId } from "../db.js";
import { type AuthUser, ROLES, type Role } from "../types.js";

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

let jwks: ReturnType<typeof createRemoteJWKSet> | null = null;

function getJwks() {
  jwks ??= createRemoteJWKSet(new URL("/api/auth/jwks", clientUrl()));
  return jwks;
}

export async function verifyToken(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    res.status(401).json({ message: "Please log in to continue" });
    return;
  }

  let userId: string;
  try {
    const issuer = clientUrl();
    const { payload } = await jwtVerify(header.slice(7), getJwks(), { issuer, audience: issuer });
    if (typeof payload.sub !== "string") throw new Error("Token has no subject");
    userId = payload.sub;
  } catch {
    res.status(401).json({ message: "Your session has expired, please log in again" });
    return;
  }

  const id = toObjectId(userId);
  const { users } = await collections();
  const user = id ? await users.findOne({ _id: id }) : null;
  if (!user) {
    res.status(401).json({ message: "Your account was not found, please log in again" });
    return;
  }
  if (user.disabled) {
    res.status(403).json({ message: "Your account has been suspended. Contact support for help" });
    return;
  }

  req.user = {
    id: userId,
    name: user.name,
    email: user.email,
    image: user.image ?? null,
    role: ROLES.includes(user.role as Role) ? (user.role as Role) : "customer",
  };
  next();
}

function requireRole(roles: Role[], message: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) {
      res.status(403).json({ message });
      return;
    }
    next();
  };
}

export const verifyRenter = requireRole(["customer"], "Only customers can do this");
export const verifyOwner = requireRole(["owner"], "Only equipment owners can do this");
export const verifyAdmin = requireRole(["admin"], "Only admins can do this");
export const verifyOwnerOrAdmin = requireRole(["owner", "admin"], "Only owners and admins can do this");
