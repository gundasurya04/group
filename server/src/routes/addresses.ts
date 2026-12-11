import { Router } from "express";
import { z } from "zod";
import { pool, withTransaction } from "../db/pool.js";
import { requireAuth } from "../middleware/auth.js";
import { mapAddress } from "../services/dtoMapper.js";
import { NotFoundError } from "../utils/errors.js";

export const addressesRouter = Router();

addressesRouter.use("/addresses", requireAuth);

addressesRouter.get("/addresses", async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT a.*, c.name AS community_name, c.zone_name
       FROM addresses a
       JOIN communities c ON a.community_id = c.id
       WHERE a.user_id = $1
       ORDER BY a.is_default DESC, a.id DESC`,
      [req.user!.id]
    );
    res.json(rows.map(mapAddress));
  } catch (err) {
    next(err);
  }
});

addressesRouter.post("/addresses", async (req, res, next) => {
  try {
    const schema = z.object({
      communityId: z.number().int().positive(),
      communityType: z.enum(["GATED", "NON_GATED"]).optional(),
      label: z.string().trim().min(1).max(60),
      communityNameInput: z.string().trim().max(140).optional(),
      streetLine1: z.string().trim().min(2).max(200),
      streetLine2: z.string().trim().max(200).optional(),
      apartmentOrHouse: z.string().trim().min(1).max(80),
      flatNumber: z.string().trim().max(60).optional(),
      locality: z.string().trim().max(140).optional(),
      landmark: z.string().trim().max(160).optional(),
      postalCode: z.string().trim().min(3).max(20),
      isDefault: z.boolean().optional(),
    });
    const body = schema.parse(req.body);

    const createdId = await withTransaction(async (client) => {
      if (body.isDefault) {
        await client.query(`UPDATE addresses SET is_default = FALSE WHERE user_id = $1`, [
          req.user!.id,
        ]);
      }
      const { rows } = await client.query(
        `INSERT INTO addresses
          (user_id, community_id, community_type, label, community_name_input, street_line1, street_line2,
           apartment_or_house, flat_number, locality, landmark, postal_code, is_default, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,NOW())
         RETURNING id`,
        [
          req.user!.id,
          body.communityId,
          body.communityType ?? "GATED",
          body.label,
          body.communityNameInput ?? null,
          body.streetLine1,
          body.streetLine2 ?? null,
          body.apartmentOrHouse,
          body.flatNumber ?? null,
          body.locality ?? null,
          body.landmark ?? null,
          body.postalCode,
          Boolean(body.isDefault),
        ]
      );
      return Number(rows[0].id);
    });

    const { rows } = await pool.query(
      `SELECT a.*, c.name AS community_name, c.zone_name
       FROM addresses a JOIN communities c ON a.community_id = c.id WHERE a.id = $1`,
      [createdId]
    );
    res.status(201).json(mapAddress(rows[0]));
  } catch (err) {
    next(err);
  }
});

addressesRouter.patch("/addresses/:id/default", async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    await withTransaction(async (client) => {
      const { rows } = await client.query(
        `SELECT id FROM addresses WHERE id = $1 AND user_id = $2`,
        [id, req.user!.id]
      );
      if (rows.length === 0) throw new NotFoundError("Address not found.");
      await client.query(`UPDATE addresses SET is_default = FALSE WHERE user_id = $1`, [
        req.user!.id,
      ]);
      await client.query(`UPDATE addresses SET is_default = TRUE WHERE id = $1`, [id]);
    });
    const { rows } = await pool.query(
      `SELECT a.*, c.name AS community_name, c.zone_name
       FROM addresses a JOIN communities c ON a.community_id = c.id WHERE a.id = $1`,
      [id]
    );
    res.json(mapAddress(rows[0]));
  } catch (err) {
    next(err);
  }
});

addressesRouter.delete("/addresses/:id", async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const { rowCount } = await pool.query(
      `DELETE FROM addresses WHERE id = $1 AND user_id = $2`,
      [id, req.user!.id]
    );
    if (!rowCount) throw new NotFoundError("Address not found.");
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});
