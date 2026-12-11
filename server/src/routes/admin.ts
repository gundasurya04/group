import { Router } from "express";
import { z } from "zod";
import { pool, withTransaction } from "../db/pool.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { hydrateOrder } from "../services/checkoutService.js";
import {
  loadUserProfile,
  mapCommunity,
  mapPickupPoint,
  mapProduct,
  mapStore,
} from "../services/dtoMapper.js";
import { recalculateGroupTotalsAndShares } from "../services/groupPricing.js";
import { emitGroupUpdateSocket, hydrateGroupOrder } from "../services/groupService.js";
import { createNotification } from "../services/notificationService.js";
import { ConflictError, NotFoundError } from "../utils/errors.js";
import { num, round2 } from "../utils/formatters.js";

export const adminRouter = Router();

adminRouter.use("/admin", requireAuth, requireRole("ADMIN"));

adminRouter.get("/admin/overview", async (_req, res, next) => {
  try {
    const [u, c, s, p, ag, o, po, co, gmv, savings, grpStats] = await Promise.all([
      pool.query(`SELECT COUNT(*)::int AS cnt FROM users`),
      pool.query(`SELECT COUNT(*)::int AS cnt FROM communities`),
      pool.query(`SELECT COUNT(*)::int AS cnt FROM stores WHERE active = TRUE`),
      pool.query(`SELECT COUNT(*)::int AS cnt FROM products WHERE active = TRUE`),
      pool.query(`SELECT COUNT(*)::int AS cnt FROM group_orders WHERE status IN ('OPEN','PENDING_CONFIRMATION','CONFIRMED','SUBMITTED')`),
      pool.query(`SELECT COUNT(*)::int AS cnt FROM orders`),
      pool.query(`SELECT COUNT(*)::int AS cnt FROM orders WHERE status IN ('PENDING_PAYMENT','CONFIRMED','SUBMITTED_TO_STORE','ACCEPTED','PACKING','DISPATCHED','READY_FOR_PICKUP','OUT_FOR_DELIVERY')`),
      pool.query(`SELECT COUNT(*)::int AS cnt FROM orders WHERE status = 'COMPLETED'`),
      pool.query(`SELECT COALESCE(SUM(total_amount), 0) AS total FROM orders WHERE status <> 'CANCELLED'`),
      pool.query(`SELECT COALESCE(SUM(GREATEST(0, g.base_delivery_fee - o.delivery_fee_share)), 0) AS saved FROM orders o JOIN group_orders g ON o.group_order_id = g.id WHERE o.status <> 'CANCELLED'`),
      pool.query(`SELECT COALESCE(SUM(current_subtotal), 0) AS grp_val, COALESCE(AVG(member_count), 0) AS avg_size FROM group_orders WHERE status <> 'CANCELLED'`),
    ]);

    const totalUsers = u.rows[0].cnt;
    const grpMemberUsers = await pool.query(
      `SELECT COUNT(DISTINCT user_id)::int AS cnt FROM group_members WHERE status IN ('JOINED','CHECKED_OUT')`
    );
    const partRate =
      totalUsers > 0 ? round2((grpMemberUsers.rows[0].cnt * 100) / totalUsers) : 0;

    res.json({
      totalUsers,
      totalCommunities: c.rows[0].cnt,
      totalStores: s.rows[0].cnt,
      totalProducts: p.rows[0].cnt,
      activeGroups: ag.rows[0].cnt,
      totalOrders: o.rows[0].cnt,
      pendingOrders: po.rows[0].cnt,
      completedOrders: co.rows[0].cnt,
      totalGroupOrderValue: round2(num(grpStats.rows[0].grp_val)),
      totalGrossMerchandiseValue: round2(num(gmv.rows[0].total)),
      estimatedNeighbourDeliverySavings: round2(num(savings.rows[0].saved)),
      averageGroupSize: round2(num(grpStats.rows[0].avg_size)),
      groupParticipationRatePercent: partRate,
    });
  } catch (err) {
    next(err);
  }
});

adminRouter.get("/admin/users", async (_req, res, next) => {
  try {
    const { rows } = await pool.query(`SELECT id FROM users ORDER BY id ASC`);
    const list = await Promise.all(rows.map((r) => loadUserProfile(pool, Number(r.id))));
    res.json(list.filter(Boolean));
  } catch (err) {
    next(err);
  }
});

adminRouter.patch("/admin/users/:id/status", async (req, res, next) => {
  try {
    const { enabled } = z.object({ enabled: z.boolean() }).parse(req.body);
    await pool.query(`UPDATE users SET enabled = $1, updated_at = NOW() WHERE id = $2`, [
      enabled,
      Number(req.params.id),
    ]);
    const u = await loadUserProfile(pool, Number(req.params.id));
    if (!u) throw new NotFoundError("User not found.");
    res.json(u);
  } catch (err) {
    next(err);
  }
});

