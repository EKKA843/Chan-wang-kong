import { EventEmitter } from 'node:events';

/**
 * ช่องทางกระจายเหตุการณ์ภายใน server เช่น ออเดอร์เปลี่ยนสถานะ / มีข้อความแชท
 * ฝั่งที่เกิดเหตุการณ์ไม่ต้องรู้ว่าใครฟังอยู่ (แจ้งเตือน, อีเมล ฯลฯ)
 */
export const events = new EventEmitter();
