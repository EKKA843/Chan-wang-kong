export const ORDER_STATUS = {
  pending_payment: { label: 'รอชำระเงิน', tone: 'accent' },
  verifying: { label: 'รอตรวจสอบสลิป', tone: 'warn' },
  paid: { label: 'รอจัดส่ง', tone: 'ink' },
  shipped: { label: 'กำลังจัดส่ง', tone: 'blue' },
  delivered: { label: 'ได้รับแล้ว', tone: 'green' },
  cancelled: { label: 'ยกเลิก', tone: 'pink' },
};

// ขั้นตอนที่แสดงเป็น progress ให้ผู้ซื้อดู
export const ORDER_STEPS = [
  { key: 'placed', label: 'สั่งซื้อ', done: () => true },
  { key: 'paid', label: 'ชำระเงิน', done: (s) => ['paid', 'shipped', 'delivered'].includes(s) },
  { key: 'shipped', label: 'จัดส่ง', done: (s) => ['shipped', 'delivered'].includes(s) },
  { key: 'delivered', label: 'ได้รับสินค้า', done: (s) => s === 'delivered' },
];