adminRouter.get("/admin/communities", async (_req, res, next) => {
  try {
    const { rows } = await pool.query(`SELECT * FROM communities ORDER BY id ASC`);
    res.json(rows.map(mapCommunity));
  } catch (err) {
    next(err);
  }
});

adminRouter.post("/admin/communities", async (req, res, next) => {
  try {
    const b = req.body;
    const { rows } = await pool.query(
      `INSERT INTO communities (code, name, community_type, city, postal_code, zone_name, center_latitude, center_longitude, active, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,NOW()) RETURNING *`,
      [b.code, b.name, b.communityType ?? "GATED", b.city, b.postalCode, b.zoneName, b.centerLatitude ?? 12.97, b.centerLongitude ?? 77.64, b.active ?? true]
    );
    res.status(201).json(mapCommunity(rows[0]));
  } catch (err) {
    next(err);
  }
});

adminRouter.get("/admin/stores", async (_req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT s.*, c.name AS community_name, c.zone_name FROM stores s JOIN communities c ON s.community_id = c.id ORDER BY s.id ASC`
    );
    res.json(rows.map(mapStore));
  } catch (err) {
    next(err);
  }
});

adminRouter.post("/admin/stores", async (req, res, next) => {
  try {
    const b = req.body;
    const { rows: ins } = await pool.query(
      `INSERT INTO stores (code, name, description, community_id, address_text, minimum_order_value, base_delivery_fee, doorstep_surcharge, tax_rate_percent, default_allocation_method, admin_configured_delivery_share, max_group_members_default, opening_hours, active, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,NOW()) RETURNING id`,
      [b.code, b.name, b.description, b.communityId, b.addressText, b.minimumOrderValue, b.baseDeliveryFee, b.doorstepSurcharge ?? 0, b.taxRatePercent ?? 0, b.defaultAllocationMethod ?? "EQUAL", b.adminConfiguredDeliveryShare ?? null, b.maxGroupMembersDefault ?? 6, b.openingHours ?? "07:00 - 22:00", b.active ?? true]
    );
    const { rows } = await pool.query(
      `SELECT s.*, c.name AS community_name, c.zone_name FROM stores s JOIN communities c ON s.community_id = c.id WHERE s.id = $1`,
      [ins[0].id]
    );
    res.status(201).json(mapStore(rows[0]));
  } catch (err) {
    next(err);
  }
});

adminRouter.put("/admin/stores/:id", async (req, res, next) => {
  try {
    const b = req.body;
    const id = Number(req.params.id);
    await pool.query(
      `UPDATE stores SET code=$1, name=$2, description=$3, community_id=$4, address_text=$5, minimum_order_value=$6, base_delivery_fee=$7, doorstep_surcharge=$8, tax_rate_percent=$9, default_allocation_method=$10, admin_configured_delivery_share=$11, max_group_members_default=$12, opening_hours=$13, active=$14 WHERE id=$15`,
      [b.code, b.name, b.description, b.communityId, b.addressText, b.minimumOrderValue, b.baseDeliveryFee, b.doorstepSurcharge ?? 0, b.taxRatePercent ?? 0, b.defaultAllocationMethod ?? "EQUAL", b.adminConfiguredDeliveryShare ?? null, b.maxGroupMembersDefault ?? 6, b.openingHours ?? "07:00 - 22:00", b.active ?? true, id]
    );
    const { rows } = await pool.query(
      `SELECT s.*, c.name AS community_name, c.zone_name FROM stores s JOIN communities c ON s.community_id = c.id WHERE s.id = $1`,
      [id]
    );
    res.json(mapStore(rows[0]));
  } catch (err) {
    next(err);
  }
});

adminRouter.get("/admin/pickup-points", async (_req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT pp.*, c.name AS community_name, c.community_type, c.zone_name FROM pickup_points pp JOIN communities c ON pp.community_id = c.id ORDER BY pp.id ASC`
    );
    res.json(rows.map(mapPickupPoint));
  } catch (err) {
    next(err);
  }
});

adminRouter.post("/admin/pickup-points", async (req, res, next) => {
  try {
    const b = req.body;
    const { rows: ins } = await pool.query(
      `INSERT INTO pickup_points (community_id, hub_category, name, landmark, address_text, instructions, max_daily_capacity, active, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,NOW()) RETURNING id`,
      [b.communityId, b.hubCategory ?? "CLUBHOUSE", b.name, b.landmark, b.addressText, b.instructions, b.maxDailyCapacity ?? 40, b.active ?? true]
    );
    const { rows } = await pool.query(
      `SELECT pp.*, c.name AS community_name, c.community_type, c.zone_name FROM pickup_points pp JOIN communities c ON pp.community_id = c.id WHERE pp.id = $1`,
      [ins[0].id]
    );
    res.status(201).json(mapPickupPoint(rows[0]));
  } catch (err) {
    next(err);
  }
});

