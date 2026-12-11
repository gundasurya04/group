import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { pool, withTransaction } from "../db/pool.js";
import { requireAuth, signJwt } from "../middleware/auth.js";
import { loadUserProfile } from "../services/dtoMapper.js";
import { ConflictError, NotFoundError, UnauthorizedError } from "../utils/errors.js";

export const authRouter = Router();

const registerSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(160),
  password: z.string().min(6).max(100),
  phone: z.string().trim().min(7).max(30),
  communityId: z.number().int().positive().optional(),
  communityType: z.enum(["GATED", "NON_GATED"]).optional(),
  communityNameInput: z.string().trim().max(140).optional(),
  villageTown: z.string().trim().max(120).optional(),
  colonyArea: z.string().trim().max(140).optional(),
  addressLabel: z.string().trim().max(60).optional(),
  streetLine1: z.string().trim().max(200).optional(),
  apartmentOrHouse: z.string().trim().max(80).optional(),
  flatNumber: z.string().trim().max(60).optional(),
  locality: z.string().trim().max(140).optional(),
  postalCode: z.string().trim().max(20).optional(),
});

authRouter.post("/auth/register", async (req, res, next) => {
  try {
    const body = registerSchema.parse(req.body);
    const email = body.email.toLowerCase();

    const { rows: dup } = await pool.query(`SELECT id FROM users WHERE email = $1`, [email]);
    if (dup.length > 0) throw new ConflictError("An account with this email already exists.");

    const hash = await bcrypt.hash(body.password, 10);

    const userId = await withTransaction(async (client) => {
      let communityId = body.communityId ?? null;
      if (!communityId) {
        const { rows: defComm } = await client.query(
          `SELECT id FROM communities WHERE active = TRUE ORDER BY id ASC LIMIT 1`
        );
        communityId = defComm[0] ? Number(defComm[0].id) : 1;
      }

      const { rows: inserted } = await client.query(
        `INSERT INTO users
          (full_name, email, password_hash, phone, role, primary_community_id, village_town, colony_area, delivery_preference, notifications_enabled, enabled, created_at, updated_at)
         VALUES ($1,$2,$3,$4,'CUSTOMER',$5,$6,$7,'COMMON_PICKUP',TRUE,TRUE,NOW(),NOW())
         RETURNING id`,
        [
          body.fullName,
          email,
          hash,
          body.phone,
          communityId,
          body.villageTown ?? "Bengaluru",
          body.colonyArea ?? body.locality ?? body.communityNameInput ?? null,
        ]
      );
      const uid = Number(inserted[0].id);

      await client.query(
        `INSERT INTO carts (user_id, store_id, updated_at) VALUES ($1, NULL, NOW())`,
        [uid]
      );

      if (body.streetLine1 || body.apartmentOrHouse || body.locality) {
        await client.query(
          `INSERT INTO addresses
            (user_id, community_id, community_type, label, community_name_input, street_line1, apartment_or_house, flat_number, locality, postal_code, is_default, created_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,TRUE,NOW())`,
          [
            uid,
            communityId,
            body.communityType ?? "GATED",
            body.addressLabel ?? "Home",
            body.communityNameInput ?? null,
            body.streetLine1 ?? "Neighbourhood Street",
            body.apartmentOrHouse ?? "Residence",
            body.flatNumber ?? null,
            body.locality ?? null,
            body.postalCode ?? "560038",
          ]
        );
      }

      return uid;
    });

    const user = await loadUserProfile(pool, userId);
    if (!user) throw new NotFoundError("Registered user not found.");
    const accessToken = signJwt({ id: user.id, email: user.email, role: user.role });

    res.status(201).json({ accessToken, tokenType: "Bearer", user });
  } catch (err) {
    next(err);
  }
});

authRouter.post("/auth/login", async (req, res, next) => {
  try {
    const schema = z.object({
      email: z.string().trim().email(),
      password: z.string().min(1),
    });
    const body = schema.parse(req.body);
    const { rows } = await pool.query(
      `SELECT id, password_hash, enabled FROM users WHERE LOWER(email) = LOWER($1)`,
      [body.email]
    );
    const u = rows[0];
    if (!u) throw new UnauthorizedError("Invalid email or password.");
    if (!u.enabled) throw new UnauthorizedError("This account is disabled.");

    const ok = await bcrypt.compare(body.password, u.password_hash);
    if (!ok) throw new UnauthorizedError("Invalid email or password.");

    const user = await loadUserProfile(pool, Number(u.id));
    if (!user) throw new UnauthorizedError("User record unavailable.");
    const accessToken = signJwt({ id: user.id, email: user.email, role: user.role });

    res.json({ accessToken, tokenType: "Bearer", user });
  } catch (err) {
    next(err);
  }
});

authRouter.get("/users/me", requireAuth, async (req, res, next) => {
  try {
    const user = await loadUserProfile(pool, req.user!.id);
    if (!user) throw new NotFoundError("User not found.");
    res.json(user);
  } catch (err) {
    next(err);
  }
});

authRouter.put("/users/me", requireAuth, async (req, res, next) => {
  try {
    const schema = z.object({
      fullName: z.string().trim().min(2).max(120),
      phone: z.string().trim().min(7).max(30),
      primaryCommunityId: z.number().int().positive().nullable().optional(),
      villageTown: z.string().trim().max(120).nullable().optional(),
      colonyArea: z.string().trim().max(140).nullable().optional(),
      deliveryPreference: z.enum(["COMMON_PICKUP", "DOORSTEP"]).optional(),
      notificationsEnabled: z.boolean().optional(),
    });
    const body = schema.parse(req.body);

    await pool.query(
      `UPDATE users
       SET full_name = $1,
           phone = $2,
           primary_community_id = COALESCE($3, primary_community_id),
           village_town = COALESCE($4, village_town),
           colony_area = COALESCE($5, colony_area),
           delivery_preference = COALESCE($6, delivery_preference),
           notifications_enabled = COALESCE($7, notifications_enabled),
           updated_at = NOW()
       WHERE id = $8`,
      [
        body.fullName,
        body.phone,
        body.primaryCommunityId ?? null,
        body.villageTown ?? null,
        body.colonyArea ?? null,
        body.deliveryPreference ?? null,
        body.notificationsEnabled ?? null,
        req.user!.id,
      ]
    );

    const user = await loadUserProfile(pool, req.user!.id);
    res.json(user);
  } catch (err) {
    next(err);
  }
});
