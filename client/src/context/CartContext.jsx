import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const STORAGE_KEY = 'cart:v1';
const CartContext = createContext(null);

function readCart() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

/** ตะกร้าเก็บใน localStorage — ราคา/สต็อกจริงจะถูกตรวจซ้ำที่ server ตอนสร้างออเดอร์ */
export function CartProvider({ children }) {
  const [items, setItems] = useState(readCart);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      /* private mode */
    }
  }, [items]);

  const add = useCallback((product, quantity = 1) => {
    setItems((prev) => {
      const existing = prev.find((i) => i.productId === product.id);
      const max = product.stock;
      if (existing) {
        return prev.map((i) =>
          i.productId === product.id ? { ...i, quantity: Math.min(max, i.quantity + quantity) } : i,
        );
      }
      return [...prev, { productId: product.id, quantity: Math.min(max, quantity) }];
    });
  }, []);

  const setQuantity = useCallback(
    (productId, quantity) =>
      setItems((prev) => prev.map((i) => (i.productId === productId ? { ...i, quantity } : i))),
    [],
  );
  const remove = useCallback((productId) => setItems((prev) => prev.filter((i) => i.productId !== productId)), []);
  const clear = useCallback(() => setItems([]), []);

  const value = useMemo(
    () => ({ items, add, setQuantity, remove, clear, count: items.reduce((n, i) => n + i.quantity, 0) }),
    [items, add, setQuantity, remove, clear],
  );
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export const useCart = () => useContext(CartContext);
