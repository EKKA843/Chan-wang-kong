import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const list = (value) =>
  (value || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

export const config = {
  port: Number(process.env.PORT) || 4000,
  isProd: process.env.NODE_ENV === 'production',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  adminUserIds: list(process.env.ADMIN_USER_IDS),
  shopName: process.env.SHOP_NAME || 'ชั้นวางของ',
  // ลิงก์เมนู "ติดต่อเรา" (เช่น หน้า Facebook) — ว่างไว้ = ซ่อนเมนู
  contactUrl: process.env.CONTACT_URL ?? 'https://www.facebook.com/beam.ekkawat/',
  promptpay: {
    id: (process.env.PROMPTPAY_ID || '').replace(/[^0-9]/g, ''),
    name: process.env.PROMPTPAY_NAME || '',
  },
  paymentTimeoutMinutes: Number(process.env.PAYMENT_TIMEOUT_MINUTES) || 60,
  // กันคนกดจองสินค้าค้างไว้โดยไม่โอน
  orderLimits: {
    maxPending: Number(process.env.MAX_PENDING_ORDERS) || 1, // ออเดอร์ "รอชำระ" ค้างได้พร้อมกันกี่รายการ
    maxExpiredPerDay: Number(process.env.MAX_EXPIRED_ORDERS_PER_DAY) || 3, // ปล่อยหมดเวลากี่ครั้ง/24 ชม. แล้วโดนพักสั่งซื้อ
  },
  paths: {
    root,
    db: process.env.DB_PATH || path.join(root, 'data', 'shop.db'),
    uploads: path.join(root, 'uploads'),
    clientDist: path.resolve(root, '..', 'client', 'dist'),
  },
};
