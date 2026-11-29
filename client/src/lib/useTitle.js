import { useEffect } from 'react';
import { useShop } from '../context/ShopContext.jsx';

/**
 * ตั้งชื่อแท็บเบราว์เซอร์ของหน้านั้น (เซิร์ฟเวอร์ใส่ชื่อเดียวกันไว้ใน HTML แล้วสำหรับ Google)
 * ออกจากหน้า → กลับเป็นชื่อร้าน
 */
export function useTitle(title) {
  const { meta } = useShop();
  const shop = meta?.shopName ?? 'ชั้นวางของ';
  useEffect(() => {
    if (!title) return;
    document.title = `${title} — ${shop}`;
    return () => {
      document.title = shop;
    };
  }, [title, shop]);
}
