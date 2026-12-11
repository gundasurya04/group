import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { cartApi, notificationApi } from "../api/endpoints";
import { useAuth } from "./AuthContext";
import type { Cart } from "../types";

interface CartContextValue {
  cart: Cart | null;
  unreadNotifications: number;
  refreshCart: () => Promise<void>;
  refreshNotifications: () => Promise<void>;
  addToCart: (productId: number, quantity?: number, replaceStoreIfDifferent?: boolean) => Promise<Cart>;
  updateCartItem: (itemId: number, quantity: number) => Promise<Cart>;
  removeCartItem: (itemId: number) => Promise<Cart>;
  clearCart: () => Promise<Cart>;
}

const CartContext = createContext<CartContextValue | undefined>(undefined);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const { user, token } = useAuth();
  const [cart, setCart] = useState<Cart | null>(null);
  const [unreadNotifications, setUnreadNotifications] = useState(0);

  const refreshCart = useCallback(async () => {
    if (!token || !user) {
      setCart(null);
      return;
    }
    try {
      const data = await cartApi.get();
      setCart(data);
    } catch {
      // handled gracefully
    }
  }, [token, user]);

  const refreshNotifications = useCallback(async () => {
    if (!token || !user) {
      setUnreadNotifications(0);
      return;
    }
    try {
      const data = await notificationApi.unreadCount();
      setUnreadNotifications(data.unreadCount);
    } catch {
      // ignore background error
    }
  }, [token, user]);

  useEffect(() => {
    void refreshCart();
    void refreshNotifications();
  }, [refreshCart, refreshNotifications]);

  useEffect(() => {
    if (!token || !user) return;
    const timer = window.setInterval(() => {
      void refreshNotifications();
    }, 15000);
    return () => window.clearInterval(timer);
  }, [token, user, refreshNotifications]);

  const addToCart = useCallback(
    async (productId: number, quantity = 1, replaceStoreIfDifferent = false) => {
      const updated = await cartApi.addItem({ productId, quantity, replaceStoreIfDifferent });
      setCart(updated);
      void refreshNotifications();
      return updated;
    },
    [refreshNotifications]
  );

  const updateCartItem = useCallback(
    async (itemId: number, quantity: number) => {
      const updated = await cartApi.updateItem(itemId, quantity);
      setCart(updated);
      void refreshNotifications();
      return updated;
    },
    [refreshNotifications]
  );

  const removeCartItem = useCallback(
    async (itemId: number) => {
      const updated = await cartApi.removeItem(itemId);
      setCart(updated);
      void refreshNotifications();
      return updated;
    },
    [refreshNotifications]
  );

  const clearCart = useCallback(async () => {
    const updated = await cartApi.clear();
    setCart(updated);
    return updated;
  }, []);

  return (
    <CartContext.Provider
      value={{
        cart,
        unreadNotifications,
        refreshCart,
        refreshNotifications,
        addToCart,
        updateCartItem,
        removeCartItem,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
}
