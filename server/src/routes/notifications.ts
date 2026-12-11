import { Router } from "express";
import { pool } from "../db/pool.js";
import { requireAuth } from "../middleware/auth.js";

export const notificationsRouter = Router();

notificationsRouter.use("/notifications", requireAuth);

notificationsRouter.get("/notifications", async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT * FROM notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 50`,
      [req.user!.id]
    );
    res.json(
      rows.map((n) => ({
        id: Number(n.id),
        groupOrderId: n.group_order_id ? Number(n.group_order_id) : null,
        orderId: n.order_id ? Number(n.order_id) : null,
        type: n.type,
        title: n.title,
        message: n.message,
        isRead: Boolean(n.is_read),
        createdAt: new Date(n.created_at).toISOString(),
      }))
    );
  } catch (err) {
    next(err);
  }
});

notificationsRouter.get("/notifications/unread-count", async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT COUNT(*)::int AS cnt FROM notifications WHERE user_id = $1 AND is_read = FALSE`,
      [req.user!.id]
    );
    res.json({ unreadCount: rows[0]?.cnt ?? 0 });
  } catch (err) {
    next(err);
  }
});

notificationsRouter.patch("/notifications/:id/read", async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `UPDATE notifications SET is_read = TRUE WHERE id = $1 AND user_id = $2 RETURNING *`,
      [Number(req.params.id), req.user!.id]
    );
    const n = rows[0];
    if (!n) {
      res.status(404).json({ message: "Notification not found." });
      return;
    }
    res.json({
      id: Number(n.id),
      groupOrderId: n.group_order_id ? Number(n.group_order_id) : null,
      orderId: n.order_id ? Number(n.order_id) : null,
      type: n.type,
      title: n.title,
      message: n.message,
      isRead: true,
      createdAt: new Date(n.created_at).toISOString(),
    });
  } catch (err) {
    next(err);
  }
});

notificationsRouter.post("/notifications/read-all", async (req, res, next) => {
  try {
    await pool.query(
      `UPDATE notifications SET is_read = TRUE WHERE user_id = $1 AND is_read = FALSE`,
      [req.user!.id]
    );
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});
