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

export const productImages = imageUploader('products').array('images', 8);
export const slipImage = imageUploader('slips').single('slip');
export const chatImage = imageUploader('chat').single('image');
export const avatarImage = imageUploader('avatars').single('avatar');

/** path ที่เก็บใน DB เป็น relative เช่น "products/123.jpg" */
export const relUploadPath = (file) => path.relative(config.paths.uploads, file.path).split(path.sep).join('/');
export const absUploadPath = (rel) => path.join(config.paths.uploads, rel);

export function removeUpload(rel) {
  if (!rel) return;
  fs.rm(absUploadPath(rel), { force: true }, () => {});
}
