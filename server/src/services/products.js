import { db } from '../db/index.js';
import { camel } from '../utils/format.js';
import { avatarOf } from './sellers.js';

export const CONDITIONS = [
  { id: 'new', name: 'ใหม่ ยังไม่แกะ' },
  { id: 'like_new', name: 'เหมือนใหม่' },
  { id: 'good', name: 'สภาพดี' },
  { id: 'fair', name: 'มีตำหนิ' },
];

export const imageUrl = (rel) => (rel ? `/uploads/${rel}` : null);

const imagesStmt = db.prepare('SELECT id, path FROM product_images WHERE product_id = ? ORDER BY sort_order, id');

const SELECT = `SELECT p.*, c.name AS category_name,
                        sp.id AS sp_id, sp.display_name AS sp_name, sp.avatar_path AS sp_avatar_path, sp.avatar_url AS sp_avatar_url
                 FROM products p
                 LEFT JOIN categories c ON c.id = p.category_id
                 LEFT JOIN seller_profiles sp ON sp.user_id = p.seller_id`;

export function serializeProduct(row) {
  if (!row) return null;
  const { sp_id, sp_name, sp_avatar_path, sp_avatar_url, seller_id: _sellerUserId, ...rest } = row;
  const images = imagesStmt.all(row.id).map((img) => ({ id: img.id, url: imageUrl(img.path) }));
  const seller = sp_id
    ? { id: sp_id, displayName: sp_name, avatar: avatarOf({ avatar_path: sp_avatar_path, avatar_url: sp_avatar_url }) }
    : null;
  return { ...camel(rest), images, seller };
}

/**
 * category: id ของหมวด หรือ 'none' = สินค้าที่ไม่มีหมวด
 * status (หลังร้านเท่านั้น): active | hidden | soldout
 */
export function listProducts({ category, q, status, sellerUserId, includeHidden = false } = {}) {
  const where = [];
  const params = [];
  if (!includeHidden) where.push("p.status = 'active'");
  if (sellerUserId) {
    where.push('p.seller_id = ?');
    params.push(sellerUserId);
  }
  if (category === 'none') where.push('p.category_id IS NULL');
  else if (category) {
    where.push('p.category_id = ?');
    params.push(category);
  }
  if (q) {
    where.push('(p.title LIKE ? OR p.description LIKE ?)');
    params.push(`%${q}%`, `%${q}%`);
  }
  if (status === 'active') where.push("p.status = 'active' AND p.stock > 0");
  if (status === 'hidden') where.push("p.status = 'hidden'");
  if (status === 'soldout') where.push('p.stock <= 0');

  const sql = `${SELECT} ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
               ORDER BY (p.stock > 0) DESC, p.created_at DESC`;
  return db.prepare(sql).all(...params).map(serializeProduct);
}

export function getProduct(id, { includeHidden = false } = {}) {
  const row = db.prepare(`${SELECT} WHERE p.id = ?`).get(id);
  if (!row || (!includeHidden && row.status !== 'active')) return null;
  return serializeProduct(row);
}

// ---------------------------------------------------------------------------
// หมวดหมู่
// ---------------------------------------------------------------------------

/** withCounts: นับจำนวนสินค้าทั้งหมดในหมวด (ใช้ในหลังร้าน) — หน้าร้านนับเฉพาะที่แสดงอยู่ */
export function listCategories({ withCounts = false } = {}) {
  const countSql = withCounts
    ? '(SELECT COUNT(*) FROM products p WHERE p.category_id = c.id)'
    : "(SELECT COUNT(*) FROM products p WHERE p.category_id = c.id AND p.status = 'active')";
  return db
    .prepare(`SELECT c.id, c.name, c.sort_order, ${countSql} AS product_count FROM categories c ORDER BY c.sort_order, c.id`)
    .all()
    .map(camel);
}

export const categoryExists = (id) => !!db.prepare('SELECT 1 FROM categories WHERE id = ?').get(id);
