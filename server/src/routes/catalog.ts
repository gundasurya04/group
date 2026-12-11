import { Router } from "express";
import { pool } from "../db/pool.js";
import { mapCommunity, mapPickupPoint, mapProduct, mapStore } from "../services/dtoMapper.js";

export const catalogRouter = Router();

catalogRouter.get("/health", async (_req, res, next) => {
  try {
    await pool.query("SELECT 1");
    res.json({ status: "UP", service: "groupcart-node-postgres", timestamp: new Date().toISOString() });
  } catch (err) {
    next(err);
  }
});

catalogRouter.get("/communities", async (_req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT * FROM communities WHERE active = TRUE ORDER BY id ASC`
    );
    res.json(rows.map(mapCommunity));
  } catch (err) {
    next(err);
  }
});

catalogRouter.get("/pickup-points", async (req, res, next) => {
  try {
    const communityId = req.query.communityId ? Number(req.query.communityId) : null;
    const { rows } = await pool.query(
      `SELECT pp.*, c.name AS community_name, c.community_type, c.zone_name
       FROM pickup_points pp
       JOIN communities c ON pp.community_id = c.id
       WHERE pp.active = TRUE AND ($1::bigint IS NULL OR pp.community_id = $1)
       ORDER BY pp.id ASC`,
      [communityId]
    );
    res.json(rows.map(mapPickupPoint));
  } catch (err) {
    next(err);
  }
});

catalogRouter.get("/stores", async (_req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT s.*, c.name AS community_name, c.zone_name
       FROM stores s
       JOIN communities c ON s.community_id = c.id
       WHERE s.active = TRUE
       ORDER BY s.id ASC`
    );
    res.json(rows.map(mapStore));
  } catch (err) {
    next(err);
  }
});

catalogRouter.get("/products/categories", async (_req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT DISTINCT category FROM products WHERE active = TRUE ORDER BY category ASC`
    );
    res.json(rows.map((r) => r.category));
  } catch (err) {
    next(err);
  }
});

catalogRouter.get("/products", async (req, res, next) => {
  try {
    const storeId = req.query.storeId ? Number(req.query.storeId) : null;
    const category = req.query.category ? String(req.query.category).trim() : null;
    const q = req.query.q ? `%${String(req.query.q).trim().toLowerCase()}%` : null;

    const { rows } = await pool.query(
      `SELECT p.*, s.name AS store_name
       FROM products p
       JOIN stores s ON p.store_id = s.id
       WHERE p.active = TRUE
         AND ($1::bigint IS NULL OR p.store_id = $1)
         AND ($2::text IS NULL OR LOWER(p.category) = LOWER($2))
         AND ($3::text IS NULL OR LOWER(p.name) LIKE $3 OR LOWER(p.description) LIKE $3 OR LOWER(p.category) LIKE $3)
       ORDER BY p.id ASC`,
      [storeId, category || null, q || null]
    );
    res.json(rows.map(mapProduct));
  } catch (err) {
    next(err);
  }
});
