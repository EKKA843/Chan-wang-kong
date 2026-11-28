import { Router } from 'express';
import { getUserEmail, requireUser } from '../middleware/auth.js';
import { absUploadPath, relUploadPath, removeUpload, slipImage } from '../middleware/upload.js';
import {
  assertCanOrder,
  attachSlip,
  cancelOrder,
  createOrder,
  getOrderRow,
  listOrders,
  markDelivered,
  serializeOrder,
  STATUS,
} from '../services/orders.js';
import { badRequest, HttpError, notFound } from '../utils/http.js';

const router = Router();
router.use(requireUser);

const load = (req) => getOrderRow(Number(req.params.id), req);

router.get('/', (req, res) => {
  res.json(listOrders({ userId: req.userId }));
});

// เช็คก่อนเข้าหน้า checkout ว่าสั่งซื้อได้ไหม (ติดออเดอร์ค้างชำระ / โดนพักชั่วคราว)
router.get('/eligibility', (req, res) => {
  try {
    assertCanOrder(req.userId);
    res.json({ ok: true });
  } catch (err) {
    if (!(err instanceof HttpError)) throw err;
    res.json({ ok: false, message: err.message, ...err.extra });
  }
});

router.post('/', async (req, res) => {
  const email = await getUserEmail(req.userId);
  const id = createOrder({ userId: req.userId, email, items: req.body.items, shipping: req.body.shipping });
  res.status(201).json({ id });
});

router.get('/:id', async (req, res) => {
  res.json(await serializeOrder(load(req), { withPayment: true }));
});

router.post('/:id/slip', slipImage, async (req, res) => {
  if (!req.file) throw badRequest('กรุณาแนบรูปสลิป');
  try {
    attachSlip(load(req), relUploadPath(req.file));
  } catch (err) {
    removeUpload(relUploadPath(req.file));
    throw err;
  }
  res.json(await serializeOrder(load(req)));
});

// ดูรูปสลิป (เจ้าของออเดอร์หรือแอดมินเท่านั้น — ไม่เปิดเป็น static)
router.get('/:id/slip', (req, res) => {
  const row = load(req);
  if (!row.slip_path) throw notFound('ยังไม่มีสลิป');
  res.sendFile(absUploadPath(row.slip_path));
});

router.post('/:id/cancel', async (req, res) => {
  cancelOrder(load(req), 'ผู้ซื้อยกเลิกเอง', { allowed: [STATUS.PENDING_PAYMENT], by: 'buyer' });
  res.json(await serializeOrder(load(req)));
});

router.post('/:id/received', async (req, res) => {
  markDelivered(load(req), { byBuyer: true });
  res.json(await serializeOrder(load(req)));
});

export default router;
