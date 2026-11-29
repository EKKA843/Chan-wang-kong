import { clerkClient } from '@clerk/express';
import { db, tx } from '../db/index.js';
import { camel, nowIso } from '../utils/format.js';
import { removeUpload } from '../middleware/upload.js';
import { badRequest, forbidden, HttpError, notFound } from '../utils/http.js';
import { getOrderRow } from './orders.js';
import { getProduct } from './products.js';

const MAX_BODY = 2000;
const PAGE_SIZE = 40;

// ---------------------------------------------------------------------------
// ห้องแชท
// ---------------------------------------------------------------------------

async function fetchProfile(userId) {
  try {
    const u = await clerkClient.users.getUser(userId);
    return {
      name: u.fullName || u.username || u.primaryEmailAddress?.emailAddress || 'ลูกค้า',
      email: u.primaryEmailAddress?.emailAddress ?? null,
      image: u.imageUrl ?? null,
    };
  } catch {
    return { name: 'ลูกค้า', email: null, image: null };
  }
}

export const getConversationRow = (id) => db.prepare('SELECT * FROM conversations WHERE id = ?').get(id);
const findByUser = (userId) => db.prepare('SELECT * FROM conversations WHERE user_id = ?').get(userId);

/** ห้องแชทของผู้ซื้อ — สร้างให้ตอนส่งข้อความแรก */
export async function getOrCreateConversation(userId) {
  const existing = findByUser(userId);
  if (existing) return existing;
  const p = await fetchProfile(userId);
  db.prepare(
    'INSERT OR IGNORE INTO conversations (user_id, customer_name, customer_email, customer_image, created_at) VALUES (?, ?, ?, ?, ?)',
  ).run(userId, p.name, p.email, p.image, nowIso());
  return findByUser(userId);
}

export const findConversationByUser = findByUser;

export function serializeConversation(row, { forSeller = false } = {}) {
  if (!row) return null;
  const c = camel(row);
  const base = {
    id: c.id,
    lastMessage: c.lastMessage,
    lastMessageAt: c.lastMessageAt,
    // อีกฝั่งอ่านถึงเวลาไหน — ใช้แสดง "อ่านแล้ว"
    otherReadAt: forSeller ? c.buyerReadAt : c.sellerReadAt,
    unread: forSeller ? c.sellerUnread : c.buyerUnread,
  };
  if (!forSeller) return base;
  return {
    ...base,
    userId: c.userId,
    customerName: c.customerName,
    customerEmail: c.customerEmail,
    customerImage: c.customerImage,
  };
}

export function listConversations({ q } = {}) {
  // ผู้ขายลบแชทไปแล้ว → ซ่อนจนกว่าจะมีข้อความใหม่
  const where = ["last_message_at IS NOT NULL", "last_message_at > COALESCE(seller_cleared_at, '')"];
  const params = [];
  if (q) {
    where.push('(customer_name LIKE ? OR customer_email LIKE ?)');
    params.push(`%${q}%`, `%${q}%`);
  }
  return db
    .prepare(`SELECT * FROM conversations WHERE ${where.join(' AND ')} ORDER BY last_message_at DESC LIMIT 200`)
    .all(...params)
    .map((r) => serializeConversation(r, { forSeller: true }));
}

export const sellerUnreadTotal = () =>
  db.prepare('SELECT COALESCE(SUM(seller_unread), 0) AS n FROM conversations').get().n;

// ---------------------------------------------------------------------------
// ข้อความ
// ---------------------------------------------------------------------------

export function serializeMessage(row) {
  if (row.deleted_at) {
    return { id: row.id, conversationId: row.conversation_id, sender: row.sender, body: '', hasImage: false, ref: null, deleted: true, createdAt: row.created_at };
  }
  return {
    id: row.id,
    conversationId: row.conversation_id,
    sender: row.sender,
    body: row.body,
    hasImage: !!row.image_path,
    ref: row.ref_json ? JSON.parse(row.ref_json) : null,
    createdAt: row.created_at,
  };
}

