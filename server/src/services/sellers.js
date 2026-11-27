import { clerkClient } from '@clerk/express';
import { config } from '../config.js';
import { db } from '../db/index.js';
import { removeUpload } from '../middleware/upload.js';
import { nowIso, requireText } from '../utils/format.js';
import { badRequest } from '../utils/http.js';

export const avatarOf = (row) => (row.avatar_path ? `/uploads/${row.avatar_path}` : row.avatar_url || null);

const byUser = (userId) => db.prepare('SELECT * FROM seller_profiles WHERE user_id = ?').get(userId);
const byId = (id) => db.prepare('SELECT * FROM seller_profiles WHERE id = ?').get(id);

/** โปรไฟล์ผู้ขาย — สร้างจากชื่อ/รูปในบัญชี Clerk ให้อัตโนมัติถ้ายังไม่มี */
export async function ensureSellerProfile(userId) {
  const existing = byUser(userId);
  if (existing) return existing;
  let name = config.shopName;
  let image = null;
  try {
    const u = await clerkClient.users.getUser(userId);
    name = u.fullName || u.username || name;
    image = u.imageUrl ?? null;
  } catch {
    /* ใช้ค่าเริ่มต้น */
  }
  db.prepare('INSERT OR IGNORE INTO seller_profiles (user_id, display_name, avatar_url) VALUES (?, ?, ?)').run(
    userId,
    name,
    image,
  );
  return byUser(userId);
}

/** ตอนเปิด server: สร้างโปรไฟล์ให้แอดมิน และเติมผู้ขายให้สินค้าเก่าที่ยังไม่มี */
export async function backfillSellers() {
  const [owner] = config.adminUserIds;
  if (!owner) return;
  for (const id of config.adminUserIds) await ensureSellerProfile(id);
  db.prepare('UPDATE products SET seller_id = ? WHERE seller_id IS NULL').run(owner);
}

function stats(userId) {
  return db
    .prepare(
      `SELECT
         (SELECT COUNT(*) FROM products WHERE seller_id = ? AND status = 'active' AND stock > 0) AS active_count,
         (SELECT COALESCE(SUM(oi.quantity), 0) FROM order_items oi
            JOIN orders o ON o.id = oi.order_id
            JOIN products p ON p.id = oi.product_id
           WHERE p.seller_id = ? AND o.status IN ('paid', 'shipped', 'delivered')) AS sold_count`,
    )
    .get(userId, userId);
}

/** ข้อมูลที่เปิดให้คนทั่วไปเห็น (ไม่มี user id) */
export function serializeSeller(row, { withStats = false } = {}) {
  if (!row) return null;
  const s = {
    id: row.id,
    displayName: row.display_name,
    bio: row.bio,
    avatar: avatarOf(row),
    contactUrl: row.contact_url,
    joinedAt: row.created_at,
  };
  if (withStats) {
    const { active_count, sold_count } = stats(row.user_id);
    Object.assign(s, { activeCount: active_count, soldCount: sold_count });
  }
  return s;
}

export const getSellerPublic = (id) => serializeSeller(byId(id), { withStats: true });
export const sellerUserId = (id) => byId(id)?.user_id;

export async function getOwnProfile(userId) {
  const row = await ensureSellerProfile(userId);
  return { ...serializeSeller(row, { withStats: true }), hasUploadedAvatar: !!row.avatar_path };
}

export async function updateOwnProfile(userId, body, avatarRelPath) {
  const row = await ensureSellerProfile(userId);
  const contactUrl = String(body.contactUrl ?? '').trim();
  if (contactUrl && !/^https?:\/\/\S+$/i.test(contactUrl)) throw badRequest('ลิงก์ติดต่อต้องขึ้นต้นด้วย http:// หรือ https://');

  let avatarPath = row.avatar_path;
  if (avatarRelPath || body.removeAvatar === 'true') {
    removeUpload(row.avatar_path);
    avatarPath = avatarRelPath ?? null;
  }
  db.prepare(
    'UPDATE seller_profiles SET display_name = ?, bio = ?, contact_url = ?, avatar_path = ?, updated_at = ? WHERE id = ?',
  ).run(
    requireText(body.displayName, 'ชื่อที่แสดง', { max: 60 }),
    requireText(body.bio, 'แนะนำตัว', { max: 500, min: 0 }),
    contactUrl.slice(0, 300),
    avatarPath,
    nowIso(),
    row.id,
  );
  return getOwnProfile(userId);
}

