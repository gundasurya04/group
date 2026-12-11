import type { PoolClient } from "pg";
import { pool, withTransaction } from "../db/pool.js";
import type { AuthUser } from "../middleware/auth.js";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "../utils/errors.js";
import { formatAddressSummary, num, randomToken, round2 } from "../utils/formatters.js";
import { emitGroupUpdateSocket } from "./groupService.js";
import { recalculateGroupTotalsAndShares } from "./groupPricing.js";
import { createNotification } from "./notificationService.js";

export async function hydrateOrder(db: PoolClient | typeof pool, orderId: number) {
  const { rows: orderRows } = await db.query(
    `SELECT o.*, g.group_code, g.title AS group_title, g.status AS group_status,
            u.full_name AS customer_name, s.name AS store_name,
            pp.name AS pickup_point_name, pp.address_text AS pickup_point_address,
            a.community_type AS addr_comm_type, a.community_name_input AS addr_comm_input,
            a.apartment_or_house AS addr_apt, a.flat_number AS addr_flat,
            a.locality AS addr_locality, a.street_line1 AS addr_street, a.postal_code AS addr_postal
     FROM orders o
     JOIN group_orders g ON o.group_order_id = g.id
     JOIN users u ON o.user_id = u.id
     JOIN stores s ON o.store_id = s.id
     LEFT JOIN pickup_points pp ON o.pickup_point_id = pp.id
     LEFT JOIN addresses a ON o.address_id = a.id
     WHERE o.id = $1`,
    [orderId]
  );
  const o = orderRows[0];
  if (!o) throw new NotFoundError("Order not found.");

  const { rows: itemRows } = await db.query(
    `SELECT * FROM order_items WHERE order_id = $1 ORDER BY id ASC`,
    [orderId]
  );
  const { rows: payRows } = await db.query(
    `SELECT * FROM payments WHERE order_id = $1`,
    [orderId]
  );
  const { rows: delRows } = await db.query(
    `SELECT * FROM deliveries WHERE order_id = $1`,
    [orderId]
  );

  const addressSummary = formatAddressSummary({
    community_type: o.addr_comm_type,
    community_name_input: o.addr_comm_input,
    apartment_or_house: o.addr_apt,
    flat_number: o.addr_flat,
    locality: o.addr_locality,
    street_line1: o.addr_street,
    postal_code: o.addr_postal,
  });

  const p = payRows[0];
  const d = delRows[0];

  return {
    id: Number(o.id),
    orderNumber: o.order_number,
    groupOrderId: Number(o.group_order_id),
    groupCode: o.group_code,
    groupTitle: o.group_title,
    groupStatus: o.group_status,
    userId: Number(o.user_id),
    customerName: o.customer_name,
    storeId: Number(o.store_id),
    storeName: o.store_name,
    deliveryMethod: o.delivery_method,
    pickupPointId: o.pickup_point_id ? Number(o.pickup_point_id) : null,
    pickupPointName: o.pickup_point_name ?? null,
    addressId: o.address_id ? Number(o.address_id) : null,
    addressSummary,
    itemsSubtotal: round2(num(o.items_subtotal)),
    deliveryFeeShare: round2(num(o.delivery_fee_share)),
    doorstepCharge: round2(num(o.doorstep_charge)),
    taxAmount: round2(num(o.tax_amount)),
    totalAmount: round2(num(o.total_amount)),
    status: o.status,
    items: itemRows.map((it) => ({
      id: Number(it.id),
      productId: Number(it.product_id),
      productName: it.product_name_snapshot,
      unitLabel: it.unit_label_snapshot,
      quantity: Number(it.quantity),
      unitPrice: round2(num(it.unit_price)),
      lineTotal: round2(num(it.line_total)),
    })),
    payment: p
      ? {
          id: Number(p.id),
          transactionRef: p.transaction_ref,
          method: p.method,
          amount: round2(num(p.amount)),
          status: p.status,
          simulated: Boolean(p.simulated),
          simulationNote: p.simulation_note,
          paidAt: p.paid_at ? new Date(p.paid_at).toISOString() : null,
          createdAt: new Date(p.created_at).toISOString(),
        }
      : null,
    delivery: d
      ? {
          id: Number(d.id),
          orderId: Number(d.order_id),
          groupOrderId: Number(d.group_order_id),
          groupCode: o.group_code,
          deliveryMethod: d.delivery_method,
          pickupPointId: d.pickup_point_id ? Number(d.pickup_point_id) : null,
          pickupPointName: o.pickup_point_name ?? null,
          pickupPointAddress: o.pickup_point_address ?? null,
          addressId: d.address_id ? Number(d.address_id) : null,
          addressSummary,
          trackingCode: d.tracking_code,
          courierName: d.courier_name,
          status: d.status,
          estimatedWindow: d.estimated_window,
          simulated: Boolean(d.simulated),
          simulationNote: d.simulation_note,
          updatedAt: new Date(d.updated_at).toISOString(),
        }
      : null,
    placedAt: new Date(o.placed_at).toISOString(),
    updatedAt: new Date(o.updated_at).toISOString(),
  };
}

