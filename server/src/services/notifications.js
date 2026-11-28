import { clerkClient } from '@clerk/express';
import { db } from '../db/index.js';
import { emitToUser, isOnline } from '../realtime.js';
import { camel, nowIso } from '../utils/format.js';
import { sendEmail } from './mailer.js';
import { sendPush } from './push.js';

const KEEP_LATEST = 100; // เก็บการแจ้งเตือนล่าสุดต่อคนไว้เท่านี้

export const serializeNotification = (row) => {
  const { userId: _userId, ...n } = camel(row);
  return n;
};

// อีเมลของผู้ใช้จาก Clerk (จำไว้ในหน่วยความจำ ไม่ต้องถามซ้ำทุกครั้ง)
const emailCache = new Map();
async function emailOf(userId) {
  if (emailCache.has(userId)) return emailCache.get(userId);
  let email = null;
  try {
    email = (await clerkClient.users.getUser(userId)).primaryEmailAddress?.emailAddress ?? null;
  } catch {
    /* ไม่มีอีเมลก็ข้าม */
  }
  emailCache.set(userId, email);
  return email;
}

/**
 * แจ้งเตือนผู้ใช้หนึ่งคนผ่านทุกช่องทาง
 * - inbox: เก็บในกระดิ่งบนเว็บ (ค่าเริ่มต้น true)
 * - push: แจ้งเตือนบนอุปกรณ์ / pushWhenOnline=false → ไม่ส่งถ้าผู้ใช้เปิดเว็บอยู่แล้ว
 * - email: ส่งอีเมล (เฉพาะเมื่อตั้งค่า SMTP) — ใส่ email เพื่อระบุปลายทางเอง ไม่งั้นใช้อีเมลบัญชี
 */
export async function notify(userId, { type, title, body = '', url = null, tag, inbox = true, push = true, pushWhenOnline = true, email = false, emailTo }) {
  if (!userId) return;
  if (inbox) {
    const { lastInsertRowid } = db
      .prepare('INSERT INTO notifications (user_id, type, title, body, url, created_at) VALUES (?, ?, ?, ?, ?, ?)')
      .run(userId, type, title, body, url, nowIso());
    emitToUser(userId, 'notification', serializeNotification(getRow(Number(lastInsertRowid))));
    db.prepare(
      `DELETE FROM notifications WHERE user_id = ? AND id NOT IN
         (SELECT id FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT ${KEEP_LATEST})`,
    ).run(userId, userId);
  }
  const jobs = [];
  if (push && (pushWhenOnline || !isOnline(userId))) jobs.push(sendPush(userId, { title, body, url, tag: tag ?? type }));
  if (email) jobs.push(emailOf(userId).then((addr) => sendEmail({ to: emailTo ?? addr, title, body, url })));
  await Promise.all(jobs);
}

const getRow = (id) => db.prepare('SELECT * FROM notifications WHERE id = ?').get(id);

export function listNotifications(userId) {
  const items = db
    .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 30')
    .all(userId)
    .map(serializeNotification);
  const unread = db.prepare('SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND read_at IS NULL').get(userId).n;
  return { items, unread };
}

export function markNotificationsRead(userId, id) {
  const sql = id
    ? 'UPDATE notifications SET read_at = ? WHERE user_id = ? AND id = ? AND read_at IS NULL'
    : 'UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL';
  db.prepare(sql).run(...(id ? [nowIso(), userId, id] : [nowIso(), userId]));
}
