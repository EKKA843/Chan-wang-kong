import { Link } from 'react-router';
import ProductImage from '../components/ProductImage.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import Alert, { EmptyState } from '../components/ui/Alert.jsx';
import Button from '../components/ui/Button.jsx';
import { PageLoader } from '../components/ui/Spinner.jsx';
import { useFetch } from '../lib/api.js';
import { formatDate, formatTHB } from '../lib/format.js';

export default function Orders() {
  const { data: orders, loading, error } = useFetch('/orders');

  if (loading) return <PageLoader />;
  if (error) return <Alert tone="error">{error.message}</Alert>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold">ออเดอร์ของฉัน</h1>
        <Button to="/addresses" variant="secondary" size="sm">
          ที่อยู่ของฉัน
        </Button>
      </div>
      {orders.length === 0 ? (
        <EmptyState title="ยังไม่มีคำสั่งซื้อ" action={<Button to="/">ไปเลือกสินค้า</Button>} />
      ) : (
        <ul className="space-y-3">
          {orders.map((o) => (
            <li key={o.id}>
              <Link to={`/orders/${o.id}`} className="card flex items-center gap-4 p-3 transition hover:shadow-hard">
                <div className="size-16 shrink-0 overflow-hidden rounded-lg border-2 border-ink">
                  <ProductImage src={o.itemImage} alt="" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm text-ink">{o.code}</span>
                    <StatusBadge status={o.status} />
                  </div>
                  <p className="mt-1 line-clamp-1 text-sm">
                    {o.itemTitle}
                    {o.itemCount > 1 && <span className="text-muted"> และอีก {o.itemCount - 1} รายการ</span>}
                  </p>
                  <p className="text-xs text-muted">{formatDate(o.createdAt)}</p>
                </div>
                <span className="font-display text-lg font-bold text-ink">{formatTHB(o.total)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
