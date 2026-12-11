import type { Server } from "socket.io";
import type { PoolClient } from "pg";
import { pool } from "../db/pool.js";

let ioInstance: Server | null = null;

export function registerSocketServer(io: Server): void {
  ioInstance = io;
}

export function getSocketServer(): Server | null {
  return ioInstance;
}

export async function createNotification(
  params: {
    userId: number;
    groupOrderId?: number | null;
    orderId?: number | null;
    type: string;
    title: string;
    message: string;
  },
  client?: PoolClient
): Promise<void> {
  const executor = client ?? pool;
  const { rows } = await executor.query(
    `INSERT INTO notifications (user_id, group_order_id, order_id, type, title, message, is_read, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, FALSE, NOW())
     RETURNING *`,
    [
      params.userId,
      params.groupOrderId ?? null,
      params.orderId ?? null,
      params.type,
      params.title,
      params.message,
    ]
  );

  const n = rows[0];
  if (ioInstance && n) {
    ioInstance.to(`user:${params.userId}`).emit("notification:new", {
      id: Number(n.id),
      groupOrderId: n.group_order_id ? Number(n.group_order_id) : null,
      orderId: n.order_id ? Number(n.order_id) : null,
      type: n.type,
      title: n.title,
      message: n.message,
      isRead: Boolean(n.is_read),
      createdAt: new Date(n.created_at).toISOString(),
    });
  }
}
