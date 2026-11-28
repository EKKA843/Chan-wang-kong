import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { config } from '../config.js';
import { badRequest } from '../utils/http.js';

const IMAGE_TYPES = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };

function imageUploader(folder) {
  const dir = path.join(config.paths.uploads, folder);
  fs.mkdirSync(dir, { recursive: true });

  return multer({
    storage: multer.diskStorage({
      destination: dir,
      filename: (_req, file, cb) =>
        cb(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${IMAGE_TYPES[file.mimetype]}`),
    }),
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (_req, file, cb) =>
      IMAGE_TYPES[file.mimetype]
        ? cb(null, true)
        : cb(badRequest('รองรับเฉพาะไฟล์รูป JPG, PNG หรือ WEBP')),
  });
}

// "ลายเซ็น" ไบต์แรกของไฟล์รูปแต่ละชนิด — ชนิดไฟล์ที่เบราว์เซอร์บอกมาปลอมได้ จึงต้องเช็คเนื้อไฟล์จริงด้วย
const SIGNATURES = {
  'image/jpeg': (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  'image/png': (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  'image/webp': (b) => b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP',
};

function isRealImage(file) {
  const head = Buffer.alloc(12);
  const fd = fs.openSync(file.path, 'r');
  try {
    fs.readSync(fd, head, 0, 12, 0);
  } finally {
    fs.closeSync(fd);
  }
  return SIGNATURES[file.mimetype]?.(head) ?? false;
}

/** หลัง multer บันทึกไฟล์: ถ้ามีไฟล์ไหนไม่ใช่รูปจริง ลบทิ้งทั้งหมดแล้วปฏิเสธคำขอ */
function verifyImages(req, _res, next) {
  const files = req.files ?? (req.file ? [req.file] : []);
  if (files.every(isRealImage)) return next();
  // ลบแบบรอให้เสร็จ เพื่อให้แน่ใจว่าไม่มีไฟล์แปลกปลอมค้างอยู่ในโฟลเดอร์ uploads
  for (const f of files) fs.rmSync(f.path, { force: true });
  next(badRequest('ไฟล์ไม่ใช่รูปภาพที่ถูกต้อง'));
}

// ใช้เป็น middleware ได้ตามปกติ (array ของ middleware)
export const productImages = [imageUploader('products').array('images', 8), verifyImages];
export const slipImage = [imageUploader('slips').single('slip'), verifyImages];
export const chatImage = [imageUploader('chat').single('image'), verifyImages];
export const avatarImage = [imageUploader('avatars').single('avatar'), verifyImages];

/** path ที่เก็บใน DB เป็น relative เช่น "products/123.jpg" */
export const relUploadPath = (file) => path.relative(config.paths.uploads, file.path).split(path.sep).join('/');
export const absUploadPath = (rel) => path.join(config.paths.uploads, rel);

export function removeUpload(rel) {
  if (!rel) return;
  fs.rm(absUploadPath(rel), { force: true }, () => {});
}
