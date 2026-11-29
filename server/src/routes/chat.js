import { Router } from 'express';
import { requireUser } from '../middleware/auth.js';
import { absUploadPath, chatImage, relUploadPath, removeUpload } from '../middleware/upload.js';
import { emitDeleted, emitMessage, emitRead } from '../realtime.js';
import {
  clearConversation,
  findConversationByUser,
  getConversationRow,
  getMessageRow,
  getOrCreateConversation,
  listMessages,
  markRead,
  postMessage,
  serializeConversation,
  unsendMessage,
} from '../services/chat.js';
import { notFound } from '../utils/http.js';

// ฝั่งผู้ซื้อ: แต่ละคนมีห้องแชทกับร้านห้องเดียว
const router = Router();
router.use(requireUser);

router.get('/', (req, res) => {
  const c = findConversationByUser(req.userId);
  if (!c) return res.json({ conversation: null, messages: [], hasMore: false });
  res.json({ conversation: serializeConversation(c), ...listMessages(c.id, { side: 'buyer' }) });
});

router.get('/messages', (req, res) => {
  const c = findConversationByUser(req.userId);
  if (!c) return res.json({ messages: [], hasMore: false });
  res.json(listMessages(c.id, { before: Number(req.query.before) || undefined, side: 'buyer' }));
});

router.get('/unread', (req, res) => {
  res.json({ unread: findConversationByUser(req.userId)?.buyer_unread ?? 0 });
});

router.post('/messages', chatImage, async (req, res) => {
  try {
    const c = await getOrCreateConversation(req.userId);
    const message = postMessage(c, {
      sender: 'buyer',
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

router.post('/read', (req, res) => {
  const c = findConversationByUser(req.userId);
  if (!c) return res.json({ ok: true });
  emitRead(c.id, 'buyer', markRead(c.id, 'buyer'));
  res.json({ ok: true });
});

// ยกเลิกส่งข้อความของตัวเอง (หายทั้งสองฝั่ง)
router.delete('/messages/:id', (req, res) => {
  const c = findConversationByUser(req.userId);
  if (!c) throw notFound('ไม่พบข้อความ');
  const updated = unsendMessage(c, Number(req.params.id), { sender: 'buyer', senderId: req.userId });
  emitDeleted(updated, Number(req.params.id));
  res.json({ ok: true });
});

// ลบประวัติแชทฝั่งผู้ซื้อ (ผู้ขายยังเห็นอยู่)
router.post('/clear', (req, res) => {
  const c = findConversationByUser(req.userId);
  if (c) clearConversation(c.id, 'buyer');
  res.json({ ok: true });
});

// รูปในแชท: ดูได้เฉพาะเจ้าของห้องและผู้ขาย
router.get('/messages/:id/image', (req, res) => {
  const m = getMessageRow(Number(req.params.id));
  const c = getConversationRow(m.conversation_id);
  if (!m.image_path || (!req.isAdmin && c.user_id !== req.userId)) throw notFound('ไม่พบรูปภาพ');
  res.sendFile(absUploadPath(m.image_path));
});

export default router;
