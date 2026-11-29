// อัปเกรดฐานข้อมูลให้ตรงกับ schema.sql ปัจจุบัน — เก็บเวอร์ชันไว้ใน PRAGMA user_version
// รันทุกครั้งที่เปิด server ขั้นที่ทำไปแล้วจะถูกข้าม

const DEFAULT_CATEGORIES = [
  { slug: 'book', name: 'หนังสือ' },
  { slug: 'model', name: 'โมเดล / ฟิกเกอร์' },
  { slug: 'other', name: 'อื่นๆ' },
];

const columns = (db, table) =>
  db
    .prepare(`PRAGMA table_info(${table})`)
    .all()
    .map((c) => c.name);

export function seedDefaultCategories(db) {
  const insert = db.prepare('INSERT OR IGNORE INTO categories (name, sort_order) VALUES (?, ?)');
  DEFAULT_CATEGORIES.forEach(({ name }, i) => insert.run(name, i));
}

const MIGRATIONS = [
  // 1: หมวดหมู่จากค่าตายตัว (products.category) → ตาราง categories ที่ผู้ขายแก้เองได้
  (db) => {
    const cols = columns(db, 'products');
    seedDefaultCategories(db);
    if (cols.includes('category')) {
      db.exec('ALTER TABLE products ADD COLUMN category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL');
      const find = db.prepare('SELECT id FROM categories WHERE name = ?');
      const assign = db.prepare('UPDATE products SET category_id = ? WHERE category = ?');
      for (const { slug, name } of DEFAULT_CATEGORIES) assign.run(find.get(name).id, slug);
      db.exec('ALTER TABLE products DROP COLUMN category');
    }
  },
  // 2: สินค้าผูกกับผู้ขาย (Clerk user id) เพื่อรองรับผู้ขายหลายคน — สินค้าเดิมถูกเติมผู้ขายตอนเปิด server
  (db) => {
    if (!columns(db, 'products').includes('seller_id')) db.exec('ALTER TABLE products ADD COLUMN seller_id TEXT');
  },
  // 3: ลบแชท — ยกเลิกส่งข้อความ (ลบทั้งสองฝั่ง) และลบประวัติแชทเฉพาะฝั่งตัวเอง
  (db) => {
    if (!columns(db, 'messages').includes('deleted_at')) db.exec('ALTER TABLE messages ADD COLUMN deleted_at TEXT');
    const conv = columns(db, 'conversations');
    if (!conv.includes('buyer_cleared_at')) db.exec('ALTER TABLE conversations ADD COLUMN buyer_cleared_at TEXT');
    if (!conv.includes('seller_cleared_at')) db.exec('ALTER TABLE conversations ADD COLUMN seller_cleared_at TEXT');
  },
];

export function migrate(db, tx) {
  const current = db.prepare('PRAGMA user_version').get().user_version;
  MIGRATIONS.slice(current).forEach((run, i) =>
    tx(() => {
      run(db);
      db.exec(`PRAGMA user_version = ${current + i + 1}`);
    }),
  );
  db.exec('CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id)');
  db.exec('CREATE INDEX IF NOT EXISTS idx_products_seller ON products(seller_id)');
}
