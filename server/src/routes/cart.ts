import { Router } from "express";
import { z } from "zod";
import { pool } from "../db/pool.js";
import { requireAuth } from "../middleware/auth.js";
import {
  addItemToCart,
  clearCart,
  getCartDto,
  removeCartItem,
  updateCartItemQty,
} from "../services/cartService.js";

export const cartRouter = Router();

cartRouter.use("/cart", requireAuth);

cartRouter.get("/cart", async (req, res, next) => {
  try {
    const cart = await getCartDto(pool, req.user!.id);
    res.json(cart);
  } catch (err) {
    next(err);
  }
});

cartRouter.post("/cart/items", async (req, res, next) => {
  try {
    const schema = z.object({
      productId: z.number().int().positive(),
      quantity: z.number().int().min(1).max(99).default(1),
      replaceStoreIfDifferent: z.boolean().optional(),
    });
    const body = schema.parse(req.body);
    const cart = await addItemToCart(
      req.user!.id,
      body.productId,
      body.quantity,
      body.replaceStoreIfDifferent
    );
    res.json(cart);
  } catch (err) {
    next(err);
  }
});

cartRouter.patch("/cart/items/:itemId", async (req, res, next) => {
  try {
    const schema = z.object({
      quantity: z.number().int().min(0).max(99),
    });
    const body = schema.parse(req.body);
    const cart = await updateCartItemQty(req.user!.id, Number(req.params.itemId), body.quantity);
    res.json(cart);
  } catch (err) {
    next(err);
  }
});

cartRouter.delete("/cart/items/:itemId", async (req, res, next) => {
  try {
    const cart = await removeCartItem(req.user!.id, Number(req.params.itemId));
    res.json(cart);
  } catch (err) {
    next(err);
  }
});

cartRouter.delete("/cart", async (req, res, next) => {
  try {
    const cart = await clearCart(req.user!.id);
    res.json(cart);
  } catch (err) {
    next(err);
  }
});
