export class HttpError extends Error {
  /** extra: ข้อมูลเพิ่มที่ส่งกลับไปพร้อม error เช่น { code, orderId } ให้หน้าเว็บใช้ต่อ */
  constructor(status, message, extra) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

export const badRequest = (msg) => new HttpError(400, msg);
export const notFound = (msg = 'ไม่พบข้อมูล') => new HttpError(404, msg);
export const forbidden = (msg = 'ไม่มีสิทธิ์ทำรายการนี้') => new HttpError(403, msg);
