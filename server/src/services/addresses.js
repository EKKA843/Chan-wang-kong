import { db, tx } from '../db/index.js';
import { parseAddress } from '../utils/address.js';
import { camel, nowIso, requireText } from '../utils/format.js';
import { badRequest, notFound } from '../utils/http.js';

const MAX_ADDRESSES = 10;

const serialize = (row) => {
  const a = camel(row);
  delete a.userId;
  return { ...a, isDefault: !!a.isDefault };
};

export function listAddresses(userId) {
  return db
    .prepare('SELECT * FROM addresses WHERE user_id = ? ORDER BY is_default DESC, updated_at DESC')
    .all(userId)
    .map(serialize);
}

function getRow(userId, id) {
  const row = db.prepare('SELECT * FROM addresses WHERE id = ? AND user_id = ?').get(id, userId);
  if (!row) throw notFound('ไม่พบที่อยู่');
  return row;
}

function parse(body) {
  return { ...parseAddress(body), label: requireText(body.label, 'ชื่อเรียก', { max: 40, min: 0 }) };
}

function makeDefault(userId, id) {
  db.prepare('UPDATE addresses SET is_default = (id = ?) WHERE user_id = ?').run(id, userId);
}

export function createAddress(userId, body) {
  const data = parse(body);
  return tx(() => {
    const count = db.prepare('SELECT COUNT(*) AS n FROM addresses WHERE user_id = ?').get(userId).n;
    if (count >= MAX_ADDRESSES) throw badRequest(`บันทึกที่อยู่ได้สูงสุด ${MAX_ADDRESSES} รายการ`);

    const now = nowIso();
    const { lastInsertRowid } = db
      .prepare(
        `INSERT INTO addresses (user_id, label, name, phone, address, subdistrict, district, province, postcode, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(userId, data.label, data.name, data.phone, data.address, data.subdistrict, data.district, data.province, data.postcode, now, now);
    const id = Number(lastInsertRowid);
    // ที่อยู่แรกเป็นค่าเริ่มต้นเสมอ
    if (count === 0 || body.isDefault) makeDefault(userId, id);
    return serialize(getRow(userId, id));
  });
}

export function updateAddress(userId, id, body) {
  getRow(userId, id);
  const data = parse(body);
  return tx(() => {
    db.prepare(
      `UPDATE addresses SET label = ?, name = ?, phone = ?, address = ?, subdistrict = ?, district = ?,
              province = ?, postcode = ?, updated_at = ? WHERE id = ?`,
    ).run(data.label, data.name, data.phone, data.address, data.subdistrict, data.district, data.province, data.postcode, nowIso(), id);
    if (body.isDefault) makeDefault(userId, id);
    return serialize(getRow(userId, id));
  });
}

export function setDefaultAddress(userId, id) {
  getRow(userId, id);
  makeDefault(userId, id);
}

export function deleteAddress(userId, id) {
  const row = getRow(userId, id);
  tx(() => {
    db.prepare('DELETE FROM addresses WHERE id = ?').run(id);
    // ลบอันที่เป็นค่าเริ่มต้น → ยกให้อันล่าสุดแทน
    if (row.is_default) {
      const next = db.prepare('SELECT id FROM addresses WHERE user_id = ? ORDER BY updated_at DESC LIMIT 1').get(userId);
      if (next) makeDefault(userId, next.id);
    }
  });
}
