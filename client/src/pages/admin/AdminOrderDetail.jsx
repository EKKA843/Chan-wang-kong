import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { OrderItems, ShippingAddress } from '../../components/order/OrderItems.jsx';
import OrderTimeline from '../../components/order/OrderTimeline.jsx';
import SlipImage from '../../components/order/SlipImage.jsx';
import TrackingCard from '../../components/order/TrackingCard.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import { Input, Select } from '../../components/ui/Field.jsx';
import { PageLoader } from '../../components/ui/Spinner.jsx';
import { useShop } from '../../context/ShopContext.jsx';
import { useApi, useFetch } from '../../lib/api.js';
import { formatDate, formatPhone, formatTHB, fullAddress } from '../../lib/format.js';

export default function AdminOrderDetail() {
  const { id } = useParams();
  const api = useApi();
  const { data: order, loading, error, setData } = useFetch(`/admin/orders/${id}`);
  const [busy, setBusy] = useState('');
  const [actionError, setActionError] = useState('');

  if (loading && !order) return <PageLoader />;
  if (error) return <Alert tone="error">{error.message}</Alert>;

  async function act(action, body) {
    setBusy(action);
    setActionError('');
    try {
      setData(await api(`/admin/orders/${id}/${action}`, { method: 'POST', body: body ?? {} }));
      return true;
    } catch (err) {
      setActionError(err.message);
      return false;
    } finally {
      setBusy('');
    }
  }

  function cancel() {
    const reason = window.prompt('เหตุผลที่ยกเลิก (ลูกค้าจะเห็นข้อความนี้)', 'สินค้าหมด');
    if (reason) act('cancel', { reason });
  }

  const canCancel = ['pending_payment', 'verifying', 'paid'].includes(order.status);

  return (
    <div className="space-y-6">
      <Link to="/admin/orders" className="text-sm text-muted hover:text-ink">
        ← คำสั่งซื้อทั้งหมด
      </Link>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-muted">
            {formatDate(order.createdAt)} · {order.customerEmail ?? order.userId}
          </p>
          <h2 className="font-mono text-2xl font-medium">{order.code}</h2>
        </div>
        <div className="flex items-center gap-3">
          <StatusBadge status={order.status} className="text-sm" />
          {canCancel && (
            <Button variant="danger" size="sm" onClick={cancel} loading={busy === 'cancel'}>
              ยกเลิกออเดอร์
            </Button>
          )}
        </div>
      </div>

      {actionError && <Alert tone="error">{actionError}</Alert>}
      {order.status === 'cancelled' && (
        <Alert tone="error" title="ยกเลิกแล้ว">
          {order.cancelReason}
          {order.paidAt && ' — ออเดอร์นี้เคยชำระเงินแล้ว อย่าลืมโอนเงินคืนลูกค้า'}
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_360px] lg:items-start">
        <div className="space-y-6">
          {order.status === 'verifying' && <VerifyPanel order={order} busy={busy} act={act} />}

          {order.status === 'pending_payment' && (
            <div className="card space-y-3 p-5">
              <h3 className="text-lg font-semibold">ลูกค้ายังไม่แนบสลิป</h3>
              <p className="text-sm">
                ระบบจะยกเลิกอัตโนมัติเมื่อ {formatDate(order.expiresAt)} ถ้าลูกค้าส่งสลิปมาทางช่องทางอื่นและคุณเช็คยอดแล้ว
                สามารถยืนยันเองได้
              </p>
              <Button variant="secondary" size="sm" loading={busy === 'approve'} onClick={() => act('approve')}>
                ยืนยันว่าได้รับเงินแล้ว
              </Button>
            </div>
          )}

          {order.status === 'paid' && <ShipForm busy={busy} act={act} />}

          {(order.status === 'shipped' || order.status === 'delivered') && (
            <>
              <TrackingCard order={order}>
                {order.status === 'shipped' && (
                  <Button variant="secondary" loading={busy === 'delivered'} onClick={() => act('delivered')}>
                    ทำเครื่องหมายว่าถึงแล้ว
                  </Button>
                )}
              </TrackingCard>
              {order.status === 'shipped' && (
                <details className="card p-5">
                  <summary className="cursor-pointer font-medium text-ink">แก้ไขเลขพัสดุ</summary>
                  <div className="mt-4">
                    <ShipForm busy={busy} act={act} initial={order} />
                  </div>
                </details>
              )}
            </>
          )}

          <OrderItems order={order} />
        </div>

        <div className="space-y-6">
          <ShippingAddress order={order}>
            <CopyLabel order={order} />
          </ShippingAddress>
          <OrderTimeline events={order.events} />
        </div>
      </div>
    </div>
  );
}

function VerifyPanel({ order, busy, act }) {
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');

  return (
    <div className="card-shadow overflow-hidden">
      <div className="border-b-2 border-ink bg-accent px-5 py-3">
        <h3 className="text-lg font-bold">ตรวจสอบสลิป</h3>
      </div>
      <div className="grid gap-5 p-5 sm:grid-cols-[auto_1fr]">
        <SlipImage orderId={order.id} version={order.slipUploadedAt} className="max-h-96 w-full sm:w-64" />
        <div className="space-y-4">
          <div>
            <p className="text-sm text-muted">ยอดที่ต้องได้รับ</p>
            <p className="font-display text-3xl font-bold text-ink">{formatTHB(order.total)}</p>
            <p className="text-xs text-muted">แนบเมื่อ {formatDate(order.slipUploadedAt)}</p>
          </div>
          <ul className="list-disc space-y-1 pl-5 text-sm">
            <li>เช็คยอดเงินเข้าในแอปธนาคารของคุณ</li>
            <li>ยอดและเวลาโอนตรงกับสลิป</li>
            <li>ชื่อผู้รับในสลิปเป็นบัญชีของคุณ</li>
          </ul>
          {!rejecting ? (
            <div className="flex flex-wrap gap-3">
              <Button loading={busy === 'approve'} onClick={() => act('approve')}>
                ยอดเข้าแล้ว ยืนยัน
              </Button>
              <Button variant="danger" onClick={() => setRejecting(true)}>
                สลิปไม่ถูกต้อง
              </Button>
            </div>
          ) : (
            <form
              className="space-y-3"
              onSubmit={async (e) => {
                e.preventDefault();
                if (await act('reject', { reason })) setRejecting(false);
              }}
            >
              <Input
                label="แจ้งเหตุผลให้ลูกค้า"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="เช่น ยอดเงินไม่ตรง / ไม่พบยอดเข้า"
                required
                autoFocus
              />
              <div className="flex gap-3">
                <Button variant="dark" type="submit" loading={busy === 'reject'}>
                  ส่งกลับให้แนบใหม่
                </Button>
                <Button variant="ghost" type="button" onClick={() => setRejecting(false)}>
                  ยกเลิก
                </Button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

function ShipForm({ busy, act, initial }) {
  const { meta } = useShop();
  const carriers = meta?.carriers ?? [];
  const [carrier, setCarrier] = useState(initial?.carrier ?? carriers[0]?.id ?? '');
  const [trackingNumber, setTrackingNumber] = useState(initial?.trackingNumber ?? '');

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        act('ship', { carrier, trackingNumber });
      }}
      className={initial ? 'space-y-4' : 'card-shadow space-y-4 p-5'}
    >
      {!initial && (
        <div>
          <h3 className="text-lg font-semibold">กรอกข้อมูลจัดส่ง</h3>
          <p className="text-sm text-muted">ลูกค้าจะเห็นเลขพัสดุและกดติดตามได้ทันทีหลังบันทึก</p>
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-[200px_1fr]">
        <Select label="ขนส่ง" value={carrier} onChange={(e) => setCarrier(e.target.value)} options={carriers} />
        <Input
          label="เลขพัสดุ"
          value={trackingNumber}
          onChange={(e) => setTrackingNumber(e.target.value)}
          placeholder="เช่น EF123456789TH"
          className="font-mono"
          required
        />
      </div>
      <Button type="submit" loading={busy === 'ship'}>
        {initial ? 'บันทึกเลขพัสดุใหม่' : 'บันทึกและแจ้งลูกค้าว่าส่งแล้ว'}
      </Button>
    </form>
  );
}

// คัดลอกชื่อ-ที่อยู่ไปวางในใบปะหน้าพัสดุ
function CopyLabel({ order }) {
  const [copied, setCopied] = useState(false);
  const text = `${order.shipName} ${formatPhone(order.shipPhone)}\n${fullAddress(order)}`;
  return (
    <button
      onClick={async () => {
        await navigator.clipboard.writeText(text).catch(() => {});
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
      className="chip mt-3 bg-paper text-xs text-ink hover:bg-bg"
    >
      {copied ? 'คัดลอกแล้ว' : 'คัดลอกที่อยู่สำหรับใบปะหน้า'}
    </button>
  );
}
