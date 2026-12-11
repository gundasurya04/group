import type { PoolClient } from "pg";
import { pool, withTransaction } from "../db/pool.js";
import { BadRequestError, ConflictError, NotFoundError } from "../utils/errors.js";
import { num, round2 } from "../utils/formatters.js";
import { recalculateGroupTotalsAndShares } from "./groupPricing.js";

export async function getCartDto(db: PoolClient | typeof pool, userId: number) {
  let { rows: cartRows } = await db.query(
    `SELECT c.*, s.name AS store_name, s.minimum_order_value, s.base_delivery_fee, s.doorstep_surcharge
     FROM carts c
     LEFT JOIN stores s ON c.store_id = s.id
     WHERE c.user_id = $1`,
    [userId]
  );

  if (cartRows.length === 0) {
    await db.query(
      `INSERT INTO carts (user_id, store_id, updated_at) VALUES ($1, NULL, NOW()) ON CONFLICT (user_id) DO NOTHING`,
      [userId]
    );
    const res = await db.query(
      `SELECT c.*, s.name AS store_name, s.minimum_order_value, s.base_delivery_fee, s.doorstep_surcharge
       FROM carts c
       LEFT JOIN stores s ON c.store_id = s.id
       WHERE c.user_id = $1`,
      [userId]
    );
    cartRows = res.rows;
  }

  const cart = cartRows[0];
  const { rows: itemRows } = await db.query(
    `SELECT ci.*, p.sku, p.name AS product_name, p.category, p.unit_label,
            p.price AS current_price, p.stock_quantity, p.badge
     FROM cart_items ci
     JOIN products p ON ci.product_id = p.id
     WHERE ci.cart_id = $1
     ORDER BY ci.added_at ASC`,
    [cart.id]
  );

  const items = itemRows.map((i) => {
    const unitPrice = round2(num(i.current_price));
    const quantity = Number(i.quantity);
    return {
      id: Number(i.id),
      productId: Number(i.product_id),
      sku: i.sku,
      productName: i.product_name,
      category: i.category,
      unitLabel: i.unit_label,
      currentUnitPrice: unitPrice,
      quantity,
      stockQuantity: Number(i.stock_quantity),
      lineTotal: round2(unitPrice * quantity),
      badge: i.badge ?? null,
    };
  });

  const subtotal = round2(items.reduce((sum, i) => sum + i.lineTotal, 0));
  const totalItemCount = items.reduce((sum, i) => sum + i.quantity, 0);

  return {
    id: Number(cart.id),
    storeId: cart.store_id ? Number(cart.store_id) : null,
    storeName: cart.store_name ?? null,
    storeMinimumOrderValue:
      cart.minimum_order_value !== null && cart.minimum_order_value !== undefined
        ? round2(num(cart.minimum_order_value))
        : null,
    storeBaseDeliveryFee:
      cart.base_delivery_fee !== null && cart.base_delivery_fee !== undefined
        ? round2(num(cart.base_delivery_fee))
        : null,
    storeDoorstepSurcharge:
      cart.doorstep_surcharge !== null && cart.doorstep_surcharge !== undefined
        ? round2(num(cart.doorstep_surcharge))
        : null,
    totalItemCount,
    subtotal,
    items,
    updatedAt: new Date(cart.updated_at).toISOString(),
  };
}

export async function syncActiveGroupMemberSnapshots(
  client: PoolClient,
  userId: number
): Promise<void> {
  const dto = await getCartDto(client, userId);
  const { rows: memberships } = await client.query(
    `SELECT gm.id, gm.group_order_id, g.store_id
     FROM group_members gm
     JOIN group_orders g ON gm.group_order_id = g.id
     WHERE gm.user_id = $1
       AND gm.status = 'JOINED'
       AND g.status IN ('OPEN', 'FULL', 'PENDING_CONFIRMATION')`,
    [userId]
  );

  for (const m of memberships) {
    if (dto.storeId !== null && Number(dto.storeId) !== Number(m.store_id)) {
      continue;
    }
    await client.query(`SELECT id FROM group_orders WHERE id = $1 FOR UPDATE`, [
      m.group_order_id,
    ]);
    await client.query(
      `UPDATE group_members SET cart_subtotal_snapshot = $1 WHERE id = $2`,
      [dto.subtotal, m.id]
    );
    await recalculateGroupTotalsAndShares(client, Number(m.group_order_id));
  }
}

