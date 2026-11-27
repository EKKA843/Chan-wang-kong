import { badRequest } from './http.js';

export const nowIso = () => new Date().toISOString();

/** "1,250.50" → 125050 (สตางค์) */
export function bahtToSatang(value, field = 'ราคา') {
  const n = Number(String(value ?? '').replace(/,/g, ''));
  if (!Number.isFinite(n) || n < 0) throw badRequest(`${field}ไม่ถูกต้อง`);
  return Math.round(n * 100);
}

/** snake_case row → camelCase object */
export function camel(row) {
  if (!row) return row;
  const out = {};
  for (const [key, value] of Object.entries(row)) {
    out[key.replace(/_([a-z])/g, (_, c) => c.toUpperCase())] = value;
  }
  return out;
}

export function requireText(value, label, { max = 500, min = 1 } = {}) {
  const text = String(value ?? '').trim();
  if (text.length < min) throw badRequest(`กรุณากรอก${label}`);
  if (text.length > max) throw badRequest(`${label}ยาวเกินไป`);
  return text;
}

export function toInt(value, label, { min = 0, max = Number.MAX_SAFE_INTEGER } = {}) {
  const n = Number(value);
  if (!Number.isInteger(n) || n < min || n > max) throw badRequest(`${label}ไม่ถูกต้อง`);
  return n;
}
