import { formatTHB } from '../lib/format.js';

export default function OrderSummary({ subtotal, shippingFee, total, children }) {
  return (
    <div className="card-shadow space-y-3 p-5">
      <h2 className="text-lg font-semibold">สรุปยอด</h2>
      <dl className="space-y-1.5 text-sm">
        <div className="flex justify-between">
          <dt>ค่าสินค้า</dt>
          <dd>{formatTHB(subtotal)}</dd>
        </div>
        <div className="flex justify-between">
          <dt>ค่าจัดส่ง</dt>
          <dd>{shippingFee > 0 ? formatTHB(shippingFee) : 'ฟรี'}</dd>
        </div>
      </dl>
      <div className="flex items-baseline justify-between border-t-2 border-dashed border-ink pt-3">
        <span className="font-semibold text-ink">ยอดที่ต้องโอน</span>
        <span className="font-display text-2xl font-bold text-ink">{formatTHB(total)}</span>
      </div>
      {children}
    </div>
  );
}
