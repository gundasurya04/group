import type { PoolClient } from "pg";
import { num, round2 } from "../utils/formatters.js";

export async function recalculateGroupTotalsAndShares(
  client: PoolClient,
  groupId: number
): Promise<void> {
  const { rows: gRows } = await client.query(
    `SELECT * FROM group_orders WHERE id = $1`,
    [groupId]
  );
  const g = gRows[0];
  if (!g) return;

  const { rows: members } = await client.query(
    `SELECT * FROM group_members
     WHERE group_order_id = $1 AND status IN ('JOINED', 'CHECKED_OUT')
     ORDER BY joined_at ASC`,
    [groupId]
  );

  const memberCount = members.length;
  const currentSubtotal = round2(
    members.reduce((sum, m) => sum + num(m.cart_subtotal_snapshot), 0)
  );
  const baseFee = num(g.base_delivery_fee);
  const allocation = String(g.allocation_method || "EQUAL");

  if (memberCount > 0) {
    if (allocation === "ADMIN_CONFIGURED" && g.admin_configured_share !== null) {
      const fixedShare = round2(num(g.admin_configured_share));
      for (const m of members) {
        await client.query(
          `UPDATE group_members SET delivery_fee_share = $1 WHERE id = $2`,
          [fixedShare, m.id]
        );
      }
    } else if (allocation === "PROPORTIONAL" && currentSubtotal > 0) {
      let distributed = 0;
      for (let i = 0; i < members.length; i++) {
        const m = members[i];
        const share =
          i === members.length - 1
            ? round2(Math.max(0, baseFee - distributed))
            : round2((num(m.cart_subtotal_snapshot) / currentSubtotal) * baseFee);
        distributed = round2(distributed + share);
        await client.query(
          `UPDATE group_members SET delivery_fee_share = $1 WHERE id = $2`,
          [share, m.id]
        );
      }
    } else {
      const equalShare = round2(baseFee / memberCount);
      for (const m of members) {
        await client.query(
          `UPDATE group_members SET delivery_fee_share = $1 WHERE id = $2`,
          [equalShare, m.id]
        );
      }
    }
  }

  let nextStatus = g.status;
  if (
    nextStatus !== "CANCELLED" &&
    nextStatus !== "SUBMITTED" &&
    nextStatus !== "COMPLETED"
  ) {
    const minTarget = num(g.min_order_value);
    const allCheckedOut =
      memberCount > 0 && members.every((m) => m.status === "CHECKED_OUT");

    if (allCheckedOut && currentSubtotal >= minTarget) {
      nextStatus = "CONFIRMED";
    } else if (currentSubtotal >= minTarget) {
      nextStatus = "PENDING_CONFIRMATION";
    } else if (memberCount >= Number(g.max_members)) {
      nextStatus = "FULL";
    } else {
      nextStatus = "OPEN";
    }
  }

  await client.query(
    `UPDATE group_orders
     SET current_subtotal = $1, member_count = $2, status = $3, updated_at = NOW(), version = version + 1
     WHERE id = $4`,
    [currentSubtotal, memberCount, nextStatus, groupId]
  );
}
