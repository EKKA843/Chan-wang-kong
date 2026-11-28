import { useState } from 'react';
import { Link } from 'react-router';
import OrderTable from '../../components/admin/OrderTable.jsx';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import { PageLoader } from '../../components/ui/Spinner.jsx';
import { useApi, useFetch } from '../../lib/api.js';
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

      <BackupCard />
    </div>
  );
}

/** ดาวน์โหลดไฟล์สำรอง (ฐานข้อมูล + รูป) เก็บไว้ในเครื่องตัวเอง */
function BackupCard() {
  const api = useApi();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function download() {
    setBusy(true);
    setError('');
    try {
      const res = await api('/admin/backup', { raw: true });
      const name = res.headers.get('Content-Disposition')?.match(/filename="(.+)"/)?.[1] ?? 'backup.tar.gz';
      const url = URL.createObjectURL(await res.blob());
      const a = Object.assign(document.createElement('a'), { href: url, download: name });
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h2 className="text-lg font-semibold">สำรองข้อมูล</h2>
        <p className="text-sm text-muted">
          ระบบสำรองฐานข้อมูลบนเซิร์ฟเวอร์ให้ทุกวันอยู่แล้ว แต่ควรดาวน์โหลดเก็บไว้ในเครื่องตัวเองสัปดาห์ละครั้ง (รวมรูปทั้งหมด)
        </p>
        {error && <p className="mt-1 text-sm text-pink">{error}</p>}
      </div>
      <Button variant="secondary" onClick={download} loading={busy} className="shrink-0">
        ดาวน์โหลดไฟล์สำรอง
      </Button>
    </section>
  );
}
