import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { OrderItems, ShippingAddress } from '../components/order/OrderItems.jsx';
import OrderProgress from '../components/order/OrderProgress.jsx';
import OrderTimeline from '../components/order/OrderTimeline.jsx';
import PaymentPanel from '../components/order/PaymentPanel.jsx';
import SlipImage from '../components/order/SlipImage.jsx';
import TrackingCard from '../components/order/TrackingCard.jsx';
import AskSellerButton from '../components/chat/AskSellerButton.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import Alert from '../components/ui/Alert.jsx';
import Button from '../components/ui/Button.jsx';
import { PageLoader } from '../components/ui/Spinner.jsx';
import { useApi, useFetch } from '../lib/api.js';
import { formatDate } from '../lib/format.js';

export default function OrderDetail() {
  const { id } = useParams();
  const api = useApi();
  const { data: order, loading, error, reload } = useFetch(`/orders/${id}`);
  const [busy, setBusy] = useState('');
  const [actionError, setActionError] = useState('');

  if (loading && !order) return <PageLoader />;
  if (error) return <Alert tone="error">{error.message}</Alert>;

  async function act(path, confirmText) {
    if (confirmText && !window.confirm(confirmText)) return;
    setBusy(path);
    setActionError('');
    try {
      await api(`/orders/${id}/${path}`, { method: 'POST' });
      await reload();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusy('');
    }
  }

  // ถ้าเพิ่งถูกปฏิเสธสลิป ข้อความจะอยู่ใน event ล่าสุด
  const lastEvent = order.events.at(-1);
  const rejectedReason =
    order.status === 'pending_payment' && lastEvent?.message.startsWith('สลิปไม่ผ่าน') ? lastEvent.message : null;

  return (
    <div className="space-y-6">
      <Link to="/orders" className="text-sm text-muted hover:text-ink">
        ← ออเดอร์ทั้งหมด
      </Link>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-muted">สั่งเมื่อ {formatDate(order.createdAt)}</p>
          <h1 className="font-mono text-2xl font-medium sm:text-3xl">{order.code}</h1>
        </div>
        <StatusBadge status={order.status} className="text-sm" />
      </div>

      <div className="card p-5">
        <OrderProgress status={order.status} />
        {order.status === 'cancelled' && (
          <p className="text-center text-pink">คำสั่งซื้อนี้ถูกยกเลิกแล้ว — {order.cancelReason}</p>
        )}
      </div>

      {actionError && <Alert tone="error">{actionError}</Alert>}

      <div className="grid gap-6 lg:grid-cols-[1fr_360px] lg:items-start">
        <div className="space-y-6">
          {order.status === 'pending_payment' && (
            <>
              <PaymentPanel order={order} onUpdated={reload} rejectedReason={rejectedReason} />
              <Button
                variant="danger"
                size="sm"
                loading={busy === 'cancel'}
                onClick={() => act('cancel', 'ยืนยันยกเลิกคำสั่งซื้อนี้?')}
              >
                ยกเลิกคำสั่งซื้อ
              </Button>
            </>
          )}

          {order.status === 'verifying' && (
            <div className="card-shadow flex flex-col gap-5 p-5 sm:flex-row">
              <SlipImage orderId={order.id} version={order.slipUploadedAt} className="max-h-64 w-auto" />
              <div className="space-y-2">
                <h2 className="text-lg font-semibold">ได้รับสลิปแล้ว</h2>
                <p className="text-sm">
                  ผู้ขายกำลังตรวจสอบยอดเงิน เมื่อยืนยันแล้วสถานะจะเปลี่ยนเป็น “รอจัดส่ง” และจะได้รับเลขพัสดุหลังส่งของ
                </p>
                <p className="text-xs text-muted">แนบเมื่อ {formatDate(order.slipUploadedAt)}</p>
              </div>
            </div>
          )}

          {order.status === 'paid' && (
            <Alert tone="info" title="ชำระเงินเรียบร้อย">
              ผู้ขายกำลังแพ็กของ เลขพัสดุจะแสดงที่หน้านี้ทันทีที่ส่งของ
            </Alert>
          )}

          {(order.status === 'shipped' || order.status === 'delivered') && (
            <TrackingCard order={order}>
              {order.status === 'shipped' && (
                <Button
                  variant="secondary"
                  loading={busy === 'received'}
                  onClick={() => act('received', 'ยืนยันว่าได้รับสินค้าเรียบร้อยแล้ว?')}
                >
                  ได้รับสินค้าแล้ว
                </Button>
              )}
            </TrackingCard>
          )}

          <OrderItems order={order} />
          <AskSellerButton refData={{ type: 'order', id: order.id, code: order.code, total: order.total, status: order.status }}>
            มีปัญหาหรือสงสัยเรื่องออเดอร์นี้? แชทกับผู้ขาย
          </AskSellerButton>
        </div>

        <div className="space-y-6">
          <ShippingAddress order={order} />
          <OrderTimeline events={order.events} />
        </div>
      </div>
    </div>
  );
}
