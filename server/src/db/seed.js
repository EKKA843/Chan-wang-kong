import { db } from './index.js';

const count = db.prepare('SELECT COUNT(*) AS n FROM products').get().n;
if (count > 0) {
  console.log(`มีสินค้าอยู่แล้ว ${count} รายการ — ข้ามการ seed`);
  process.exit(0);
}

const categoryId = Object.fromEntries(
  [
    ['book', 'หนังสือ'],
    ['model', 'โมเดล / ฟิกเกอร์'],
  ].map(([slug, name]) => [slug, db.prepare('SELECT id FROM categories WHERE name = ?').get(name)?.id ?? null]),
);

const stmt = db.prepare(`
  INSERT INTO products (title, description, category_id, condition, price, shipping_fee, stock)
  VALUES (?, ?, ?, ?, ?, ?, ?)
`);
const insert = { run: (title, desc, slug, ...rest) => stmt.run(title, desc, categoryId[slug], ...rest) };

const products = [
  ['Sapiens: A Brief History of Humankind', 'ปกอ่อน ภาษาอังกฤษ อ่านจบรอบเดียว ไม่มีรอยขีดเขียน มุมปกมีรอยถลอกเล็กน้อย', 'book', 'like_new', 32000, 4000, 1],
  ['ฮาร์รี่ พอตเตอร์ เล่ม 1–3 (ฉบับพิมพ์เก่า)', 'ขายยกชุด 3 เล่ม กระดาษเหลืองตามเวลา สันไม่หัก', 'book', 'good', 45000, 6000, 1],
  ['Gundam RX-78-2 MG 1/100 (ประกอบแล้ว)', 'ประกอบเสร็จ ทำสีเฉพาะจุด ไม่มีกล่อง ชิ้นส่วนครบ', 'model', 'good', 120000, 8000, 1],
  ['ฟิกเกอร์ Nendoroid (กล่องยังไม่แกะ)', 'ของแท้ กล่องซีลเดิม เก็บในตู้ไม่โดนแดด', 'model', 'new', 159000, 6000, 1],
  ['Atomic Habits (ฉบับภาษาไทย)', 'มีไฮไลต์บางหน้า ด้วยดินสอ', 'book', 'fair', 15000, 4000, 2],
  ['ชุดโมเดลรถ Tamiya 1/24 (ยังไม่ประกอบ)', 'กล่องบุบเล็กน้อย พาร์ทข้างในครบ ยังอยู่ในถุง', 'model', 'like_new', 89000, 8000, 1],
];

for (const p of products) insert.run(...p);
console.log(`เพิ่มสินค้าตัวอย่าง ${products.length} รายการแล้ว`);
