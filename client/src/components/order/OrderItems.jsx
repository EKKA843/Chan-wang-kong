import { formatPhone, formatTHB, fullAddress } from '../../lib/format.js';
import ProductImage from '../ProductImage.jsx';

export function OrderItems({ order }) {
  return (
    <div className="card p-5">
      <h2 className="mb-3 text-lg font-semibold">รายการสินค้า</h2>
      <ul className="divide-y divide-line">
        {order.items.map((item) => (
          <li key={item.id} className="flex items-center gap-3 py-3 first:pt-0">
            <div className="size-14 shrink-0 overflow-hidden rounded-lg border-2 border-ink">
              <ProductImage src={item.image} alt={item.title} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 text-sm font-medium text-ink">{item.title}</p>
              <p className="text-xs text-muted">
                {formatTHB(item.price)} × {item.quantity}
              </p>
            </div>
            <span className="text-sm font-semibold text-ink">{formatTHB(item.price * item.quantity)}</span>
          </li>
        ))}
      </ul>
      <dl className="mt-3 space-y-1 border-t-2 border-dashed border-ink pt-3 text-sm">
        <div className="flex justify-between">
          <dt>ค่าสินค้า</dt>
          <dd>{formatTHB(order.subtotal)}</dd>
        </div>
        <div className="flex justify-between">
          <dt>ค่าจัดส่ง</dt>
          <dd>{order.shippingFee > 0 ? formatTHB(order.shippingFee) : 'ฟรี'}</dd>
        </div>
        <div className="flex justify-between pt-1 font-semibold text-ink">
          <dt>รวมทั้งหมด</dt>
          <dd className="font-display text-lg">{formatTHB(order.total)}</dd>
        </div>
      </dl>
    </div>
  );
}

export function ShippingAddress({ order, children }) {
  return (
    <div className="card p-5">
      <h2 className="mb-3 text-lg font-semibold">จัดส่งถึง</h2>
      <p className="font-medium text-ink">
        {order.shipName} · {formatPhone(order.shipPhone)}
      </p>
      <p className="text-sm">{fullAddress(order)}</p>
      {order.note && (
        <p className="mt-3 rounded-lg bg-bg px-3 py-2 text-sm">
          <span className="font-medium text-ink">หมายเหตุ:</span> {order.note}
        </p>
      )}
      {children}
    </div>
  );
}
