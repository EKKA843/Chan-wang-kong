import crypto from 'node:crypto';
import { config } from '../config.js';
import { db, tx } from '../db/index.js';
import { removeUpload } from '../middleware/upload.js';
import { parseAddress } from '../utils/address.js';
import { camel, nowIso, requireText, toInt } from '../utils/format.js';
import { events as bus } from '../utils/events.js';
import { badRequest, HttpError, notFound } from '../utils/http.js';
import { createPromptPayQR } from './promptpay.js';
import { imageUrl } from './products.js';
import { findCarrier, trackingUrl } from './tracking.js';

export const STATUS = {
  PENDING_PAYMENT: 'pending_payment', // รอโอนเงิน
  VERIFYING: 'verifying', //             แนบสลิปแล้ว รอผู้ขายตรวจ
  PAID: 'paid', //                       ยืนยันยอดแล้ว รอจัดส่ง
  SHIPPED: 'shipped', //                 ส่งแล้ว มีเลขพัสดุ
  DELIVERED: 'delivered', //             ได้รับของแล้ว
  CANCELLED: 'cancelled',
};

const minutesFromNow = (m) => new Date(Date.now() + m * 60_000).toISOString();

function newOrderCode() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const ymd = `${d.getFullYear() % 100}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
  return `OD${ymd}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

function addEvent(orderId, status, message = '') {
  db.prepare('INSERT INTO order_events (order_id, status, message, created_at) VALUES (?, ?, ?, ?)').run(
    orderId,
    status,
    message,
    nowIso(),
  );
}

function setStatus(orderId, status, fields = {}, message = '') {
  const sets = ['status = ?', 'updated_at = ?'];
  const values = [status, nowIso()];
  for (const [col, val] of Object.entries(fields)) {
    sets.push(`${col} = ?`);
    values.push(val);
  }
  db.prepare(`UPDATE orders SET ${sets.join(', ')} WHERE id = ?`).run(...values, orderId);
  addEvent(orderId, status, message);
}

function restoreStock(orderId) {
  const items = db.prepare('SELECT product_id, quantity FROM order_items WHERE order_id = ?').all(orderId);
  const stmt = db.prepare('UPDATE products SET stock = stock + ?, updated_at = ? WHERE id = ?');
  for (const item of items) if (item.product_id) stmt.run(item.quantity, nowIso(), item.product_id);
}

function assertStatus(row, allowed, message) {
  if (!allowed.includes(row.status)) {
    throw new HttpError(409, message || 'สถานะคำสั่งซื้อไม่ถูกต้องสำหรับการกระทำนี้');
  }
}

// ---------------------------------------------------------------------------
// สร้างคำสั่งซื้อ
// ---------------------------------------------------------------------------

function parseShipping(s = {}) {
  const a = parseAddress(s);
  return {
    ship_name: a.name,
    ship_phone: a.phone,
    ship_address: a.address,
    ship_subdistrict: a.subdistrict,
    ship_district: a.district,
    ship_province: a.province,
    ship_postcode: a.postcode,
    note: requireText(s.note, 'หมายเหตุ', { max: 500, min: 0 }),
  };
}

function parseItems(items) {
  if (!Array.isArray(items) || items.length === 0) throw badRequest('ไม่มีสินค้าในคำสั่งซื้อ');
  if (items.length > 30) throw badRequest('สินค้าในคำสั่งซื้อมากเกินไป');
  const merged = new Map();
  for (const item of items) {
    const id = toInt(item.productId, 'รหัสสินค้า', { min: 1 });
    const qty = toInt(item.quantity, 'จำนวน', { min: 1, max: 99 });
    merged.set(id, (merged.get(id) || 0) + qty);
  }
  return [...merged].map(([productId, quantity]) => ({ productId, quantity }));
}

const EXPIRED_REASON = 'หมดเวลาชำระเงิน';

