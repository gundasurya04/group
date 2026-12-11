import { Router } from "express";
import { z } from "zod";
import { pool } from "../db/pool.js";
import { requireAuth } from "../middleware/auth.js";
import {
  hydrateOrder,
  placeCheckoutOrder,
  retryOrderPayment,
} from "../services/checkoutService.js";
import { generatePaidReceiptPdf } from "../services/receiptPdf.js";
import { ForbiddenError, NotFoundError } from "../utils/errors.js";
import { formatAddressSummary, num, round2 } from "../utils/formatters.js";

export const ordersRouter = Router();

ordersRouter.use(["/checkout", "/orders", "/payments"], requireAuth);

ordersRouter.post("/checkout", async (req, res, next) => {
  try {
    const schema = z.object({
      groupOrderId: z.number().int().positive(),
      deliveryMethod: z.enum(["COMMON_PICKUP", "DOORSTEP"]),
      pickupPointId: z.number().int().positive().optional(),
      addressId: z.number().int().positive().optional(),
      paymentMethod: z.enum(["SIMULATED_CARD", "SIMULATED_UPI", "SIMULATED_WALLET"]),
      simulateFailure: z.boolean().optional(),
    });
    const body = schema.parse(req.body);
    const order = await placeCheckoutOrder(req.user!, body);
    res.status(201).json(order);
  } catch (err) {
    next(err);
  }
});

ordersRouter.get("/orders", async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT id FROM orders WHERE user_id = $1 ORDER BY placed_at DESC`,
      [req.user!.id]
    );
    const list = await Promise.all(rows.map((r) => hydrateOrder(pool, Number(r.id))));
    res.json(list);
  } catch (err) {
    next(err);
  }
});

ordersRouter.get("/orders/:id", async (req, res, next) => {
  try {
    const dto = await hydrateOrder(pool, Number(req.params.id));
    if (dto.userId !== req.user!.id && req.user!.role !== "ADMIN") {
      throw new ForbiddenError("You do not have access to this order.");
    }
    res.json(dto);
  } catch (err) {
    next(err);
  }
});

ordersRouter.get("/orders/:id/receipt.pdf", async (req, res, next) => {
  try {
    const { filename, buffer } = await generatePaidReceiptPdf(
      req.user!,
      Number(req.params.id)
    );
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
    res.send(buffer);
  } catch (err) {
    next(err);
  }
});

ordersRouter.get("/payments/my", async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT p.* FROM payments p JOIN orders o ON p.order_id = o.id WHERE o.user_id = $1 ORDER BY p.created_at DESC`,
      [req.user!.id]
    );
    res.json(
      rows.map((p) => ({
        id: Number(p.id),
        transactionRef: p.transaction_ref,
        method: p.method,
        amount: round2(num(p.amount)),
        status: p.status,
        simulated: Boolean(p.simulated),
        simulationNote: p.simulation_note,
        paidAt: p.paid_at ? new Date(p.paid_at).toISOString() : null,
        createdAt: new Date(p.created_at).toISOString(),
      }))
    );
  } catch (err) {
    next(err);
  }
});

ordersRouter.post("/payments/orders/:orderId/retry", async (req, res, next) => {
  try {
    const schema = z.object({
      paymentMethod: z.enum(["SIMULATED_CARD", "SIMULATED_UPI", "SIMULATED_WALLET"]),
      simulateFailure: z.boolean().optional(),
    });
    const body = schema.parse(req.body);
    const payment = await retryOrderPayment(req.user!, Number(req.params.orderId), body);
    res.json(payment);
  } catch (err) {
    next(err);
  }
});

ordersRouter.get("/deliveries/my", async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT d.*, g.group_code, o.user_id,
              pp.name AS pickup_point_name, pp.address_text AS pickup_point_address,
              a.community_type AS addr_comm_type, a.community_name_input AS addr_comm_input,
              a.apartment_or_house AS addr_apt, a.flat_number AS addr_flat,
              a.locality AS addr_locality, a.street_line1 AS addr_street, a.postal_code AS addr_postal
       FROM deliveries d
       JOIN orders o ON d.order_id = o.id
       JOIN group_orders g ON d.group_order_id = g.id
       LEFT JOIN pickup_points pp ON d.pickup_point_id = pp.id
       LEFT JOIN addresses a ON d.address_id = a.id
       WHERE o.user_id = $1
       ORDER BY d.updated_at DESC`,
      [req.user!.id]
    );
    res.json(
      rows.map((d) => ({
        id: Number(d.id),
        orderId: Number(d.order_id),
        groupOrderId: Number(d.group_order_id),
        groupCode: d.group_code,
        deliveryMethod: d.delivery_method,
        pickupPointId: d.pickup_point_id ? Number(d.pickup_point_id) : null,
        pickupPointName: d.pickup_point_name ?? null,
        pickupPointAddress: d.pickup_point_address ?? null,
        addressId: d.address_id ? Number(d.address_id) : null,
        addressSummary: formatAddressSummary({
          community_type: d.addr_comm_type,
          community_name_input: d.addr_comm_input,
          apartment_or_house: d.addr_apt,
          flat_number: d.addr_flat,
          locality: d.addr_locality,
          street_line1: d.addr_street,
          postal_code: d.addr_postal,
        }),
        trackingCode: d.tracking_code,
        courierName: d.courier_name,
        status: d.status,
        estimatedWindow: d.estimated_window,
        simulated: Boolean(d.simulated),
        simulationNote: d.simulation_note,
        updatedAt: new Date(d.updated_at).toISOString(),
      }))
    );
  } catch (err) {
    next(err);
  }
});

ordersRouter.get("/deliveries/orders/:orderId", async (req, res, next) => {
  try {
    const order = await hydrateOrder(pool, Number(req.params.orderId));
    if (order.userId !== req.user!.id && req.user!.role !== "ADMIN") {
      throw new ForbiddenError("You do not have access to this delivery.");
    }
    if (!order.delivery) throw new NotFoundError("Delivery not found.");
    res.json(order.delivery);
  } catch (err) {
    next(err);
  }
});
