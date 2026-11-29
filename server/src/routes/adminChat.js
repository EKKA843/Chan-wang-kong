import { Router } from 'express';
import { requireAdmin } from '../middleware/auth.js';
import { chatImage, relUploadPath, removeUpload } from '../middleware/upload.js';
import { emitDeleted, emitMessage, emitRead } from '../realtime.js';
import {
  clearConversation,
  customerOrders,
  getConversationRow,
  listConversations,
  listMessages,
  markRead,
  postMessage,
  sellerUnreadTotal,
  serializeConversation,
  unsendMessage,
} from '../services/chat.js';
import { notFound } from '../utils/http.js';

// ฝั่งผู้ขาย: เห็นห้องแชทของลูกค้าทุกคน
const router = Router();
router.use(requireAdmin);

function load(req) {
  const c = getConversationRow(Number(req.params.id));
  if (!c) throw notFound('ไม่พบห้องแชท');
  return c;
}

router.get('/', (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 100) : undefined;
  res.json(listConversations({ q }));
});

router.get('/unread', (_req, res) => {
  res.json({ unread: sellerUnreadTotal() });
});

router.get('/:id', (req, res) => {
  const c = load(req);
  res.json({
    conversation: serializeConversation(c, { forSeller: true }),
    orders: customerOrders(c.user_id),
    ...listMessages(c.id, { side: 'seller' }),
  });
});

router.get('/:id/messages', (req, res) => {
  res.json(listMessages(load(req).id, { before: Number(req.query.before) || undefined, side: 'seller' }));
});

router.post('/:id/messages', chatImage, (req, res) => {
  try {
    const c = load(req);
    const message = postMessage(c, {
      sender: 'seller',
      senderId: req.userId,
      body: req.body.body,
      imagePath: req.file ? relUploadPath(req.file) : null,
      refType: req.body.refType,
      refId: req.body.refId,
    });
    emitMessage(c.id, message);
    res.status(201).json(message);
  } catch (err) {
    if (req.file) removeUpload(relUploadPath(req.file));
    throw err;
  }
});

router.post('/:id/read', (req, res) => {
  const c = load(req);
  emitRead(c.id, 'seller', markRead(c.id, 'seller'));
  res.json({ ok: true });
});

router.delete('/:id/messages/:messageId', (req, res) => {
  const messageId = Number(req.params.messageId);
  const updated = unsendMessage(load(req), messageId, { sender: 'seller', senderId: req.userId });
  emitDeleted(updated, messageId);
  res.json({ ok: true });
});

// ลบแชทออกจากกล่องข้อความของผู้ขาย (ลูกค้ายังเห็นอยู่ ถ้าลูกค้าทักมาใหม่ห้องจะกลับมา)
router.post('/:id/clear', (req, res) => {
  clearConversation(load(req).id, 'seller');
  res.json({ ok: true });
});

export default router;
