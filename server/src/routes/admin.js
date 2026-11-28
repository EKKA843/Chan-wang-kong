import { Router } from 'express';
import { db, tx } from '../db/index.js';
import { requireAdmin } from '../middleware/auth.js';
import { avatarImage, productImages, relUploadPath, removeUpload } from '../middleware/upload.js';
import {
  approvePayment,
  cancelOrder,
  getOrderRow,
  listOrders,
  markDelivered,
  rejectSlip,
  serializeOrder,
  shipOrder,
  STATUS,
} from '../services/orders.js';
import { createFullBackup } from '../services/backup.js';
import { sellerUnreadTotal } from '../services/chat.js';
import { ensureSellerProfile, getOwnProfile, updateOwnProfile } from '../services/sellers.js';
import { categoryExists, CONDITIONS, getProduct, listCategories, listProducts } from '../services/products.js';
import { bahtToSatang, nowIso, requireText, toInt } from '../utils/format.js';
import { badRequest, notFound } from '../utils/http.js';

const router = Router();
router.use(requireAdmin);

// ---------------------------------------------------------------------------
// Dashboard
// ---------------------------------------------------------------------------

router.get('/stats', (_req, res) => {
  const counts = Object.fromEntries(
    db
      .prepare('SELECT status, COUNT(*) AS n FROM orders GROUP BY status')
      .all()
      .map((r) => [r.status, r.n]),
  );
  const revenue = db
    .prepare('SELECT COALESCE(SUM(total), 0) AS sum FROM orders WHERE status IN (?, ?, ?)')
    .get(STATUS.PAID, STATUS.SHIPPED, STATUS.DELIVERED).sum;
  const products = db.prepare("SELECT COUNT(*) AS n FROM products WHERE status = 'active' AND stock > 0").get().n;
  res.json({ counts, revenue, activeProducts: products, chatUnread: sellerUnreadTotal() });
});

// ---------------------------------------------------------------------------
// Orders
// ---------------------------------------------------------------------------

const loadOrder = (req) => getOrderRow(Number(req.params.id), { isAdmin: true });
const respond = async (req, res) => res.json(await serializeOrder(loadOrder(req), { forAdmin: true }));

router.get('/orders', (req, res) => {
  const status = Object.values(STATUS).includes(req.query.status) ? req.query.status : undefined;
  res.json(listOrders({ status }));
});

router.get('/orders/:id', respond);

router.post('/orders/:id/approve', async (req, res) => {
  approvePayment(loadOrder(req));
  await respond(req, res);
});

router.post('/orders/:id/reject', async (req, res) => {
  rejectSlip(loadOrder(req), req.body.reason);
  await respond(req, res);
});

router.post('/orders/:id/ship', async (req, res) => {
  shipOrder(loadOrder(req), req.body);
  await respond(req, res);
});

router.post('/orders/:id/delivered', async (req, res) => {
  markDelivered(loadOrder(req));
  await respond(req, res);
});

router.post('/orders/:id/cancel', async (req, res) => {
  cancelOrder(loadOrder(req), req.body.reason || 'ผู้ขายยกเลิกคำสั่งซื้อ');
  await respond(req, res);
});

// ---------------------------------------------------------------------------
// Products
// ---------------------------------------------------------------------------

function parseProduct(body) {
  const categoryId = Number(body.categoryId) || null;
  if (categoryId && !categoryExists(categoryId)) throw badRequest('หมวดหมู่ไม่ถูกต้อง');
  if (!CONDITIONS.some((c) => c.id === body.condition)) throw badRequest('สภาพสินค้าไม่ถูกต้อง');
  return {
    title: requireText(body.title, 'ชื่อสินค้า', { max: 200 }),
    description: requireText(body.description, 'รายละเอียด', { max: 5000, min: 0 }),
    category_id: categoryId,
    condition: body.condition,
    price: bahtToSatang(body.price, 'ราคา'),
    shipping_fee: bahtToSatang(body.shippingFee || 0, 'ค่าส่ง'),
    stock: toInt(body.stock, 'จำนวนสต็อก', { min: 0, max: 9999 }),
    status: body.status === 'hidden' ? 'hidden' : 'active',
  };
}

