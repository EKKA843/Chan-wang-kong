import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { config } from '../config.js';
import { db } from '../db/index.js';

// ไม่ให้ sharp ค้างไฟล์ไว้ในแคช (ต้องลบไฟล์ต้นฉบับทันทีหลังย่อ)
sharp.cache(false);

// ขนาดด้านยาวสุด / คุณภาพ WebP ของรูปแต่ละแบบ
export const SHRINK = {
  photo: { max: 1600, quality: 82 }, // รูปสินค้า, รูปในแชท
  slip: { max: 2000, quality: 88 }, // สลิป: ต้องอ่านตัวเลขได้ชัด
  avatar: { max: 512, quality: 85 },
};

/**
 * ย่อรูปเป็น WebP แล้วลบไฟล์ต้นฉบับ — คืน path ของไฟล์ใหม่
 * rotate() = หมุนตาม EXIF ของมือถือ / sharp ไม่คัดลอก EXIF (รวมพิกัด GPS) ไปไฟล์ใหม่
 */
export async function shrinkImage(src, { max, quality }) {
  const out = src.replace(/\.[^.]+$/, '') + '.webp';
  const buf = await sharp(src, { failOn: 'error' })
    .rotate()
    .resize({ width: max, height: max, fit: 'inside', withoutEnlargement: true })
    .webp({ quality })
    .toBuffer();
  fs.writeFileSync(out, buf);
  if (out !== src) fs.rmSync(src, { force: true });
  return out;
}

// ---------------------------------------------------------------------------
// ย่อรูปที่อัปโหลดไว้ก่อนมีระบบนี้ (ทำตอนเปิด server ครั้งแรก รูปที่ย่อแล้วจะเป็น .webp และถูกข้าม)
// ---------------------------------------------------------------------------

const LEGACY = [
  { table: 'product_images', column: 'path', preset: SHRINK.photo },
  { table: 'messages', column: 'image_path', preset: SHRINK.photo },
  { table: 'orders', column: 'slip_path', preset: SHRINK.slip },
  { table: 'seller_profiles', column: 'avatar_path', preset: SHRINK.avatar },
];

const toRel = (abs) => path.relative(config.paths.uploads, abs).split(path.sep).join('/');

export async function shrinkExistingImages() {
  let done = 0;
  let saved = 0;
  for (const { table, column, preset } of LEGACY) {
    const rows = db
      .prepare(`SELECT rowid AS id, ${column} AS rel FROM ${table} WHERE ${column} IS NOT NULL AND ${column} NOT LIKE '%.webp'`)
      .all();
    for (const { id, rel } of rows) {
      const src = path.join(config.paths.uploads, rel);
      if (!fs.existsSync(src)) continue;
      try {
        const before = fs.statSync(src).size;
        // ย่อจากสำเนา → ถ้าอัปเดต DB ไม่สำเร็จ ไฟล์เดิมยังอยู่ครบ
        const copy = `${src}.tmp`;
        fs.copyFileSync(src, copy);
        const out = await shrinkImage(copy, preset);
        const finalPath = src.replace(/\.[^.]+$/, '') + '.webp';
        fs.renameSync(out, finalPath);
        db.prepare(`UPDATE ${table} SET ${column} = ? WHERE rowid = ?`).run(toRel(finalPath), id);
        fs.rmSync(src, { force: true });
        done += 1;
        saved += before - fs.statSync(finalPath).size;
      } catch (err) {
        console.error(`ย่อรูปเก่าไม่สำเร็จ: ${rel}`, err.message);
      }
    }
  }
  if (done) console.log(`ย่อรูปเก่าแล้ว ${done} รูป ประหยัดพื้นที่ ${(saved / 1024 / 1024).toFixed(1)} MB`);
}