/**
 * กันการจองสินค้าค้างไว้โดยไม่โอน:
 * 1) ออเดอร์ "รอชำระ" ค้างได้ไม่เกิน maxPending รายการ
 * 2) ปล่อยออเดอร์หมดเวลาเกิน maxExpiredPerDay ครั้งใน 24 ชม. → พักสั่งซื้อจนกว่าจะครบ 24 ชม.
 */
export function assertCanOrder(userId) {
  const { maxPending, maxExpiredPerDay } = config.orderLimits;

  const pending = db
    .prepare('SELECT id, code FROM orders WHERE user_id = ? AND status = ? ORDER BY created_at DESC')
    .all(userId, STATUS.PENDING_PAYMENT);
  if (pending.length >= maxPending) {
    throw new HttpError(
      409,
      `คุณมีออเดอร์ ${pending[0].code} ที่ยังไม่ได้ชำระเงิน กรุณาชำระหรือยกเลิกออเดอร์นั้นก่อนสั่งซื้อใหม่`,
      { code: 'PENDING_ORDER', orderId: pending[0].id },
    );
  }

  const since = new Date(Date.now() - 24 * 60 * 60_000).toISOString();
  const expired = db
    .prepare(
      `SELECT COUNT(*) AS n, MIN(cancelled_at) AS first FROM orders
       WHERE user_id = ? AND status = ? AND cancel_reason = ? AND cancelled_at > ?`,
    )
    .get(userId, STATUS.CANCELLED, EXPIRED_REASON, since);
  if (expired.n >= maxExpiredPerDay) {
    const until = new Date(new Date(expired.first).getTime() + 24 * 60 * 60_000);
    throw new HttpError(
      429,
      `บัญชีนี้มีออเดอร์ที่ไม่ได้ชำระเงินจนหมดเวลาหลายครั้ง จึงพักการสั่งซื้อชั่วคราวถึง ${until.toLocaleString('th-TH', {
        timeZone: 'Asia/Bangkok',
        dateStyle: 'medium',
        timeStyle: 'short',
      })} หากมีปัญหาติดต่อผู้ขายทางแชท`,
      { code: 'ORDER_COOLDOWN', until: until.toISOString() },
    );
  }
}

export function createOrder({ userId, email, items, shipping }) {
  const lines = parseItems(items);
  const ship = parseShipping(shipping);

  const orderId = tx(() => {
    assertCanOrder(userId);
    let subtotal = 0;
    let shippingFee = 0;
    const snapshot = [];

    for (const { productId, quantity } of lines) {
      const p = db.prepare("SELECT * FROM products WHERE id = ? AND status = 'active'").get(productId);
      if (!p) throw badRequest('มีสินค้าบางรายการไม่พร้อมขายแล้ว');
      if (p.stock < quantity) {
        throw new HttpError(409, p.stock === 0 ? `"${p.title}" ขายไปแล้ว` : `"${p.title}" เหลือเพียง ${p.stock} ชิ้น`);
      }
      // จองสต็อกทันทีที่สร้างออเดอร์ ถ้าไม่โอนภายในเวลาที่กำหนดจะคืนให้อัตโนมัติ
      db.prepare('UPDATE products SET stock = stock - ?, updated_at = ? WHERE id = ?').run(quantity, nowIso(), p.id);

      const img = db
        .prepare('SELECT path FROM product_images WHERE product_id = ? ORDER BY sort_order, id LIMIT 1')
        .get(p.id);
      snapshot.push({ ...p, quantity, image: img?.path ?? null });
      subtotal += p.price * quantity;
      // ส่งรวมกล่องเดียว: คิดค่าส่งตามสินค้าที่ค่าส่งสูงสุด
      shippingFee = Math.max(shippingFee, p.shipping_fee);
    }

    const now = nowIso();
    const order = {
      code: newOrderCode(),
      user_id: userId,
      customer_email: email,
      status: STATUS.PENDING_PAYMENT,
      subtotal,
      shipping_fee: shippingFee,
      total: subtotal + shippingFee,
      ...ship,
      expires_at: minutesFromNow(config.paymentTimeoutMinutes),
      created_at: now,
      updated_at: now,
    };
    const cols = Object.keys(order);
    const { lastInsertRowid } = db
      .prepare(`INSERT INTO orders (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`)
      .run(...Object.values(order));
    const orderId = Number(lastInsertRowid);

    const insertItem = db.prepare(
      'INSERT INTO order_items (order_id, product_id, title, price, quantity, image) VALUES (?, ?, ?, ?, ?, ?)',
    );
    for (const s of snapshot) insertItem.run(orderId, s.id, s.title, s.price, s.quantity, s.image);

    addEvent(orderId, STATUS.PENDING_PAYMENT, 'สร้างคำสั่งซื้อแล้ว รอการโอนเงิน');
    return orderId;
  });
  bus.emit('order', { type: 'created', orderId });
  return orderId;
}

