import fs from 'node:fs';
import path from 'node:path';
import * as webpush from 'web-push';
import { config } from '../config.js';
import { db } from '../db/index.js';
import { badRequest } from '../utils/http.js';

/**
 * Web Push: แจ้งเตือนบนมือถือ/คอมแม้ปิดแท็บ (ไม่ต้องสมัครบริการภายนอก)
 * ใช้กุญแจ VAPID — ถ้าไม่ได้ตั้งใน .env จะสร้างให้ครั้งแรกแล้วเก็บไว้ที่โฟลเดอร์ข้อมูล (data/vapid.json)
 * (ห้ามเปลี่ยนกุญแจภายหลัง ไม่งั้นอุปกรณ์ที่สมัครไว้แล้วจะใช้ไม่ได้)
 */
function loadVapidKeys() {
  if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
    return { publicKey: process.env.VAPID_PUBLIC_KEY, privateKey: process.env.VAPID_PRIVATE_KEY };
  }
  const file = path.join(config.paths.data, 'vapid.json');
  if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf8'));
  const keys = webpush.generateVAPIDKeys();
  fs.writeFileSync(file, JSON.stringify(keys, null, 2));
  return keys;
}

const keys = loadVapidKeys();
// subject ต้องเป็น mailto: หรือ https URL ที่ติดต่อเจ้าของเว็บได้
const subject = config.smtp.from ? `mailto:${config.smtp.from}` : config.contactUrl || config.appUrl;
webpush.setVapidDetails(subject.startsWith('http://') ? 'mailto:admin@localhost' : subject, keys.publicKey, keys.privateKey);

export const vapidPublicKey = keys.publicKey;

export function saveSubscription(userId, sub) {
  const endpoint = sub?.endpoint;
  const { p256dh, auth } = sub?.keys ?? {};
  if (!/^https:\/\//.test(endpoint ?? '') || !p256dh || !auth) throw badRequest('ข้อมูลการสมัครรับแจ้งเตือนไม่ถูกต้อง');
  // endpoint เดิมแต่คนละบัญชี (สลับบัญชีบนเครื่องเดียวกัน) → ย้ายไปเป็นของบัญชีล่าสุด
  db.prepare(
    `INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth) VALUES (?, ?, ?, ?)
     ON CONFLICT(endpoint) DO UPDATE SET user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth`,
  ).run(userId, endpoint, p256dh, auth);
}

export function removeSubscription(userId, endpoint) {
  db.prepare('DELETE FROM push_subscriptions WHERE user_id = ? AND endpoint = ?').run(userId, endpoint);
}

/** ส่ง push ไปทุกอุปกรณ์ของผู้ใช้ — payload: { title, body, url, tag } */
export async function sendPush(userId, payload) {
  const subs = db.prepare('SELECT * FROM push_subscriptions WHERE user_id = ?').all(userId);
  await Promise.all(
    subs.map(async (s) => {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify(payload),
          { TTL: 24 * 60 * 60 },
        );
      } catch (err) {
        // 404/410 = อุปกรณ์ยกเลิกการรับแล้ว → ลบทิ้ง
        if (err.statusCode === 404 || err.statusCode === 410) {
          db.prepare('DELETE FROM push_subscriptions WHERE id = ?').run(s.id);
        } else {
          console.warn('ส่ง push ไม่สำเร็จ', err.statusCode ?? err.message);
        }
      }
    }),
  );
}