export async function placeCheckoutOrder(
  user: AuthUser,
  req: {
    groupOrderId: number;
    deliveryMethod: "COMMON_PICKUP" | "DOORSTEP";
    pickupPointId?: number;
    addressId?: number;
    paymentMethod: "SIMULATED_CARD" | "SIMULATED_UPI" | "SIMULATED_WALLET";
    simulateFailure?: boolean;
  }
) {
  const result = await withTransaction(async (client) => {
    const { rows: gRows } = await client.query(
      `SELECT g.*, s.tax_rate_percent, s.doorstep_surcharge
       FROM group_orders g
       JOIN stores s ON g.store_id = s.id
       WHERE g.id = $1 FOR UPDATE OF g`,
      [req.groupOrderId]
    );
    const group = gRows[0];
    if (!group) throw new NotFoundError("Group order not found.");

    if (["CANCELLED", "SUBMITTED", "COMPLETED"].includes(group.status)) {
      throw new ConflictError(`Group order is closed for checkout (status: ${group.status}).`);
    }
    if (req.deliveryMethod !== group.delivery_method) {
      throw new BadRequestError(`Delivery method mismatch. This group uses ${group.delivery_method}.`);
    }

    const { rows: memRows } = await client.query(
      `SELECT * FROM group_members WHERE group_order_id = $1 AND user_id = $2`,
      [group.id, user.id]
    );
    const member = memRows[0];
    if (!member) throw new ForbiddenError("Join this group order before checking out.");
    if (member.status === "CHECKED_OUT") {
      throw new ConflictError("You have already checked out in this group order.");
    }
    if (member.status === "LEFT") {
      throw new BadRequestError("Re-join the group order before checking out.");
    }

    let pickupPointId: number | null = group.pickup_point_id ? Number(group.pickup_point_id) : null;
    let addressId: number | null = null;
    if (req.deliveryMethod === "COMMON_PICKUP") {
      if (req.pickupPointId && pickupPointId && req.pickupPointId !== pickupPointId) {
        throw new BadRequestError("Selected pickup point does not match group's common pickup point.");
      }
      pickupPointId = pickupPointId ?? req.pickupPointId ?? null;
      if (!pickupPointId) throw new BadRequestError("Common pickup point is required.");
    } else {
      addressId = req.addressId ?? (member.address_id ? Number(member.address_id) : null);
      if (!addressId) {
        const { rows: defAddr } = await client.query(
          `SELECT id FROM addresses WHERE user_id = $1 ORDER BY is_default DESC, id ASC LIMIT 1`,
          [user.id]
        );
        if (defAddr[0]) addressId = Number(defAddr[0].id);
      }
      if (!addressId) throw new BadRequestError("Select a saved delivery address for doorstep delivery.");
    }

    const { rows: cartRows } = await client.query(
      `SELECT * FROM carts WHERE user_id = $1 FOR UPDATE`,
      [user.id]
    );
    const cart = cartRows[0];
    if (!cart) throw new BadRequestError("Your cart is empty.");

    const { rows: cartItems } = await client.query(
      `SELECT ci.*, p.id AS p_id, p.name AS p_name, p.unit_label, p.price AS p_price, p.stock_quantity
       FROM cart_items ci
       JOIN products p ON ci.product_id = p.id
       WHERE ci.cart_id = $1
       ORDER BY ci.id ASC`,
      [cart.id]
    );
    if (cartItems.length === 0) {
      throw new BadRequestError("Add groceries to your cart before checking out.");
    }
    if (Number(cart.store_id) !== Number(group.store_id)) {
      throw new ConflictError("Your cart store does not match this group's store.");
    }

    let itemsSubtotal = 0;
    for (const ci of cartItems) {
      const { rows: lockedProd } = await client.query(
        `SELECT stock_quantity FROM products WHERE id = $1 FOR UPDATE`,
        [ci.p_id]
      );
      const stock = Number(lockedProd[0]?.stock_quantity ?? 0);
      if (stock < Number(ci.quantity)) {
        throw new ConflictError(`Insufficient stock for ${ci.p_name} (available: ${stock}).`);
      }
      itemsSubtotal = round2(itemsSubtotal + round2(num(ci.p_price) * Number(ci.quantity)));
    }

    await client.query(
      `UPDATE group_members SET cart_subtotal_snapshot = $1 WHERE id = $2`,
      [itemsSubtotal, member.id]
    );
    await recalculateGroupTotalsAndShares(client, Number(group.id));

    const { rows: updatedGroupRows } = await client.query(
      `SELECT * FROM group_orders WHERE id = $1`,
      [group.id]
    );
    const updatedGroup = updatedGroupRows[0];
    if (num(updatedGroup.current_subtotal) < num(updatedGroup.min_order_value)) {
      throw new BadRequestError(
        `Group minimum order target of ₹${num(updatedGroup.min_order_value).toFixed(2)} is not met yet (current: ₹${num(updatedGroup.current_subtotal).toFixed(2)}).`
      );
    }

    const { rows: updatedMemberRows } = await client.query(
      `SELECT delivery_fee_share FROM group_members WHERE id = $1`,
      [member.id]
    );
    const deliveryFeeShare = round2(num(updatedMemberRows[0].delivery_fee_share));
    const doorstepCharge =
      req.deliveryMethod === "DOORSTEP" ? round2(num(group.doorstep_surcharge)) : 0;
    const taxAmount = round2((itemsSubtotal * num(group.tax_rate_percent)) / 100);
    const totalAmount = round2(itemsSubtotal + deliveryFeeShare + doorstepCharge + taxAmount);

    const isFail = Boolean(req.simulateFailure);
    const orderStatus = isFail ? "PENDING_PAYMENT" : "CONFIRMED";
    const payStatus = isFail ? "FAILED" : "PAID";
    const delStatus = "SCHEDULED";
    const orderNumber = randomToken("ORD-2026", 6);

    const { rows: ordIns } = await client.query(
      `INSERT INTO orders
        (order_number, group_order_id, user_id, store_id, address_id, pickup_point_id, delivery_method,
         items_subtotal, delivery_fee_share, doorstep_charge, tax_amount, total_amount, status, placed_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,NOW(),NOW())
       RETURNING id`,
      [
        orderNumber,
        group.id,
        user.id,
        group.store_id,
        addressId,
        pickupPointId,
        req.deliveryMethod,
        itemsSubtotal,
        deliveryFeeShare,
        doorstepCharge,
        taxAmount,
        totalAmount,
        orderStatus,
      ]
    );
    const orderId = Number(ordIns[0].id);

    for (const ci of cartItems) {
      const unitPrice = round2(num(ci.p_price));
      const lineTotal = round2(unitPrice * Number(ci.quantity));
      await client.query(
        `INSERT INTO order_items (order_id, product_id, product_name_snapshot, unit_label_snapshot, quantity, unit_price, line_total)
         VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [orderId, ci.p_id, ci.p_name, ci.unit_label, ci.quantity, unitPrice, lineTotal]
      );
      await client.query(
        `UPDATE products SET stock_quantity = stock_quantity - $1 WHERE id = $2`,
        [ci.quantity, ci.p_id]
      );
    }

    const txRef = randomToken("SIM-TX", 8);
    const simPayNote = isFail
      ? "SIMULATED PAYMENT GATEWAY: Simulated authorization declined for failure-flow verification."
      : "SIMULATED PAYMENT GATEWAY: Processed locally in sandbox mode. No real bank or UPI debit occurred.";
    await client.query(
      `INSERT INTO payments (order_id, transaction_ref, method, amount, status, simulated, simulation_note, paid_at, created_at)
       VALUES ($1,$2,$3,$4,$5,TRUE,$6,$7,NOW())`,
      [orderId, txRef, req.paymentMethod, totalAmount, payStatus, simPayNote, isFail ? null : new Date()]
    );

    const trkCode = randomToken("SIM-TRK", 6);
    const estWindow =
      req.deliveryMethod === "COMMON_PICKUP"
        ? "Consolidated drop after group target confirmation"
        : "Individual doorstep bag inside consolidated group run";
    await client.query(
      `INSERT INTO deliveries (order_id, group_order_id, delivery_method, pickup_point_id, address_id, tracking_code, courier_name, status, estimated_window, simulated, simulation_note, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,'GroupCart Community Runner (Simulated)',$7,$8,TRUE,'SIMULATED LOGISTICS INTEGRATION: Consolidated store dispatch and pickup status simulated locally.',NOW())`,
      [orderId, group.id, req.deliveryMethod, pickupPointId, addressId, trkCode, delStatus, estWindow]
    );

    // Clear cart & update membership status cleanly
    await client.query(`DELETE FROM cart_items WHERE cart_id = $1`, [cart.id]);
    await client.query(`UPDATE carts SET store_id = NULL, updated_at = NOW() WHERE id = $1`, [cart.id]);

    if (!isFail) {
      await client.query(
        `UPDATE group_members SET status = 'CHECKED_OUT' WHERE id = $1`,
        [member.id]
      );
      await recalculateGroupTotalsAndShares(client, Number(group.id));
    }

    await createNotification(
      {
        userId: user.id,
        groupOrderId: Number(group.id),
        orderId,
        type: isFail ? "PAYMENT_FAILED" : "PAYMENT_CONFIRMED",
        title: isFail
          ? `Payment failed for ${orderNumber}`
          : `Order ${orderNumber} confirmed (₹${totalAmount.toFixed(2)})`,
        message: isFail
          ? "Simulated payment declined. Retry from Order History to confirm your basket."
          : `Payment verified for ${group.group_code}. You can now view & download your receipt.`,
      },
      client
    );

    return { orderId, groupId: Number(group.id) };
  });

  await emitGroupUpdateSocket(result.groupId);
  return hydrateOrder(pool, result.orderId);
}

export async function retryOrderPayment(
  user: AuthUser,
  orderId: number,
  req: {
    paymentMethod: "SIMULATED_CARD" | "SIMULATED_UPI" | "SIMULATED_WALLET";
    simulateFailure?: boolean;
  }
) {
  const retryResult = await withTransaction(async (client) => {
    const { rows: ordRows } = await client.query(
      `SELECT * FROM orders WHERE id = $1 FOR UPDATE`,
      [orderId]
    );
    const order = ordRows[0];
    if (!order) throw new NotFoundError("Order not found.");
    if (Number(order.user_id) !== user.id && user.role !== "ADMIN") {
      throw new ForbiddenError("You do not have access to this order.");
    }
    if (order.status === "CANCELLED") {
      throw new ConflictError("Cannot pay for a cancelled order.");
    }

    const { rows: payRows } = await client.query(
      `SELECT * FROM payments WHERE order_id = $1 FOR UPDATE`,
      [order.id]
    );
    const payment = payRows[0];
    if (!payment) throw new NotFoundError("Payment record not found.");
    if (payment.status === "PAID") {
      throw new ConflictError("Order is already paid.");
    }

    const isFail = Boolean(req.simulateFailure);
    const nextPayStatus = isFail ? "FAILED" : "PAID";
    const nextOrderStatus = isFail ? "PENDING_PAYMENT" : "CONFIRMED";
    const nextTx = randomToken("SIM-TX", 8);

    await client.query(
      `UPDATE payments
       SET method = $1, status = $2, transaction_ref = $3,
           simulation_note = $4, paid_at = $5
       WHERE id = $6`,
      [
        req.paymentMethod,
        nextPayStatus,
        nextTx,
        isFail
          ? "SIMULATED PAYMENT GATEWAY: Retry declined in failure test mode."
          : "SIMULATED PAYMENT GATEWAY: Processed locally in sandbox mode. No real bank or UPI debit occurred.",
        isFail ? null : new Date(),
        payment.id,
      ]
    );

    await client.query(
      `UPDATE orders SET status = $1, updated_at = NOW() WHERE id = $2`,
      [nextOrderStatus, order.id]
    );

    if (!isFail) {
      await client.query(
        `UPDATE group_members SET status = 'CHECKED_OUT' WHERE group_order_id = $1 AND user_id = $2`,
        [order.group_order_id, order.user_id]
      );
      await recalculateGroupTotalsAndShares(client, Number(order.group_order_id));
      await createNotification(
        {
          userId: Number(order.user_id),
          groupOrderId: Number(order.group_order_id),
          orderId: Number(order.id),
          type: "PAYMENT_CONFIRMED",
          title: `Payment confirmed for ${order.order_number}`,
          message: `Retry succeeded via ${req.paymentMethod}. Your thermal receipt is ready.`,
        },
        client
      );
    }

    const { rows: updatedPay } = await client.query(
      `SELECT * FROM payments WHERE id = $1`,
      [payment.id]
    );
    const p = updatedPay[0];
    return {
      groupId: Number(order.group_order_id),
      dto: {
        id: Number(p.id),
        transactionRef: p.transaction_ref,
        method: p.method,
        amount: round2(num(p.amount)),
        status: p.status,
        simulated: Boolean(p.simulated),
        simulationNote: p.simulation_note,
        paidAt: p.paid_at ? new Date(p.paid_at).toISOString() : null,
        createdAt: new Date(p.created_at).toISOString(),
      },
    };
  });

  await emitGroupUpdateSocket(retryResult.groupId);
  return retryResult.dto;
}