/**
 * โหลดย้อนหลังทีละหน้า: before = id ของข้อความเก่าสุดที่มีอยู่แล้ว
 * side: ข้อความก่อนเวลาที่ฝั่งนั้นกด "ลบแชท" จะไม่แสดง
 */
export function listMessages(conversationId, { before, side } = {}) {
  const c = getConversationRow(conversationId);
  const clearedAt = (side === 'buyer' ? c?.buyer_cleared_at : side === 'seller' ? c?.seller_cleared_at : null) ?? '';
  const rows = db
    .prepare(
      `SELECT * FROM messages WHERE conversation_id = ? AND created_at > ? ${before ? 'AND id < ?' : ''}
       ORDER BY id DESC LIMIT ${PAGE_SIZE + 1}`,
    )
    .all(...(before ? [conversationId, clearedAt, before] : [conversationId, clearedAt]));
  const hasMore = rows.length > PAGE_SIZE;
  return { messages: rows.slice(0, PAGE_SIZE).reverse().map(serializeMessage), hasMore };
}

export function getMessageRow(id) {
  const row = db.prepare('SELECT * FROM messages WHERE id = ?').get(id);
  if (!row) throw notFound('ไม่พบข้อความ');
  return row;
}

/** สร้างสำเนาข้อมูลสินค้า/ออเดอร์ที่แนบมากับข้อความ */
function buildRef({ refType, refId }, conversation) {
  const id = Number(refId);
  if (!refType || !id) return null;
  if (refType === 'product') {
    const p = getProduct(id, { includeHidden: true });
    if (!p) throw badRequest('ไม่พบสินค้าที่แนบ');
    return { type: 'product', id: p.id, title: p.title, price: p.price, image: p.images[0]?.url ?? null };
  }
  if (refType === 'order') {
    // แนบได้เฉพาะออเดอร์ของผู้ซื้อในห้องนี้
    const o = getOrderRow(id, { userId: conversation.user_id, isAdmin: false });
    return { type: 'order', id: o.id, code: o.code, total: o.total, status: o.status };
  }
  throw badRequest('ประเภทการแนบไม่ถูกต้อง');
}

/** ข้อความสั้นๆ ที่แสดงในรายการห้องแชท */
function previewOf(row) {
  if (!row) return '';
  if (row.deleted_at) return 'ยกเลิกข้อความแล้ว';
  if (row.body) return row.body;
  if (row.image_path) return '[รูปภาพ]';
  const ref = row.ref_json ? JSON.parse(row.ref_json) : null;
  if (ref?.type === 'product') return `[สินค้า] ${ref.title}`;
  if (ref?.type === 'order') return `[ออเดอร์] ${ref.code}`;
  return '';
}

// กันสแปม: แต่ละคนส่งได้ไม่เกิน 20 ข้อความ / นาที
const recent = new Map();
function throttle(senderId) {
  const now = Date.now();
  const list = (recent.get(senderId) ?? []).filter((t) => now - t < 60_000);
  if (list.length >= 20) throw new HttpError(429, 'ส่งข้อความเร็วเกินไป กรุณารอสักครู่');
  list.push(now);
  recent.set(senderId, list);
}

