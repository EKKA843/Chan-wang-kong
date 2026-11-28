import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { create } from 'tar';
import { config } from '../config.js';
import { db } from '../db/index.js';

/**
 * สำรองข้อมูล 2 แบบ
 * 1) อัตโนมัติวันละครั้ง: สำเนาฐานข้อมูลเก็บไว้ในโฟลเดอร์ backups (เก็บ 7 ไฟล์ล่าสุด)
 *    ช่วยกู้กรณีข้อมูลถูกลบ/แก้ผิด แต่ถ้าดิสก์ทั้งก้อนหาย สำเนานี้ก็หายด้วย
 * 2) ดาวน์โหลดจากหลังร้าน: ฐานข้อมูล + รูปทั้งหมด + กุญแจ push เป็นไฟล์ .tar.gz
 *    เก็บไว้ในเครื่องตัวเองเป็นระยะ = ปลอดภัยที่สุด
 */

const KEEP = 7;
const DAY = 24 * 60 * 60_000;

const stamp = () => new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);

/** สำเนาฐานข้อมูลแบบปลอดภัยขณะเว็บยังทำงานอยู่ (VACUUM INTO ได้ไฟล์ที่สมบูรณ์เสมอ) */
function snapshotTo(file) {
  fs.rmSync(file, { force: true });
  db.prepare('VACUUM INTO ?').run(file);
}

function listSnapshots() {
  if (!fs.existsSync(config.paths.backups)) return [];
  return fs
    .readdirSync(config.paths.backups)
    .filter((f) => /^shop-.*\.db$/.test(f))
    .sort();
}

export function dailySnapshot() {
  fs.mkdirSync(config.paths.backups, { recursive: true });
  const latest = listSnapshots().at(-1);
  const latestTime = latest ? fs.statSync(path.join(config.paths.backups, latest)).mtimeMs : 0;
  if (Date.now() - latestTime < DAY) return;

  snapshotTo(path.join(config.paths.backups, `shop-${stamp()}.db`));
  for (const old of listSnapshots().slice(0, -KEEP)) fs.rmSync(path.join(config.paths.backups, old), { force: true });
}

export function startDailyBackups() {
  const run = () => {
    try {
      dailySnapshot();
    } catch (err) {
      console.error('สำรองฐานข้อมูลอัตโนมัติไม่สำเร็จ', err);
    }
  };
  run();
  setInterval(run, 60 * 60_000); // เช็คทุกชั่วโมง ถ้าครบ 24 ชม. ค่อยสำรอง
}

/** ไฟล์สำรองทั้งหมด (ฐานข้อมูล + รูป + กุญแจ push) — คืนค่า { stream, filename, cleanup } */
export function createFullBackup() {
  const work = path.join(config.paths.backups, `.download-${stamp()}`);
  fs.mkdirSync(work, { recursive: true });
  snapshotTo(path.join(work, 'shop.db'));

  const vapid = path.join(config.paths.data, 'vapid.json');
  if (fs.existsSync(vapid)) fs.copyFileSync(vapid, path.join(work, 'vapid.json'));

  // คัดลอกรูปมาไว้โฟลเดอร์เดียวกัน ไฟล์ในชุดสำรองจะได้มีโครงสร้างเดียวกับตอนใช้งาน (shop.db, vapid.json, uploads/)
  if (fs.existsSync(config.paths.uploads)) fs.cpSync(config.paths.uploads, path.join(work, 'uploads'), { recursive: true });

  // tar v8 คืน web ReadableStream → แปลงเป็น Node stream เพื่อ pipe ลง response
  const stream = Readable.fromWeb(create({ gzip: true, cwd: work, portable: true }, fs.readdirSync(work)));

  return {
    stream,
    filename: `chanwangkong-backup-${stamp()}.tar.gz`,
    cleanup: () => fs.rmSync(work, { recursive: true, force: true }),
  };
}
