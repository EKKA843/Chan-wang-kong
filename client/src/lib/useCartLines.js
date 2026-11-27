import { useMemo } from 'react';
import { useCart } from '../context/CartContext.jsx';
import { useFetch } from './api.js';

/** รวมตะกร้า (localStorage) กับข้อมูลสินค้าล่าสุดจาก server แล้วคำนวณยอด */
export function useCartLines() {
  const cart = useCart();
  const { data: products, loading } = useFetch('/products');

  return useMemo(() => {
    const byId = new Map((products ?? []).map((p) => [p.id, p]));
    const lines = [];
    const unavailable = [];

    for (const item of cart.items) {
      const product = byId.get(item.productId);
      if (!products) break;
      if (!product || product.stock <= 0) unavailable.push(item.productId);
      else lines.push({ product, quantity: Math.min(item.quantity, product.stock) });
    }

    const subtotal = lines.reduce((sum, l) => sum + l.product.price * l.quantity, 0);
    // ต้องตรงกับ server: ส่งรวมกล่อง คิดตามค่าส่งสูงสุด
    const shippingFee = lines.reduce((max, l) => Math.max(max, l.product.shippingFee), 0);

    return { lines, unavailable, subtotal, shippingFee, total: subtotal + shippingFee, loading: loading && !products };
  }, [cart.items, products, loading]);
}