function addImages(productId, files = []) {
  const start = db.prepare('SELECT COALESCE(MAX(sort_order), -1) + 1 AS n FROM product_images WHERE product_id = ?').get(productId).n;
  const stmt = db.prepare('INSERT INTO product_images (product_id, path, sort_order) VALUES (?, ?, ?)');
  files.forEach((file, i) => stmt.run(productId, relUploadPath(file), start + i));
}

// ถ้า validate ไม่ผ่าน ต้องลบไฟล์ที่ multer เพิ่งเซฟไว้ทิ้ง
function withUploadCleanup(handler) {
  return async (req, res) => {
    try {
      await handler(req, res);
    } catch (err) {
      for (const file of req.files ?? []) removeUpload(relUploadPath(file));
      throw err;
    }
  };
}

router.get('/products', (req, res) => {
  const { q, category, status } = req.query;
  res.json(
    listProducts({
      includeHidden: true,
      q: typeof q === 'string' ? q.trim().slice(0, 100) : undefined,
      category: category === 'none' ? 'none' : Number(category) || undefined,
      status: ['active', 'hidden', 'soldout'].includes(status) ? status : undefined,
    }),
  );
});

// สลับ แสดง/ซ่อน จากหน้ารายการได้เลย ไม่ต้องเข้าไปแก้ทั้งฟอร์ม
router.patch('/products/:id/status', (req, res) => {
  const id = Number(req.params.id);
  if (!getProduct(id, { includeHidden: true })) throw notFound('ไม่พบสินค้า');
  const status = req.body.status === 'hidden' ? 'hidden' : 'active';
  db.prepare('UPDATE products SET status = ?, updated_at = ? WHERE id = ?').run(status, nowIso(), id);
  res.json(getProduct(id, { includeHidden: true }));
});

router.get('/products/:id', (req, res) => {
  const product = getProduct(Number(req.params.id), { includeHidden: true });
  if (!product) throw notFound('ไม่พบสินค้า');
  res.json(product);
});

router.post(
  '/products',
  productImages,
  withUploadCleanup(async (req, res) => {
    // ผู้ที่ลงขายคือผู้ขายของสินค้าชิ้นนี้
    const data = { ...parseProduct(req.body), seller_id: req.userId };
    await ensureSellerProfile(req.userId);
    const id = tx(() => {
      const cols = Object.keys(data);
      const { lastInsertRowid } = db
        .prepare(`INSERT INTO products (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`)
        .run(...Object.values(data));
      addImages(Number(lastInsertRowid), req.files);
      return Number(lastInsertRowid);
    });
    res.status(201).json(getProduct(id, { includeHidden: true }));
  }),
);

router.put(
  '/products/:id',
  productImages,
  withUploadCleanup((req, res) => {
    const id = Number(req.params.id);
    if (!getProduct(id, { includeHidden: true })) throw notFound('ไม่พบสินค้า');
    const data = parseProduct(req.body);
    const removeIds = String(req.body.removeImageIds || '')
      .split(',')
      .map(Number)
      .filter(Boolean);

    const removed = tx(() => {
      const sets = Object.keys(data).map((c) => `${c} = ?`);
      db.prepare(`UPDATE products SET ${sets.join(', ')}, updated_at = ? WHERE id = ?`).run(
        ...Object.values(data),
        nowIso(),
        id,
      );
      const paths = removeIds
        .map((imgId) => db.prepare('SELECT path FROM product_images WHERE id = ? AND product_id = ?').get(imgId, id))
        .filter(Boolean)
        .map((r) => r.path);
      for (const imgId of removeIds) db.prepare('DELETE FROM product_images WHERE id = ? AND product_id = ?').run(imgId, id);
      addImages(id, req.files);
      return paths;
    });
    removed.forEach(removeUpload);
    res.json(getProduct(id, { includeHidden: true }));
  }),
);

