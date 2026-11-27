import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import AddressForm from '../components/address/AddressForm.jsx';
import AddressSummary from '../components/address/AddressSummary.jsx';
import OrderSummary from '../components/OrderSummary.jsx';
import Alert from '../components/ui/Alert.jsx';
import Button from '../components/ui/Button.jsx';
import { Textarea } from '../components/ui/Field.jsx';
import { PageLoader } from '../components/ui/Spinner.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useShop } from '../context/ShopContext.jsx';
import { useApi, useFetch } from '../lib/api.js';
import { formatTHB } from '../lib/format.js';
import { useCartLines } from '../lib/useCartLines.js';

export default function Checkout() {
  const api = useApi();
  const navigate = useNavigate();
  const cart = useCart();
  const { meta } = useShop();
  const { lines, subtotal, shippingFee, total, loading } = useCartLines();
  const book = useFetch('/addresses');
  const eligibility = useFetch('/orders/eligibility');
  const [selectedId, setSelectedId] = useState(null);
  const [adding, setAdding] = useState(false);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const addresses = book.data ?? [];

  // เลือกที่อยู่หลักให้อัตโนมัติ
  useEffect(() => {
    if (!book.data?.length) return;
    setSelectedId((id) => (book.data.some((a) => a.id === id) ? id : book.data[0].id));
  }, [book.data]);

  if (loading || (book.loading && !book.data)) return <PageLoader />;
  if (lines.length === 0 && !submitting) return <Navigate to="/cart" replace />;

  const selected = addresses.find((a) => a.id === selectedId);
  const showForm = adding || addresses.length === 0;
  // ติดออเดอร์ค้างชำระ หรือโดนพักการสั่งซื้อชั่วคราว
  const blocked = eligibility.data && !eligibility.data.ok ? eligibility.data : null;

  async function onAddressSaved(address) {
    setAdding(false);
    await book.reload();
    setSelectedId(address.id);
  }

  async function submit() {
    if (!selected) return setError('กรุณาเลือกที่อยู่จัดส่ง');
    setError('');
    setSubmitting(true);
    try {
      const { id } = await api('/orders', {
        method: 'POST',
        body: {
          items: lines.map((l) => ({ productId: l.product.id, quantity: l.quantity })),
          shipping: { ...selected, note },
        },
      });
      cart.clear();
      navigate(`/orders/${id}`, { replace: true });
    } catch (err) {
      if (err.data?.code) eligibility.reload();
      else setError(err.message);
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">ที่อยู่จัดส่ง</h1>

      {blocked && (
        <Alert tone="warn" title={blocked.code === 'PENDING_ORDER' ? 'มีออเดอร์ที่ยังไม่ได้ชำระ' : 'พักการสั่งซื้อชั่วคราว'}>
          <p>{blocked.message}</p>
          {blocked.orderId && (
            <Link to={`/orders/${blocked.orderId}`} className="mt-2 inline-block font-semibold text-ink underline underline-offset-4">
              ไปที่ออเดอร์นั้น →
            </Link>
          )}
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_340px] lg:items-start">
        <div className="space-y-4">
          {addresses.length > 0 && (
            <fieldset className="space-y-3">
              <legend className="sr-only">เลือกที่อยู่</legend>
              {addresses.map((a) => (
                <label
                  key={a.id}
                  className={`card flex cursor-pointer items-start gap-3 p-4 transition ${
                    a.id === selectedId ? 'shadow-hard' : 'border-line hover:border-ink'
                  }`}
                >
                  <input
                    type="radio"
                    name="address"
                    checked={a.id === selectedId}
                    onChange={() => setSelectedId(a.id)}
                    className="mt-1 size-4 shrink-0 accent-ink"
                  />
                  <AddressSummary address={a} />
                </label>
              ))}
              <div className="flex flex-wrap items-center justify-between gap-2">
                {!adding && (
                  <Button variant="secondary" size="sm" onClick={() => setAdding(true)}>
                    + เพิ่มที่อยู่ใหม่
                  </Button>
                )}
                <Link to="/addresses" className="text-sm text-muted underline-offset-4 hover:text-ink hover:underline">
                  จัดการที่อยู่ทั้งหมด
                </Link>
              </div>
            </fieldset>
          )}

          {showForm && (
            <div className="card p-5">
              <h2 className="mb-1 text-lg font-semibold">{addresses.length ? 'ที่อยู่ใหม่' : 'กรอกที่อยู่จัดส่ง'}</h2>
              <p className="mb-4 text-sm text-muted">ที่อยู่จะถูกบันทึกไว้ ครั้งหน้าแค่กดเลือก</p>
              <AddressForm
                onSaved={onAddressSaved}
                onCancel={addresses.length ? () => setAdding(false) : undefined}
                submitLabel={addresses.length ? 'บันทึกและใช้ที่อยู่นี้' : 'บันทึกที่อยู่'}
                showDefault={addresses.length > 0}
              />
            </div>
          )}

          {addresses.length > 0 && (
            <div className="card p-5">
              <Textarea label="หมายเหตุถึงผู้ขาย (ถ้ามี)" value={note} onChange={(e) => setNote(e.target.value)} rows={2} />
            </div>
          )}
        </div>

        <OrderSummary subtotal={subtotal} shippingFee={shippingFee} total={total}>
          <ul className="space-y-1 border-t-2 border-ink pt-3 text-sm">
            {lines.map((l) => (
              <li key={l.product.id} className="flex justify-between gap-3">
                <span className="line-clamp-1">
                  {l.product.title} {l.quantity > 1 && <span className="text-muted">×{l.quantity}</span>}
                </span>
                <span className="shrink-0">{formatTHB(l.product.price * l.quantity)}</span>
              </li>
            ))}
          </ul>
          {error && <Alert tone="error">{error}</Alert>}
          <Button size="lg" className="w-full" loading={submitting} disabled={!selected || showForm || !!blocked} onClick={submit}>
            ยืนยันและไปหน้าชำระเงิน
          </Button>
          {showForm && addresses.length === 0 && (
            <p className="text-xs text-muted">บันทึกที่อยู่ก่อน แล้วจึงยืนยันคำสั่งซื้อได้</p>
          )}
          <p className="text-xs text-muted">
            หลังยืนยัน ระบบจะจองสินค้าไว้ให้ {meta?.paymentTimeoutMinutes ?? 60} นาที กรุณาโอนและแนบสลิปภายในเวลานี้
          </p>
        </OrderSummary>
      </div>
    </div>
  );
}
