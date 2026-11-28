import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// โฟลเดอร์เก็บข้อมูลถาวร (ฐานข้อมูล, รูป, กุญแจ push, ไฟล์สำรอง)
// บน Railway ใช้ volume ที่ mount ไว้ (Railway ตั้ง RAILWAY_VOLUME_MOUNT_PATH ให้อัตโนมัติ)
// ตอนพัฒนาในเครื่องใช้ server/data กับ server/uploads เหมือนเดิม
const volume = process.env.DATA_DIR || process.env.RAILWAY_VOLUME_MOUNT_PATH;
const dataDir = volume ? path.resolve(volume) : path.join(root, 'data');
const uploadsDir = volume ? path.join(dataDir, 'uploads') : path.join(root, 'uploads');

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
  // ที่อยู่หน้าเว็บ ใช้ทำลิงก์ในอีเมล/การแจ้งเตือน
  appUrl: (process.env.APP_URL || 'http://localhost:5173').replace(/\/$/, ''),
  // อยู่หลัง reverse proxy (nginx, Railway ฯลฯ) ให้ใส่จำนวน proxy เช่น 1 — ใช้หา IP จริงของผู้ใช้สำหรับ rate limit
  trustProxy: Number(process.env.TRUST_PROXY) || 0,
  // เว็บอยู่หลัง Cloudflare (เมฆสีส้ม) → ใช้ IP จริงจาก header CF-Connecting-IP
  behindCloudflare: process.env.BEHIND_CLOUDFLARE === '1',
  // อีเมลแจ้งเตือน (ไม่บังคับ) — ใช้ SMTP ของ Gmail, Resend ฯลฯ ได้
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT) || 587,
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.MAIL_FROM || process.env.SMTP_USER || '',
  },
  paths: {
    root,
    data: dataDir,
    db: process.env.DB_PATH || path.join(dataDir, 'shop.db'),
    uploads: uploadsDir,
    backups: path.join(dataDir, 'backups'),
    clientDist: path.resolve(root, '..', 'client', 'dist'),
  },
};
