import { Router } from 'express';
import { requireUser } from '../middleware/auth.js';
import { listNotifications, markNotificationsRead } from '../services/notifications.js';
import { removeSubscription, saveSubscription, vapidPublicKey } from '../services/push.js';

// mount ที่ /api — ใส่ requireUser ทีละ route (ถ้าใช้ router.use จะไปดัก path อื่นของ /api ด้วย)
const router = Router();

// กุญแจสาธารณะสำหรับสมัคร push (เปิดให้ทุกคน)
router.get('/push/key', (_req, res) => {
  res.json({ publicKey: vapidPublicKey });
});

router.get('/notifications', requireUser, (req, res) => {
  res.json(listNotifications(req.userId));
});

// body.id = อ่านรายการเดียว / ไม่ส่ง id = อ่านทั้งหมด
router.post('/notifications/read', requireUser, (req, res) => {
  markNotificationsRead(req.userId, Number(req.body.id) || null);
  res.json(listNotifications(req.userId));
});

router.post('/push/subscribe', requireUser, (req, res) => {
  saveSubscription(req.userId, req.body.subscription);
  res.json({ ok: true });
});

router.post('/push/unsubscribe', requireUser, (req, res) => {
  removeSubscription(req.userId, String(req.body.endpoint ?? ''));
  res.json({ ok: true });
});

export default router;