// ---------------------------------------------------------------------------
// อ่านข้อมูล
// ---------------------------------------------------------------------------

export async function serializeOrder(row, { withPayment = false, forAdmin = false } = {}) {
  const items = db
    .prepare('SELECT * FROM order_items WHERE order_id = ? ORDER BY id')
    .all(row.id)
    .map((i) => ({ ...camel(i), image: imageUrl(i.image) }));
  const events = db
    .prepare('SELECT status, message, created_at FROM order_events WHERE order_id = ? ORDER BY id')
    .all(row.id)
    .map(camel);

  const { slipPath, userId, ...order } = camel(row);
  const result = {
    ...order,
    items,
    events,
    hasSlip: !!slipPath,
    carrierName: findCarrier(row.carrier)?.name ?? row.carrier,
    trackingUrl: trackingUrl(row.carrier, row.tracking_number),
  };
  if (forAdmin) result.userId = userId;
  if (withPayment && row.status === STATUS.PENDING_PAYMENT) result.payment = await createPromptPayQR(row.total);
  return result;
}

export function getOrderRow(id, { userId, isAdmin }) {
  const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
  if (!row || (!isAdmin && row.user_id !== userId)) throw notFound('ไม่พบคำสั่งซื้อ');
  return row;
}

export function listOrders({ userId, status } = {}) {
  const where = [];
  const params = [];
  if (userId) {
    where.push('user_id = ?');
    params.push(userId);
  }
  if (status) {
    where.push('status = ?');
    params.push(status);
  }
  const rows = db
    .prepare(
      `SELECT o.*,
              (SELECT title FROM order_items WHERE order_id = o.id ORDER BY id LIMIT 1) AS item_title,
              (SELECT image FROM order_items WHERE order_id = o.id ORDER BY id LIMIT 1) AS item_image,
              (SELECT COUNT(*) FROM order_items WHERE order_id = o.id) AS item_count
       FROM orders o ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
       ORDER BY o.created_at DESC LIMIT 200`,
    )
    .all(...params);

  return rows.map((row) => ({
    id: row.id,
    code: row.code,
    status: row.status,
    total: row.total,
    createdAt: row.created_at,
    expiresAt: row.expires_at,
    shipName: row.ship_name,
    customerEmail: row.customer_email,
    trackingNumber: row.tracking_number,
    itemTitle: row.item_title,
    itemImage: imageUrl(row.item_image),
    itemCount: row.item_count,
  }));
}

// ---------------------------------------------------------------------------
// เปลี่ยนสถานะ
// ---------------------------------------------------------------------------