export function postMessage(conversation, { sender, senderId, body, imagePath, refType, refId }) {
  const text = String(body ?? '').trim();
  if (text.length > MAX_BODY) throw badRequest(`ข้อความยาวเกิน ${MAX_BODY} ตัวอักษร`);
  const ref = buildRef({ refType, refId }, conversation);
  if (!text && !imagePath && !ref) throw badRequest('กรุณาพิมพ์ข้อความ');
  throttle(senderId);

  const preview = previewOf({ body: text, image_path: imagePath, ref_json: ref && JSON.stringify(ref) });
  const now = nowIso();

  return tx(() => {
    const { lastInsertRowid } = db
      .prepare(
        `INSERT INTO messages (conversation_id, sender, sender_id, body, image_path, ref_type, ref_id, ref_json, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(conversation.id, sender, senderId, text, imagePath ?? null, ref?.type ?? null, ref?.id ?? null, ref ? JSON.stringify(ref) : null, now);

    // ผู้ส่งถือว่าอ่านถึงตอนนี้แล้ว ส่วนอีกฝั่งได้ unread เพิ่ม 1
    const unreadCol = sender === 'buyer' ? 'seller_unread' : 'buyer_unread';
    const readCol = sender === 'buyer' ? 'buyer_read_at' : 'seller_read_at';
    const ownUnread = sender === 'buyer' ? 'buyer_unread' : 'seller_unread';
    db.prepare(
      `UPDATE conversations SET last_message = ?, last_message_at = ?, ${unreadCol} = ${unreadCol} + 1,
              ${readCol} = ?, ${ownUnread} = 0 WHERE id = ?`,
    ).run(preview.slice(0, 120), now, now, conversation.id);

    return serializeMessage(getMessageRow(Number(lastInsertRowid)));
  });
}

/** side: buyer | seller — เคลียร์ unread และบันทึกเวลาที่อ่าน */
export function markRead(conversationId, side) {
  const unreadCol = side === 'buyer' ? 'buyer_unread' : 'seller_unread';
  const readCol = side === 'buyer' ? 'buyer_read_at' : 'seller_read_at';
  const now = nowIso();
  db.prepare(`UPDATE conversations SET ${unreadCol} = 0, ${readCol} = ? WHERE id = ?`).run(now, conversationId);
  return now;
}

/** ข้อมูลประกอบสำหรับผู้ขาย: ออเดอร์ล่าสุดของลูกค้าคนนี้ */
export function customerOrders(userId) {
  return db
    .prepare('SELECT id, code, status, total, created_at FROM orders WHERE user_id = ? ORDER BY created_at DESC LIMIT 5')
    .all(userId)
    .map(camel);
}


/**
 * ยกเลิกส่งข้อความ — ลบเนื้อหาและรูปออกทั้งสองฝั่ง ทำได้เฉพาะข้อความของตัวเอง
 * คืน conversation row ล่าสุด (ใช้อัปเดตรายการห้อง)
 */
export function unsendMessage(conversation, messageId, { sender, senderId }) {
  const m = getMessageRow(messageId);
  if (m.conversation_id !== conversation.id) throw notFound('ไม่พบข้อความ');
  if (m.sender !== sender || (sender === 'buyer' && m.sender_id !== senderId)) {
    throw forbidden('ยกเลิกได้เฉพาะข้อความของคุณเอง');
  }
  if (m.deleted_at) return conversation;

  tx(() => {
    db.prepare("UPDATE messages SET body = '', image_path = NULL, ref_type = NULL, ref_id = NULL, ref_json = NULL, deleted_at = ? WHERE id = ?").run(nowIso(), m.id);
    // ถ้าเป็นข้อความล่าสุด อัปเดตตัวอย่างข้อความในรายการห้อง
    const last = db.prepare('SELECT * FROM messages WHERE conversation_id = ? ORDER BY id DESC LIMIT 1').get(conversation.id);
    if (last?.id === m.id) {
      db.prepare('UPDATE conversations SET last_message = ? WHERE id = ?').run(previewOf(last), conversation.id);
    }
  });
  removeUpload(m.image_path);
  return getConversationRow(conversation.id);
}

/** ลบประวัติแชทเฉพาะฝั่งตัวเอง (อีกฝั่งยังเห็นเหมือนเดิม) */
export function clearConversation(conversationId, side) {
  const col = side === 'buyer' ? 'buyer_cleared_at' : 'seller_cleared_at';
  const unreadCol = side === 'buyer' ? 'buyer_unread' : 'seller_unread';
  db.prepare(`UPDATE conversations SET ${col} = ?, ${unreadCol} = 0 WHERE id = ?`).run(nowIso(), conversationId);
}
