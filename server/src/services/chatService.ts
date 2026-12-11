import type { PoolClient } from "pg";
import { pool } from "../db/pool.js";
import { ForbiddenError, NotFoundError } from "../utils/errors.js";
import { maskDisplayName } from "../utils/formatters.js";
import { createNotification, getSocketServer } from "./notificationService.js";

export async function listGroupMessages(groupOrderId: number, limit = 60) {
  const { rows: gRows } = await pool.query(`SELECT id FROM group_orders WHERE id = $1`, [
    groupOrderId,
  ]);
  if (gRows.length === 0) throw new NotFoundError("Group order not found.");

  const { rows } = await pool.query(
    `SELECT * FROM group_messages
     WHERE group_order_id = $1
     ORDER BY created_at ASC
     LIMIT $2`,
    [groupOrderId, limit]
  );

  return rows.map((r) => ({
    id: Number(r.id),
    groupOrderId: Number(r.group_order_id),
    senderId: r.sender_id ? Number(r.sender_id) : null,
    senderDisplayName: r.sender_display_name,
    senderRole: r.sender_role,
    messageType: r.message_type,
    content: r.content,
    productId: r.product_id ? Number(r.product_id) : null,
    productSnapshot: r.product_snapshot ?? null,
    createdAt: new Date(r.created_at).toISOString(),
  }));
}

export async function postGroupMessage(
  params: {
    groupOrderId: number;
    senderId: number | null;
    senderDisplayName: string;
    senderRole: string;
    messageType?: "TEXT" | "PRODUCT_SHARE" | "SYSTEM" | "ANNOUNCEMENT";
    content: string;
    productId?: number | null;
    skipMembershipCheck?: boolean;
  },
  client?: PoolClient
) {
  const db = client ?? pool;

  const { rows: gRows } = await db.query(
    `SELECT id, group_code, creator_id FROM group_orders WHERE id = $1`,
    [params.groupOrderId]
  );
  const group = gRows[0];
  if (!group) throw new NotFoundError("Group order not found.");

  if (!params.skipMembershipCheck && params.senderId !== null && params.senderRole !== "ADMIN") {
    const { rows: memRows } = await db.query(
      `SELECT id FROM group_members
       WHERE group_order_id = $1 AND user_id = $2 AND status IN ('JOINED', 'CHECKED_OUT')`,
      [params.groupOrderId, params.senderId]
    );
    if (memRows.length === 0) {
      throw new ForbiddenError("Join this group order to participate in group chat.");
    }
  }

  let productSnapshot: Record<string, unknown> | null = null;
  if (params.productId) {
    const { rows: prodRows } = await db.query(
      `SELECT p.id, p.name, p.price, p.unit_label, p.image_url, s.name AS store_name
       FROM products p JOIN stores s ON p.store_id = s.id WHERE p.id = $1`,
      [params.productId]
    );
    if (prodRows[0]) {
      productSnapshot = {
        id: Number(prodRows[0].id),
        name: prodRows[0].name,
        price: Number(prodRows[0].price),
        unitLabel: prodRows[0].unit_label,
        imageUrl: prodRows[0].image_url ?? null,
        storeName: prodRows[0].store_name,
      };
    }
  }

  const msgType = params.messageType ?? (productSnapshot ? "PRODUCT_SHARE" : "TEXT");
  const cleanDisplay =
    params.messageType === "SYSTEM"
      ? params.senderDisplayName
      : maskDisplayName(
          params.senderDisplayName,
          params.senderRole === "ADMIN" || Number(group.creator_id) === params.senderId
        );

  const { rows } = await db.query(
    `INSERT INTO group_messages
      (group_order_id, sender_id, sender_display_name, sender_role, message_type, content, product_id, product_snapshot, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, NOW())
     RETURNING *`,
    [
      params.groupOrderId,
      params.senderId,
      cleanDisplay,
      params.senderRole,
      msgType,
      params.content.trim(),
      params.productId ?? null,
      productSnapshot ? JSON.stringify(productSnapshot) : null,
    ]
  );

  const row = rows[0];
  const dto = {
    id: Number(row.id),
    groupOrderId: Number(row.group_order_id),
    senderId: row.sender_id ? Number(row.sender_id) : null,
    senderDisplayName: row.sender_display_name,
    senderRole: row.sender_role,
    messageType: row.message_type,
    content: row.content,
    productId: row.product_id ? Number(row.product_id) : null,
    productSnapshot: row.product_snapshot ?? null,
    createdAt: new Date(row.created_at).toISOString(),
  };

  const io = getSocketServer();
  if (io) {
    io.to(`group:${params.groupOrderId}`).emit("chat:message", dto);
  }

  if (params.messageType !== "SYSTEM" && params.senderId !== null) {
    const { rows: recipients } = await db.query(
      `SELECT DISTINCT user_id FROM group_members
       WHERE group_order_id = $1 AND status IN ('JOINED', 'CHECKED_OUT') AND user_id <> $2`,
      [params.groupOrderId, params.senderId]
    );
    for (const r of recipients) {
      await createNotification(
        {
          userId: Number(r.user_id),
          groupOrderId: params.groupOrderId,
          type: "GROUP_CHAT",
          title: `${group.group_code}: New message from ${cleanDisplay}`,
          message: params.content.slice(0, 140),
        },
        client
      );
    }
  }

  return dto;
}
