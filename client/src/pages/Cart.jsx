import { useEffect } from 'react';
import { Link } from 'react-router';
import OrderSummary from '../components/OrderSummary.jsx';
import ProductImage from '../components/ProductImage.jsx';
import Alert, { EmptyState } from '../components/ui/Alert.jsx';
import Button from '../components/ui/Button.jsx';
import { PageLoader } from '../components/ui/Spinner.jsx';
import { useCart } from '../context/CartContext.jsx';
import { formatTHB } from '../lib/format.js';
import { useCartLines } from '../lib/useCartLines.js';

export default function Cart() {
  const cart = useCart();
  const { lines, unavailable, subtotal, shippingFee, total, loading } = useCartLines();

  // เอาสินค้าที่ขายไปแล้ว/ถูกซ่อนออกจากตะกร้า
  useEffect(() => {
    unavailable.forEach((id) => cart.remove(id));
  }, [unavailable, cart]);

  if (loading) return <PageLoader />;

  if (lines.length === 0) {
    return (
      <EmptyState title="ตะกร้ายังว่างอยู่" action={<Button to="/">เลือกดูสินค้า</Button>}>
        ของบางชิ้นมีแค่ชิ้นเดียว เจอที่ชอบแล้วรีบหยิบนะ
      </EmptyState>
    );
  }

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">ตะกร้า</h1>
      {unavailable.length > 0 && <Alert tone="warn">มีสินค้าบางชิ้นขายไปแล้ว จึงถูกนำออกจากตะกร้า</Alert>}

      <div className="grid gap-6 lg:grid-cols-[1fr_340px] lg:items-start">
        <ul className="card divide-y-2 divide-ink">
          {lines.map(({ product, quantity }) => (
            <li key={product.id} className="flex gap-4 p-4">
              <Link to={`/products/${product.id}`} className="size-20 shrink-0 overflow-hidden rounded-lg border-2 border-ink">
                <ProductImage src={product.images[0]?.url} alt={product.title} />
              </Link>
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <Link to={`/products/${product.id}`} className="line-clamp-2 font-semibold text-ink hover:underline">
                  {product.title}
                </Link>
                <div className="mt-auto flex flex-wrap items-center justify-between gap-3">
                  <QuantityControl
                    value={quantity}
                    max={product.stock}
                    onChange={(q) => cart.setQuantity(product.id, q)}
                  />
                  <div className="flex items-center gap-3">
                    <span className="font-display font-bold text-ink">{formatTHB(product.price * quantity)}</span>
                    <button onClick={() => cart.remove(product.id)} className="text-sm text-muted hover:text-pink">
                      ลบ
                    </button>
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ul>

        <OrderSummary subtotal={subtotal} shippingFee={shippingFee} total={total}>
          <Button to="/checkout" size="lg" className="w-full">
            ไปกรอกที่อยู่จัดส่ง
          </Button>
          <p className="text-xs text-muted">ค่าส่งคิดแบบส่งรวมกล่อง ตามสินค้าที่ค่าส่งสูงสุด</p>
        </OrderSummary>
      </div>
    </div>
  );
}

function QuantityControl({ value, max, onChange }) {
  if (max <= 1) return <span className="text-sm text-muted">จำนวน 1</span>;
  return (
    <div className="inline-flex items-center rounded-lg border-2 border-ink bg-paper">
      <button className="px-3 py-1 text-ink disabled:opacity-30" onClick={() => onChange(value - 1)} disabled={value <= 1}>
        −
      </button>
      <span className="min-w-8 text-center font-mono text-sm">{value}</span>
      <button className="px-3 py-1 text-ink disabled:opacity-30" onClick={() => onChange(value + 1)} disabled={value >= max}>
        +
      </button>
    </div>
  );
}