export function attachSlip(row, relPath) {
  assertStatus(row, [STATUS.PENDING_PAYMENT], 'คำสั่งซื้อนี้ไม่ได้อยู่ในสถานะรอชำระเงิน');
  setStatus(
    row.id,
    STATUS.VERIFYING,
    { slip_path: relPath, slip_uploaded_at: nowIso() },
    'แนบสลิปแล้ว รอผู้ขายตรวจสอบยอด',
  );
  if (row.slip_path) removeUpload(row.slip_path);
  bus.emit('order', { type: 'slip', orderId: row.id });
}

export function approvePayment(row) {
  assertStatus(row, [STATUS.VERIFYING, STATUS.PENDING_PAYMENT]);
  setStatus(row.id, STATUS.PAID, { paid_at: nowIso() }, 'ยืนยันการชำระเงินแล้ว กำลังเตรียมจัดส่ง');
  bus.emit('order', { type: 'approved', orderId: row.id });
}

export function rejectSlip(row, reason) {
  assertStatus(row, [STATUS.VERIFYING]);
  const text = requireText(reason, 'เหตุผล', { max: 300 });
  const message = `สลิปไม่ผ่านการตรวจสอบ: ${text} — กรุณาแนบสลิปใหม่`;
  setStatus(row.id, STATUS.PENDING_PAYMENT, { expires_at: minutesFromNow(config.paymentTimeoutMinutes) }, message);
  bus.emit('order', { type: 'rejected', orderId: row.id, reason: text });
}

export function shipOrder(row, { carrier, trackingNumber }) {
  assertStatus(row, [STATUS.PAID, STATUS.SHIPPED]);
  const found = findCarrier(carrier);
  if (!found) throw badRequest('กรุณาเลือกขนส่ง');
  const number = requireText(trackingNumber, 'เลขพัสดุ', { max: 60 }).toUpperCase().replace(/\s+/g, '');
  const editing = row.status === STATUS.SHIPPED;
  setStatus(
    row.id,
    STATUS.SHIPPED,
    { carrier, tracking_number: number, shipped_at: editing ? row.shipped_at : nowIso() },
    `${editing ? 'แก้ไขเลขพัสดุ' : 'จัดส่งแล้ว'} — ${found.name} ${number}`,
  );
  bus.emit('order', { type: editing ? 'tracking_updated' : 'shipped', orderId: row.id });
}

export function markDelivered(row, { byBuyer = false } = {}) {
  assertStatus(row, [STATUS.SHIPPED]);
  setStatus(
    row.id,
    STATUS.DELIVERED,
    { delivered_at: nowIso() },
    byBuyer ? 'ผู้ซื้อยืนยันว่าได้รับสินค้าแล้ว' : 'สินค้าถึงผู้รับแล้ว',
  );
  bus.emit('order', { type: 'delivered', orderId: row.id, byBuyer });
}

/** by: buyer | seller | system (หมดเวลา) — ใช้เลือกว่าจะแจ้งเตือนใคร */
export function cancelOrder(
  row,
  reason,
  { allowed = [STATUS.PENDING_PAYMENT, STATUS.VERIFYING, STATUS.PAID], by = 'seller' } = {},
) {
  assertStatus(row, allowed, 'ไม่สามารถยกเลิกคำสั่งซื้อในสถานะนี้ได้');
  const text = requireText(reason, 'เหตุผล', { max: 300 });
  tx(() => {
    restoreStock(row.id);
    setStatus(row.id, STATUS.CANCELLED, { cancelled_at: nowIso(), cancel_reason: text }, `ยกเลิก: ${text}`);
  });
  bus.emit('order', { type: 'cancelled', orderId: row.id, by, reason: text });
}

/** ยกเลิกออเดอร์ที่ไม่โอนภายในเวลาที่กำหนด แล้วคืนสต็อก */
export function expireStaleOrders() {
  const rows = db
    .prepare('SELECT * FROM orders WHERE status = ? AND expires_at < ?')
    .all(STATUS.PENDING_PAYMENT, nowIso());
  for (const row of rows) cancelOrder(row, EXPIRED_REASON, { by: 'system' });
  return rows.length;
}
