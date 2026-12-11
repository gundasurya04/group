import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { ENV } from "../config/env.js";
import { pool } from "../db/pool.js";
import { ForbiddenError, UnauthorizedError } from "../utils/errors.js";

export interface AuthUser {
  id: number;
  email: string;
  fullName: string;
  phone: string;
  role: "CUSTOMER" | "SHOP_OWNER" | "ADMIN";
  primaryCommunityId: number | null;
  deliveryPreference: "COMMON_PICKUP" | "DOORSTEP";
  notificationsEnabled: boolean;
  enabled: boolean;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export function signJwt(user: { id: number; email: string; role: string }): string {
  return jwt.sign(
    { sub: String(user.id), email: user.email, role: user.role },
    ENV.JWT_SECRET,
    { expiresIn: ENV.JWT_EXPIRES_IN as jwt.SignOptions["expiresIn"] }
  );
}

export async function resolveUserFromToken(token?: string | null): Promise<AuthUser | null> {
  if (!token) return null;
  try {
    const decoded = jwt.verify(token, ENV.JWT_SECRET) as { sub?: string };
    const userId = Number(decoded.sub);
    if (!Number.isFinite(userId)) return null;
    const { rows } = await pool.query(
      `SELECT id, email, full_name, phone, role, primary_community_id,
              delivery_preference, notifications_enabled, enabled
       FROM users WHERE id = $1`,
      [userId]
    );
    const u = rows[0];
    if (!u || !u.enabled) return null;
    return {
      id: Number(u.id),
      email: u.email,
      fullName: u.full_name,
      phone: u.phone,
      role: u.role,
      primaryCommunityId: u.primary_community_id ? Number(u.primary_community_id) : null,
      deliveryPreference: u.delivery_preference,
      notificationsEnabled: Boolean(u.notifications_enabled),
      enabled: Boolean(u.enabled),
    };
  } catch {
    return null;
  }
}

export async function optionalAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  const header = req.headers.authorization;
  if (header?.startsWith("Bearer ")) {
    const token = header.slice(7).trim();
    const user = await resolveUserFromToken(token);
    if (user) req.user = user;
  }
  next();
}

export async function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    next(new UnauthorizedError("Missing or invalid Bearer token."));
    return;
  }
  const user = await resolveUserFromToken(header.slice(7).trim());
  if (!user) {
    next(new UnauthorizedError("Invalid or expired session token."));
    return;
  }
  req.user = user;
  next();
}

export function requireRole(...roles: Array<"CUSTOMER" | "SHOP_OWNER" | "ADMIN">) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new UnauthorizedError());
      return;
    }
    if (!roles.includes(req.user.role)) {
      next(new ForbiddenError(`Requires role: ${roles.join(" or ")}.`));
      return;
    }
    next();
  };
}