router.delete('/products/:id', (req, res) => {
  const id = Number(req.params.id);
  const product = getProduct(id, { includeHidden: true });
  if (!product) throw notFound('ไม่พบสินค้า');

  // สินค้าที่เคยถูกสั่งซื้อแล้ว แค่ซ่อนไว้ เพื่อให้ประวัติออเดอร์ยังมีรูปแสดง
  const used = db.prepare('SELECT 1 FROM order_items WHERE product_id = ? LIMIT 1').get(id);
  if (used) {
    db.prepare("UPDATE products SET status = 'hidden', updated_at = ? WHERE id = ?").run(nowIso(), id);
    return res.json({ hidden: true });
  }
  const paths = db.prepare('SELECT path FROM product_images WHERE product_id = ?').all(id).map((r) => r.path);
  db.prepare('DELETE FROM products WHERE id = ?').run(id);
  paths.forEach(removeUpload);
  res.json({ deleted: true });
});

export default router;

// ---------------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------------

function parseCategoryName(body, exceptId = 0) {
  const name = requireText(body.name, 'ชื่อหมวดหมู่', { max: 50 });
  const dup = db.prepare('SELECT 1 FROM categories WHERE name = ? AND id != ?').get(name, exceptId);
  if (dup) throw badRequest('มีหมวดหมู่ชื่อนี้อยู่แล้ว');
  return name;
}

router.get('/categories', (_req, res) => {
  res.json(listCategories({ withCounts: true }));
});

router.post('/categories', (req, res) => {
  const name = parseCategoryName(req.body);
  const next = db.prepare('SELECT COALESCE(MAX(sort_order), -1) + 1 AS n FROM categories').get().n;
  db.prepare('INSERT INTO categories (name, sort_order) VALUES (?, ?)').run(name, next);
  res.status(201).json(listCategories({ withCounts: true }));
});

router.put('/categories/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!categoryExists(id)) throw notFound('ไม่พบหมวดหมู่');
  db.prepare('UPDATE categories SET name = ? WHERE id = ?').run(parseCategoryName(req.body, id), id);
  res.json(listCategories({ withCounts: true }));
});

// รับลำดับใหม่ทั้งหมดเป็น array ของ id
router.put('/categories-order', (req, res) => {
  const ids = Array.isArray(req.body.ids) ? req.body.ids.map(Number) : [];
  tx(() => {
    const stmt = db.prepare('UPDATE categories SET sort_order = ? WHERE id = ?');
    ids.forEach((id, i) => stmt.run(i, id));
  });
  res.json(listCategories({ withCounts: true }));
});

// ลบหมวด → สินค้าในหมวดนั้นจะกลายเป็น "ไม่มีหมวด" (ไม่ถูกลบ)
router.delete('/categories/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!categoryExists(id)) throw notFound('ไม่พบหมวดหมู่');
  db.prepare('DELETE FROM categories WHERE id = ?').run(id);
  res.json(listCategories({ withCounts: true }));
});

// ---------------------------------------------------------------------------
// โปรไฟล์ผู้ขายของตัวเอง (แสดงในหน้าสินค้า)
// ---------------------------------------------------------------------------

router.get('/profile', async (req, res) => {
  res.json(await getOwnProfile(req.userId));
});

router.put('/profile', avatarImage, async (req, res) => {
  try {
    res.json(await updateOwnProfile(req.userId, req.body, req.file ? relUploadPath(req.file) : null));
  } catch (err) {
    if (req.file) removeUpload(relUploadPath(req.file));
    throw err;
  }
});

// ---------------------------------------------------------------------------
// สำรองข้อมูล: ดาวน์โหลดฐานข้อมูล + รูป + กุญแจ push เป็นไฟล์เดียว
// ---------------------------------------------------------------------------

router.get('/backup', (_req, res) => {
  const { stream, filename, cleanup } = createFullBackup();
  res.setHeader('Content-Type', 'application/gzip');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.on('close', cleanup);
  stream.on('error', (err) => {
    console.error('สร้างไฟล์สำรองไม่สำเร็จ', err);
    res.destroy(err);
  });
  stream.pipe(res);
});
