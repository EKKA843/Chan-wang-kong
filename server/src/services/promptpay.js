import generatePayload from 'promptpay-qr';
import QRCode from 'qrcode';
import { config } from '../config.js';

/**
 * สร้าง QR พร้อมเพย์แบบระบุยอดเงิน (Thai QR Payment / EMVCo)
 * ลูกค้าสแกนด้วยแอปธนาคารไหนก็ได้ ยอดจะถูกกรอกให้อัตโนมัติ
 */
export async function createPromptPayQR(amountSatang) {
  const { id, name } = config.promptpay;
  if (!id) return null;

  const payload = generatePayload(id, { amount: amountSatang / 100 });
  const qr = await QRCode.toDataURL(payload, { margin: 1, width: 360, errorCorrectionLevel: 'M' });

  return { qr, accountName: name, accountId: mask(id), amount: amountSatang };
}

// 0812345678 → 081-XXX-5678 / บัตร ปชช. → X-XXXX-XXXXX-12-3
function mask(id) {
  if (id.length === 10) return `${id.slice(0, 3)}-XXX-${id.slice(6)}`;
  return `X-XXXX-XXXXX-${id.slice(10, 12)}-${id.slice(12)}`;
}
