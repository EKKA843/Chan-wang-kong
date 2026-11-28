import { config } from '../config.js';
import { db } from '../db/index.js';
import { events } from '../utils/events.js';
import { notify } from './notifications.js';
import { findCarrier } from './tracking.js';

/**
 * กติกาว่าเหตุการณ์ไหนแจ้งใคร ผ่านช่องทางอะไร — แก้ข้อความ/ช่องทางได้ที่ไฟล์นี้ที่เดียว
 * email: true = ส่งอีเมลด้วย (ถ้าตั้งค่า SMTP ไว้) ใช้เฉพาะเรื่องที่ต้องลงมือทำหรือสำคัญจริง
 */

const baht = (satang) => `฿${(satang / 100).toLocaleString('th-TH', { maximumFractionDigits: 2 })}`;

const toSellers = (n) => Promise.all(config.adminUserIds.map((id) => notify(id, n)));

const ORDER_RULES = {
  created: (o) =>
    toSellers({
      type: 'order_created',
      title: `ออเดอร์ใหม่ ${o.code}`,
      body: `${o.ship_name} · ${baht(o.total)} — รอลูกค้าโอนเงิน`,
      url: `/admin/orders/${o.id}`,
    }),

  slip: (o) =>
    toSellers({
      type: 'slip_uploaded',
      title: `มีสลิปรอตรวจ ${o.code}`,
      body: `ยอด ${baht(o.total)} — เช็คยอดเข้าในแอปธนาคารแล้วกดยืนยัน`,
      url: `/admin/orders/${o.id}`,
      email: true,
    }),

  approved: (o, buyer) =>
    buyer({
      type: 'payment_approved',
      title: 'ชำระเงินเรียบร้อยแล้ว',
      body: `ออเดอร์ ${o.code} — ผู้ขายกำลังแพ็กของ จะแจ้งเลขพัสดุเมื่อส่งแล้ว`,
      email: true,
    }),

  rejected: (o, buyer, e) =>
    buyer({
      type: 'slip_rejected',
      title: 'สลิปไม่ผ่านการตรวจสอบ',
      body: `ออเดอร์ ${o.code}: ${e.reason}\nกรุณาแนบสลิปใหม่`,
      email: true,
    }),

  shipped: (o, buyer) =>
    buyer({
      type: 'order_shipped',
      title: 'ส่งของแล้ว!',
      body: `ออเดอร์ ${o.code} · ${findCarrier(o.carrier)?.name ?? o.carrier} ${o.tracking_number}`,
      email: true,
    }),

  tracking_updated: (o, buyer) =>
    buyer({
      type: 'tracking_updated',
      title: 'อัปเดตเลขพัสดุ',
      body: `ออเดอร์ ${o.code} · ${findCarrier(o.carrier)?.name ?? o.carrier} ${o.tracking_number}`,
    }),

  delivered: (o, buyer, e) =>
    e.byBuyer
      ? toSellers({
          type: 'order_received',
          title: `ลูกค้าได้รับของแล้ว ${o.code}`,
          body: `${o.ship_name} ยืนยันว่าได้รับสินค้าเรียบร้อย`,
          url: `/admin/orders/${o.id}`,
        })
      : buyer({ type: 'order_delivered', title: 'สินค้าถึงแล้ว', body: `ออเดอร์ ${o.code} จัดส่งถึงปลายทางแล้ว` }),

  cancelled: (o, buyer, e) => {
    if (e.by === 'buyer') {
      return toSellers({
        type: 'order_cancelled',
        title: `ลูกค้ายกเลิกออเดอร์ ${o.code}`,
        body: 'สินค้าถูกคืนเข้าสต็อกแล้ว',
        url: `/admin/orders/${o.id}`,
      });
    }
    if (e.by === 'system') {
      return buyer({
        type: 'order_expired',
        title: 'ออเดอร์หมดเวลาชำระเงิน',
        body: `ออเดอร์ ${o.code} ถูกยกเลิกเพราะไม่ได้แนบสลิปภายในเวลา ถ้ายังสนใจสั่งใหม่ได้เลย`,
      });
    }
    return buyer({
      type: 'order_cancelled',
      title: 'ออเดอร์ถูกยกเลิก',
      body: `ออเดอร์ ${o.code}: ${e.reason}${o.paid_at ? '\nผู้ขายจะติดต่อเรื่องการคืนเงิน' : ''}`,
      email: true,
    });
  },
};

function onOrderEvent(e) {
  const rule = ORDER_RULES[e.type];
  const o = db.prepare('SELECT * FROM orders WHERE id = ?').get(e.orderId);
  if (!rule || !o) return;
  // แจ้งผู้ซื้อ: ลิงก์ไปหน้าออเดอร์ และใช้อีเมลที่บันทึกไว้ตอนสั่ง
  const buyer = (n) => notify(o.user_id, { url: `/orders/${o.id}`, emailTo: o.customer_email ?? undefined, ...n });
  return rule(o, buyer, e);
}

/** แชท: ส่งแค่ push (ไม่ลงกระดิ่ง เพราะแชทมีตัวนับของตัวเอง) และไม่ส่งถ้าอีกฝั่งเปิดเว็บอยู่แล้ว */
function onChatMessage({ conversation: c, message: m }) {
  const preview = m.body || (m.hasImage ? 'ส่งรูปภาพ' : m.ref ? `แนบ${m.ref.type === 'product' ? 'สินค้า' : 'ออเดอร์'}` : '');
  const n = { type: 'chat', body: preview.slice(0, 120), tag: `chat-${c.id}`, inbox: false, pushWhenOnline: false };
  if (m.sender === 'buyer') {
    return toSellers({ ...n, title: `ข้อความจาก ${c.customer_name}`, url: `/admin/chat/${c.id}` });
  }
  return notify(c.user_id, { ...n, title: `ข้อความจาก ${config.shopName}`, url: '/?chat=1' });
}

// การแจ้งเตือนทำงานเบื้องหลัง — ถ้าพังต้องไม่ทำให้คำสั่งหลัก (สร้างออเดอร์ ฯลฯ) ล้มตาม
const safe = (fn) => (e) => Promise.resolve(fn(e)).catch((err) => console.error('แจ้งเตือนไม่สำเร็จ', err));

export function registerNotificationRules() {
  events.on('order', safe(onOrderEvent));
  events.on('chat', safe(onChatMessage));
}
