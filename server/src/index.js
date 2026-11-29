import fs from 'node:fs';
import path from 'node:path';
import cors from 'cors';
import express from 'express';
import multer from 'multer';
import { config } from './config.js';
import { db } from './db/index.js';
import { clerk } from './middleware/auth.js';
import { MAX_UPLOAD_MB } from './middleware/upload.js';
import { apiLimiter, securityHeaders, strictLimiter } from './middleware/security.js';
import { initRealtime } from './realtime.js';
import { renderApp, seoRouter } from './seo.js';
import addressRoutes from './routes/addresses.js';
import adminRoutes from './routes/admin.js';
import adminChatRoutes from './routes/adminChat.js';
import chatRoutes from './routes/chat.js';
import notificationRoutes from './routes/notifications.js';
import orderRoutes from './routes/orders.js';
import publicRoutes from './routes/public.js';
import { startDailyBackups } from './services/backup.js';
import { shrinkExistingImages } from './services/images.js';
import { expireStaleOrders } from './services/orders.js';
import { registerNotificationRules } from './services/notifyRules.js';
import { backfillSellers } from './services/sellers.js';

const app = express();
app.set('trust proxy', config.trustProxy);

app.use(securityHeaders);
app.use(cors({ origin: config.clientOrigin }));
app.use(express.json({ limit: '100kb' }));

// เปิดเฉพาะรูปสินค้าเป็น public — สลิปต้องดึงผ่าน /api/orders/:id/slip
app.use('/uploads/products', express.static(path.join(config.paths.uploads, 'products'), { maxAge: '7d' }));
app.use('/uploads/avatars', express.static(path.join(config.paths.uploads, 'avatars'), { maxAge: '7d' }));

// Railway ใช้เช็คว่าเว็บยังทำงานอยู่ (ไม่นับ rate limit)
app.get('/api/health', (_req, res) => {
  db.prepare('SELECT 1').get();
  res.json({ ok: true });
});

// robots.txt / sitemap.xml สำหรับ Google
app.use(seoRouter);

app.use('/api', apiLimiter);
// สร้างออเดอร์ / แนบสลิป จำกัดเข้มกว่าปกติ
app.post(['/api/orders', '/api/orders/:id/slip'], strictLimiter);
app.use('/api', clerk);
app.use('/api', publicRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/addresses', addressRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api', notificationRoutes);
app.use('/api/admin/chat', adminChatRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api', (_req, res) => res.status(404).json({ error: 'ไม่พบ endpoint' }));

// production: เสิร์ฟไฟล์ React ที่ build แล้วจาก server ตัวเดียว
if (fs.existsSync(config.paths.clientDist)) {
  // ไฟล์ใน assets มี hash ในชื่อ เปลี่ยนทุกครั้งที่ build → เก็บ cache ได้ยาว / index.html ต้องโหลดใหม่เสมอ
  app.use('/assets', express.static(path.join(config.paths.clientDist, 'assets'), { maxAge: '1y', immutable: true }));
  // index: false → หน้าแรกก็ต้องผ่าน renderApp เพื่อใส่ข้อมูล SEO
  app.use(express.static(config.paths.clientDist, { maxAge: 0, index: false }));
  app.get('/{*splat}', renderApp);
}

app.use((err, _req, res, _next) => {
  if (err instanceof multer.MulterError) {
    const message = err.code === 'LIMIT_FILE_SIZE' ? `ไฟล์ใหญ่เกิน ${MAX_UPLOAD_MB}MB` : 'อัปโหลดไฟล์ไม่สำเร็จ';
    return res.status(400).json({ error: message });
  }
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  if (status >= 500) return res.status(status).json({ error: 'เกิดข้อผิดพลาดในระบบ' });
  res.status(status).json({ error: err.message, ...err.extra });
});

registerNotificationRules();
startDailyBackups();
shrinkExistingImages().catch((err) => console.error('ย่อรูปเก่าไม่สำเร็จ', err));
backfillSellers().catch((err) => console.error('สร้างโปรไฟล์ผู้ขายไม่สำเร็จ', err));
expireStaleOrders();
setInterval(expireStaleOrders, 60_000);

const server = app.listen(config.port, () => {
  console.log(`API พร้อมใช้งานที่ http://localhost:${config.port}`);
  if (!config.promptpay.id) console.warn('⚠ ยังไม่ได้ตั้งค่า PROMPTPAY_ID — จะสร้าง QR ไม่ได้');
  if (!config.adminUserIds.length) console.warn('⚠ ยังไม่ได้ตั้งค่า ADMIN_USER_IDS — จะเข้าหน้าผู้ขายไม่ได้');
});

// แชทแบบ realtime ใช้พอร์ตเดียวกับ API (path /socket.io)
initRealtime(server);
