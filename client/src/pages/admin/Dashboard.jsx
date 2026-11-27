import { Link } from 'react-router';
import OrderTable from '../../components/admin/OrderTable.jsx';
import Alert from '../../components/ui/Alert.jsx';
import { PageLoader } from '../../components/ui/Spinner.jsx';
import { useFetch } from '../../lib/api.js';
import { formatTHB } from '../../lib/format.js';

export default function Dashboard() {
  const stats = useFetch('/admin/stats');
  const verifying = useFetch('/admin/orders?status=verifying');
  const toShip = useFetch('/admin/orders?status=paid');

  if (stats.loading) return <PageLoader />;
  if (stats.error) return <Alert tone="error">{stats.error.message}</Alert>;

  const c = stats.data.counts;
  const tiles = [
    { label: 'แชทยังไม่ได้อ่าน', value: stats.data.chatUnread ?? 0, to: '/admin/chat', hot: stats.data.chatUnread > 0 },
    { label: 'รอตรวจสลิป', value: c.verifying ?? 0, to: '/admin/orders?status=verifying', hot: c.verifying > 0 },
    { label: 'รอจัดส่ง', value: c.paid ?? 0, to: '/admin/orders?status=paid', hot: c.paid > 0 },
    { label: 'กำลังจัดส่ง', value: c.shipped ?? 0, to: '/admin/orders?status=shipped' },
    { label: 'สินค้าพร้อมขาย', value: stats.data.activeProducts, to: '/admin/products' },
  ];

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-6">
        {tiles.map((t) => (
          <Link
            key={t.label}
            to={t.to}
            className={`rounded-xl border-2 border-ink p-4 transition hover:shadow-hard ${t.hot ? 'bg-accent' : 'bg-paper'}`}
          >
            <p className="text-sm text-ink">{t.label}</p>
            <p className="font-display text-3xl font-bold text-ink">{t.value}</p>
          </Link>
        ))}
        <div className="col-span-2 rounded-xl border-2 border-ink bg-ink p-4 text-paper lg:col-span-1">
          <p className="text-sm opacity-80">ยอดขายที่ยืนยันแล้ว</p>
          <p className="font-display text-3xl font-bold">{formatTHB(stats.data.revenue)}</p>
        </div>
      </div>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">สลิปที่รอตรวจ</h2>
        {verifying.data && <OrderTable orders={verifying.data} empty="ไม่มีสลิปค้างตรวจ" />}
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">ต้องแพ็กและส่ง</h2>
        {toShip.data && <OrderTable orders={toShip.data} empty="ส่งครบหมดแล้ว" />}
      </section>
    </div>
  );
}
