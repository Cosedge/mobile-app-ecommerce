import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { api } from "@/lib/api";

export type CartItem = {
  id: string;
  variantId: string;
  quantity: number;
  variant?: {
    id: string;
    name?: string;
    price?: number;
    images?: string[];
    product?: {
      name: string;
      slug: string;
    };
    size?: string;
    color?: string;
  };
};

type CartContextType = {
  items: CartItem[];
  itemCount: number;
  isLoading: boolean;
  addToCart: (variantId: string, quantity?: number) => Promise<void>;
  updateItem: (itemId: string, quantity: number) => Promise<void>;
  removeItem: (itemId: string) => Promise<void>;
  clearCart: () => Promise<void>;
  refreshCart: () => Promise<void>;
};

const CartContext = createContext<CartContextType | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const refreshCart = useCallback(async () => {
    try {
      setIsLoading(true);
      const data = await api.get<{ items: CartItem[] }>("/cart");
      setItems(data.items || []);
    } catch (e) {
      console.error("Cart refresh error", e);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshCart();
  }, [refreshCart]);

  const addToCart = async (variantId: string, quantity = 1) => {
    await api.post("/cart/items", { variantId, quantity });
    await refreshCart();
  };

  const updateItem = async (itemId: string, quantity: number) => {
    await api.patch(`/cart/items/${itemId}`, { quantity });
    await refreshCart();
  };

  const removeItem = async (itemId: string) => {
    await api.delete(`/cart/items/${itemId}`);
    await refreshCart();
  };

  const clearCart = async () => {
    await api.delete("/cart");
    await refreshCart();
  };

  const itemCount = items.reduce((sum, i) => sum + i.quantity, 0);

  return (
    <CartContext.Provider
      value={{ items, itemCount, isLoading, addToCart, updateItem, removeItem, clearCart, refreshCart }}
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
