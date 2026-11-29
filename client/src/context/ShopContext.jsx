import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useAuth } from '@clerk/react';
import { useApi } from '../lib/api.js';

const ShopContext = createContext({ meta: null, categories: [], isAdmin: false });

/** ข้อมูลร้าน (หมวดหมู่, ขนส่ง ฯลฯ) + สิทธิ์แอดมินของผู้ใช้ปัจจุบัน */
export function ShopProvider({ children }) {
  const api = useApi();
  const { isSignedIn, userId } = useAuth();
  const [meta, setMeta] = useState(null);
  const [categories, setCategories] = useState([]);
  // ผลเช็คสิทธิ์ผูกกับ userId — ระหว่างรอผล isAdmin = null (กันปุ่มของลูกค้าโผล่แวบหนึ่งแล้วหายสำหรับผู้ขาย)
  const [adminCheck, setAdminCheck] = useState({ userId: null, isAdmin: false });
  const isAdmin = !isSignedIn ? false : adminCheck.userId === userId ? adminCheck.isAdmin : null;

  const reloadCategories = useCallback(() => {
    api('/categories').then(setCategories).catch(() => {});
  }, [api]);

  useEffect(() => {
    api('/meta').then(setMeta).catch(() => {});
    reloadCategories();
  }, [api, reloadCategories]);

  useEffect(() => {
    if (!isSignedIn) return;
    api('/me')
      .then((me) => setAdminCheck({ userId, isAdmin: me.isAdmin }))
      .catch(() => setAdminCheck({ userId, isAdmin: false }));
  }, [api, isSignedIn, userId]);

  useEffect(() => {
    // หน้าสินค้า/ผู้ขายตั้งชื่อเอง (useTitle) — ตั้งชื่อร้านเฉพาะตอนยังไม่มีชื่อเฉพาะหน้า
    if (meta?.shopName && !document.title.includes(' — ')) document.title = meta.shopName;
  }, [meta]);

  return (
    <ShopContext.Provider value={{ meta, categories, reloadCategories, isAdmin }}>{children}</ShopContext.Provider>
  );
}

export const useShop = () => useContext(ShopContext);

export const nameOf = (list, id) => list?.find((x) => x.id === id)?.name ?? id;