adminRouter.get("/admin/products", async (_req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT p.*, s.name AS store_name FROM products p JOIN stores s ON p.store_id = s.id ORDER BY p.id ASC`
    );
    res.json(rows.map(mapProduct));
  } catch (err) {
    next(err);
  }
});

adminRouter.post("/admin/products", async (req, res, next) => {
  try {
    const b = req.body;
    const { rows: ins } = await pool.query(
      `INSERT INTO products (store_id, sku, name, category, description, unit_label, price, mrp, stock_quantity, image_url, badge, active, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,NOW()) RETURNING id`,
      [b.storeId, b.sku, b.name, b.category, b.description, b.unitLabel, b.price, b.mrp, b.stockQuantity, b.imageUrl ?? null, b.badge ?? null, b.active ?? true]
    );
    const { rows } = await pool.query(
      `SELECT p.*, s.name AS store_name FROM products p JOIN stores s ON p.store_id = s.id WHERE p.id = $1`,
      [ins[0].id]
    );
    res.status(201).json(mapProduct(rows[0]));
  } catch (err) {
    next(err);
  }
});

adminRouter.put("/admin/products/:id", async (req, res, next) => {
  try {
    const b = req.body;
    const id = Number(req.params.id);
    await pool.query(
      `UPDATE products SET store_id=$1, sku=$2, name=$3, category=$4, description=$5, unit_label=$6, price=$7, mrp=$8, stock_quantity=$9, image_url=$10, badge=$11, active=$12 WHERE id=$13`,
      [b.storeId, b.sku, b.name, b.category, b.description, b.unitLabel, b.price, b.mrp, b.stockQuantity, b.imageUrl ?? null, b.badge ?? null, b.active ?? true, id]
    );
    const { rows } = await pool.query(
      `SELECT p.*, s.name AS store_name FROM products p JOIN stores s ON p.store_id = s.id WHERE p.id = $1`,
      [id]
    );
    res.json(mapProduct(rows[0]));
  } catch (err) {
    next(err);
  }
});

adminRouter.delete("/admin/products/:id", async (req, res, next) => {
  try {
    await pool.query(`UPDATE products SET active = FALSE WHERE id = $1`, [Number(req.params.id)]);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

adminRouter.get("/admin/groups", async (_req, res, next) => {
  try {
    const { rows } = await pool.query(`SELECT id FROM group_orders ORDER BY created_at DESC`);
    const list = await Promise.all(rows.map((r) => hydrateGroupOrder(pool, Number(r.id), null, true)));
    res.json(list);
  } catch (err) {
    next(err);
  }
});

adminRouter.patch("/admin/groups/:id/status", async (req, res, next) => {
  try {
    const groupId = Number(req.params.id);
    const { status } = z
      .object({
        status: z.enum(["OPEN", "FULL", "PENDING_CONFIRMATION", "CONFIRMED", "SUBMITTED", "COMPLETED", "CANCELLED"]),
      })
      .parse(req.body);

    await withTransaction(async (client) => {
      await client.query(`UPDATE group_orders SET status = $1, updated_at = NOW() WHERE id = $2`, [
        status,
        groupId,
      ]);
      if (status === "SUBMITTED") {
        await client.query(
          `UPDATE orders SET status = 'SUBMITTED_TO_STORE', updated_at = NOW() WHERE group_order_id = $1 AND status = 'CONFIRMED'`,
          [groupId]
        );
        await client.query(
          `UPDATE deliveries SET status = 'PACKING', updated_at = NOW() WHERE group_order_id = $1 AND status <> 'CANCELLED'`,
          [groupId]
        );
      } else if (status === "COMPLETED") {
        await client.query(
          `UPDATE orders SET status = 'COMPLETED', updated_at = NOW() WHERE group_order_id = $1 AND status <> 'CANCELLED'`,
          [groupId]
        );
        await client.query(
          `UPDATE deliveries SET status = 'COMPLETED', updated_at = NOW() WHERE group_order_id = $1 AND status <> 'CANCELLED'`,
          [groupId]
        );
      }
    });

    await emitGroupUpdateSocket(groupId);
    res.json(await hydrateGroupOrder(pool, groupId, null, true));
  } catch (err) {
    next(err);
  }
});

adminRouter.patch("/admin/groups/:id/allocation", async (req, res, next) => {
  try {
    const groupId = Number(req.params.id);
    const { allocationMethod, adminConfiguredShare } = z
      .object({
        allocationMethod: z.enum(["EQUAL", "PROPORTIONAL", "ADMIN_CONFIGURED"]),
        adminConfiguredShare: z.number().nonnegative().nullable().optional(),
      })
      .parse(req.body);

    await withTransaction(async (client) => {
      await client.query(
        `UPDATE group_orders SET allocation_method = $1, admin_configured_share = $2 WHERE id = $3`,
        [allocationMethod, adminConfiguredShare ?? null, groupId]
      );
      await recalculateGroupTotalsAndShares(client, groupId);
    });

    await emitGroupUpdateSocket(groupId);
    res.json(await hydrateGroupOrder(pool, groupId, null, true));
  } catch (err) {
    next(err);
  }
});

adminRouter.get("/admin/orders", async (_req, res, next) => {
  try {
    const { rows } = await pool.query(`SELECT id FROM orders ORDER BY placed_at DESC`);
    const list = await Promise.all(rows.map((r) => hydrateOrder(pool, Number(r.id))));
    res.json(list);
  } catch (err) {
    next(err);
  }
});

adminRouter.patch("/admin/orders/:id/status", async (req, res, next) => {
  try {
    const orderId = Number(req.params.id);
    const { orderStatus, deliveryStatus } = z
      .object({
        orderStatus: z.string(),
        deliveryStatus: z.string().optional(),
      })
      .parse(req.body);

    await withTransaction(async (client) => {
      const { rows } = await client.query(`SELECT * FROM orders WHERE id = $1`, [orderId]);
      if (!rows[0]) throw new NotFoundError("Order not found.");

      await client.query(`UPDATE orders SET status = $1, updated_at = NOW() WHERE id = $2`, [
        orderStatus,
        orderId,
      ]);

      if (deliveryStatus) {
        await client.query(
          `UPDATE deliveries SET status = $1, updated_at = NOW() WHERE order_id = $2`,
          [deliveryStatus, orderId]
        );
      }

      await createNotification(
        {
          userId: Number(rows[0].user_id),
          groupOrderId: Number(rows[0].group_order_id),
          orderId,
          type: "ORDER_STATUS_UPDATE",
          title: `Order ${rows[0].order_number}: ${orderStatus.replace(/_/g, " ")}`,
          message: `Delivery stage updated${deliveryStatus ? ` (${deliveryStatus.replace(/_/g, " ")})` : ""}.`,
        },
        client
      );
    });

    res.json(await hydrateOrder(pool, orderId));
  } catch (err) {
    next(err);
  }
});

adminRouter.get("/admin/payments", async (_req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT p.*, o.id AS ord_id, o.order_number, u.full_name AS customer_name, g.group_code
       FROM payments p
       JOIN orders o ON p.order_id = o.id
       JOIN users u ON o.user_id = u.id
       JOIN group_orders g ON o.group_order_id = g.id
       ORDER BY p.created_at DESC`
    );
    res.json(
      rows.map((p) => ({
        paymentId: Number(p.id),
        orderId: Number(p.ord_id),
        orderNumber: p.order_number,
        customerName: p.customer_name,
        groupCode: p.group_code,
        method: p.method,
        amount: round2(num(p.amount)),
        status: p.status,
        transactionRef: p.transaction_ref,
        simulated: Boolean(p.simulated),
        paidAt: p.paid_at ? new Date(p.paid_at).toISOString() : null,
        createdAt: new Date(p.created_at).toISOString(),
      }))
    );
  } catch (err) {
    next(err);
  }
});