export async function addItemToCart(
  userId: number,
  productId: number,
  quantity: number,
  replaceStoreIfDifferent = false
) {
  if (!Number.isInteger(quantity) || quantity < 1) {
    throw new BadRequestError("Quantity must be at least 1.");
  }

  return withTransaction(async (client) => {
    const { rows: prodRows } = await client.query(
      `SELECT p.*, s.name AS store_name FROM products p JOIN stores s ON p.store_id = s.id WHERE p.id = $1`,
      [productId]
    );
    const product = prodRows[0];
    if (!product || !product.active) {
      throw new NotFoundError("Product not found or inactive.");
    }
    if (Number(product.stock_quantity) < quantity) {
      throw new ConflictError(`Only ${product.stock_quantity} unit(s) available in stock.`);
    }

    await client.query(
      `INSERT INTO carts (user_id, store_id, updated_at) VALUES ($1, NULL, NOW()) ON CONFLICT (user_id) DO NOTHING`,
      [userId]
    );
    const { rows: cartRows } = await client.query(
      `SELECT * FROM carts WHERE user_id = $1 FOR UPDATE`,
      [userId]
    );
    const cart = cartRows[0];

    const { rows: existingItems } = await client.query(
      `SELECT * FROM cart_items WHERE cart_id = $1`,
      [cart.id]
    );

    if (
      cart.store_id !== null &&
      Number(cart.store_id) !== Number(product.store_id) &&
      existingItems.length > 0
    ) {
      if (!replaceStoreIfDifferent) {
        throw new ConflictError(
          `Your cart currently holds items from another store. Clear your cart or confirm switching stores to add items from ${product.store_name}.`
        );
      }
      await client.query(`DELETE FROM cart_items WHERE cart_id = $1`, [cart.id]);
    }

    await client.query(
      `UPDATE carts SET store_id = $1, updated_at = NOW() WHERE id = $2`,
      [product.store_id, cart.id]
    );

    const { rows: sameItem } = await client.query(
      `SELECT * FROM cart_items WHERE cart_id = $1 AND product_id = $2`,
      [cart.id, product.id]
    );

    if (sameItem.length > 0) {
      const nextQty = Number(sameItem[0].quantity) + quantity;
      if (nextQty > Number(product.stock_quantity)) {
        throw new ConflictError(`Maximum available stock is ${product.stock_quantity}.`);
      }
      await client.query(
        `UPDATE cart_items SET quantity = $1, unit_price_snapshot = $2 WHERE id = $3`,
        [nextQty, product.price, sameItem[0].id]
      );
    } else {
      await client.query(
        `INSERT INTO cart_items (cart_id, product_id, quantity, unit_price_snapshot, added_at)
         VALUES ($1, $2, $3, $4, NOW())`,
        [cart.id, product.id, quantity, product.price]
      );
    }

    await syncActiveGroupMemberSnapshots(client, userId);
    return getCartDto(client, userId);
  });
}

export async function updateCartItemQty(userId: number, itemId: number, quantity: number) {
  return withTransaction(async (client) => {
    const { rows: cartRows } = await client.query(
      `SELECT * FROM carts WHERE user_id = $1 FOR UPDATE`,
      [userId]
    );
    const cart = cartRows[0];
    if (!cart) throw new NotFoundError("Cart not found.");

    const { rows: itemRows } = await client.query(
      `SELECT ci.*, p.stock_quantity FROM cart_items ci JOIN products p ON ci.product_id = p.id WHERE ci.id = $1 AND ci.cart_id = $2`,
      [itemId, cart.id]
    );
    const item = itemRows[0];
    if (!item) throw new NotFoundError("Cart item not found.");

    if (quantity <= 0) {
      await client.query(`DELETE FROM cart_items WHERE id = $1`, [item.id]);
    } else {
      if (quantity > Number(item.stock_quantity)) {
        throw new ConflictError(`Only ${item.stock_quantity} unit(s) available in stock.`);
      }
      await client.query(`UPDATE cart_items SET quantity = $1 WHERE id = $2`, [
        quantity,
        item.id,
      ]);
    }

    const { rows: remaining } = await client.query(
      `SELECT COUNT(*)::int AS cnt FROM cart_items WHERE cart_id = $1`,
      [cart.id]
    );
    if (remaining[0].cnt === 0) {
      await client.query(
        `UPDATE carts SET store_id = NULL, updated_at = NOW() WHERE id = $1`,
        [cart.id]
      );
    } else {
      await client.query(`UPDATE carts SET updated_at = NOW() WHERE id = $1`, [cart.id]);
    }

    await syncActiveGroupMemberSnapshots(client, userId);
    return getCartDto(client, userId);
  });
}

export async function removeCartItem(userId: number, itemId: number) {
  return updateCartItemQty(userId, itemId, 0);
}

export async function clearCart(userId: number) {
  return withTransaction(async (client) => {
    const { rows: cartRows } = await client.query(
      `SELECT * FROM carts WHERE user_id = $1 FOR UPDATE`,
      [userId]
    );
    const cart = cartRows[0];
    if (cart) {
      await client.query(`DELETE FROM cart_items WHERE cart_id = $1`, [cart.id]);
      await client.query(`UPDATE carts SET store_id = NULL, updated_at = NOW() WHERE id = $1`, [
        cart.id,
      ]);
      await syncActiveGroupMemberSnapshots(client, userId);
    }
    return getCartDto(client, userId);
  });
}
