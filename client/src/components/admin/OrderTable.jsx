import { useNavigate } from 'react-router';
import { formatDate, formatTHB } from '../../lib/format.js';
import StatusBadge from '../StatusBadge.jsx';
import { EmptyState } from '../ui/Alert.jsx';

export default function OrderTable({ orders, empty = 'ไม่มีคำสั่งซื้อ' }) {
  const navigate = useNavigate();
  if (!orders.length) return <EmptyState title={empty} />;

  return (
    <div className="card overflow-x-auto">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead className="border-b-2 border-ink bg-bg font-display text-ink">
          <tr>
            <th className="px-4 py-3 font-semibold">ออเดอร์</th>
            <th className="px-4 py-3 font-semibold">ผู้รับ</th>
            <th className="px-4 py-3 font-semibold">สินค้า</th>
            <th className="px-4 py-3 text-right font-semibold">ยอด</th>
            <th className="px-4 py-3 font-semibold">สถานะ</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {orders.map((o) => (
            <tr key={o.id} onClick={() => navigate(`/admin/orders/${o.id}`)} className="cursor-pointer hover:bg-accent/10">
              <td className="px-4 py-3">
                <p className="font-mono text-ink">{o.code}</p>
                <p className="text-xs text-muted">{formatDate(o.createdAt)}</p>
              </td>
              <td className="px-4 py-3">
                <p className="text-ink">{o.shipName}</p>
                <p className="text-xs text-muted">{o.customerEmail}</p>
              </td>
              <td className="max-w-56 px-4 py-3">
                <p className="line-clamp-1">{o.itemTitle}</p>
                {o.itemCount > 1 && <p className="text-xs text-muted">+{o.itemCount - 1} รายการ</p>}
              </td>
              <td className="px-4 py-3 text-right font-semibold text-ink">{formatTHB(o.total)}</td>
              <td className="px-4 py-3">
                <StatusBadge status={o.status} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
