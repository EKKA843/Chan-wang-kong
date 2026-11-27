import { clerkClient } from '@clerk/express';
import { db, tx } from '../db/index.js';
import { camel, nowIso } from '../utils/format.js';
import { badRequest, HttpError, notFound } from '../utils/http.js';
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
  const where = ['last_message_at IS NOT NULL'];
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

/** โหลดย้อนหลังทีละหน้า: before = id ของข้อความเก่าสุดที่มีอยู่แล้ว */
export function listMessages(conversationId, { before } = {}) {
  const rows = db
    .prepare(
      `SELECT * FROM messages WHERE conversation_id = ? ${before ? 'AND id < ?' : ''} ORDER BY id DESC LIMIT ${PAGE_SIZE + 1}`,
    )
    .all(...(before ? [conversationId, before] : [conversationId]));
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

  const preview = text || (imagePath ? '[รูปภาพ]' : ref.type === 'product' ? `[สินค้า] ${ref.title}` : `[ออเดอร์] ${ref.code}`);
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

