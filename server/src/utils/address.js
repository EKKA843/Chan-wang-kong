import { requireText } from './format.js';
import { badRequest } from './http.js';

/** ตรวจและทำความสะอาดข้อมูลที่อยู่ — ใช้ทั้งสมุดที่อยู่และตอนสร้างออเดอร์ */
export function parseAddress(s = {}) {
  const phone = String(s.phone ?? '').replace(/[^0-9]/g, '');
  if (!/^0\d{8,9}$/.test(phone)) throw badRequest('เบอร์โทรไม่ถูกต้อง');
  const postcode = String(s.postcode ?? '').trim();
  if (!/^\d{5}$/.test(postcode)) throw badRequest('รหัสไปรษณีย์ต้องเป็นตัวเลข 5 หลัก');

  return {
    name: requireText(s.name, 'ชื่อผู้รับ', { max: 100 }),
    phone,
    address: requireText(s.address, 'ที่อยู่', { max: 300 }),
    subdistrict: requireText(s.subdistrict, 'ตำบล/แขวง', { max: 100 }),
    district: requireText(s.district, 'อำเภอ/เขต', { max: 100 }),
    province: requireText(s.province, 'จังหวัด', { max: 100 }),
    postcode,
  };
}