adminRouter.post("/admin/payments/:paymentId/refund", async (req, res, next) => {
  try {
    const paymentId = Number(req.params.paymentId);
    const { rows } = await pool.query(`SELECT * FROM payments WHERE id = $1`, [paymentId]);
    const pay = rows[0];
    if (!pay) throw new NotFoundError("Payment not found.");
    if (pay.status !== "PAID") {
      throw new ConflictError("Only PAID payments can be refunded.");
    }

    await withTransaction(async (client) => {
      await client.query(
        `UPDATE payments SET status = 'REFUNDED', simulation_note = 'SIMULATED PAYMENT GATEWAY: Simulated refund processed by administrator.' WHERE id = $1`,
        [paymentId]
      );
      await client.query(
        `UPDATE orders SET status = 'CANCELLED', updated_at = NOW() WHERE id = $1`,
        [pay.order_id]
      );
    });

    const { rows: updated } = await pool.query(`SELECT * FROM payments WHERE id = $1`, [paymentId]);
    const p = updated[0];
    res.json({
      id: Number(p.id),
      transactionRef: p.transaction_ref,
      method: p.method,
      amount: round2(num(p.amount)),
      status: p.status,
      simulated: Boolean(p.simulated),
      simulationNote: p.simulation_note,
      paidAt: p.paid_at ? new Date(p.paid_at).toISOString() : null,
      createdAt: new Date(p.created_at).toISOString(),
    });
  } catch (err) {
    next(err);
  }
});
