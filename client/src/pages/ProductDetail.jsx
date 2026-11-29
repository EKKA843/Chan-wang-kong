import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import AskSellerButton from '../components/chat/AskSellerButton.jsx';
import ProductImage from '../components/ProductImage.jsx';
import SellerCard from '../components/seller/SellerCard.jsx';
import Alert from '../components/ui/Alert.jsx';
import Button from '../components/ui/Button.jsx';
import { PageLoader } from '../components/ui/Spinner.jsx';
import { useCart } from '../context/CartContext.jsx';
import { nameOf, useShop } from '../context/ShopContext.jsx';
import { useFetch } from '../lib/api.js';
import { formatTHB } from '../lib/format.js';
import { useTitle } from '../lib/useTitle.js';

export default function ProductDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { meta } = useShop();
  const cart = useCart();
  const { data: product, loading, error } = useFetch(`/products/${id}`);
  const [active, setActive] = useState(0);
  const [added, setAdded] = useState(false);
  useTitle(product?.title);

  if (loading) return <PageLoader />;
  if (error) return <Alert tone="error">{error.message}</Alert>;

  const soldOut = product.stock <= 0;
  const inCart = cart.items.find((i) => i.productId === product.id)?.quantity ?? 0;
  const canAdd = !soldOut && inCart < product.stock;

  function addToCart() {
    cart.add(product, 1);
    setAdded(true);
  }

  function buyNow() {
    if (canAdd) cart.add(product, 1);
    navigate('/cart');
  }

  return (
    <div className="space-y-6">
      <Link to="/" className="text-sm text-muted hover:text-ink">
        ← กลับไปหน้าสินค้า
      </Link>

      <div className="grid gap-8 md:grid-cols-2">
        <div className="space-y-3">
          <div className="card aspect-square overflow-hidden">
            <ProductImage src={product.images[active]?.url} alt={product.title} />
          </div>
          {product.images.length > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {product.images.map((img, i) => (
                <button
                  key={img.id}
                  onClick={() => setActive(i)}
                  className={`size-16 shrink-0 overflow-hidden rounded-lg border-2 ${i === active ? 'border-ink shadow-hard' : 'border-line opacity-70 hover:opacity-100'}`}
                >
                  <img src={img.url} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-col gap-5">
          <div className="flex flex-wrap gap-2">
            {product.categoryName && <span className="chip bg-paper text-ink">{product.categoryName}</span>}
            <span className="chip bg-accent/30 text-ink">{nameOf(meta?.conditions, product.condition)}</span>
          </div>

          <h1 className="text-3xl font-bold leading-tight">{product.title}</h1>

          <div className="flex items-baseline gap-3">
            <span className="font-display text-4xl font-bold text-ink">{formatTHB(product.price)}</span>
            <span className="text-sm text-muted">
              {product.shippingFee > 0 ? `+ ค่าส่ง ${formatTHB(product.shippingFee)}` : 'ส่งฟรี'}
            </span>
          </div>

          <p className="text-sm">
            {soldOut ? (
              <span className="font-semibold text-pink">ขายไปแล้ว</span>
            ) : (
              <>
                พร้อมส่ง <strong className="text-ink">{product.stock}</strong> ชิ้น
              </>
            )}
          </p>

          <div className="flex flex-wrap gap-3">
            <Button size="lg" onClick={buyNow} disabled={soldOut}>
              ซื้อเลย
            </Button>
            <Button size="lg" variant="secondary" onClick={addToCart} disabled={!canAdd}>
              {inCart >= product.stock && !soldOut ? 'อยู่ในตะกร้าแล้ว' : 'ใส่ตะกร้า'}
            </Button>
          </div>
          <AskSellerButton
            refData={{
              type: 'product',
              id: product.id,
              title: product.title,
              price: product.price,
              image: product.images[0]?.url ?? null,
            }}
          >
            มีคำถาม? ทักแชทถามผู้ขาย
          </AskSellerButton>
          {added && (
            <p className="text-sm">
              เพิ่มลงตะกร้าแล้ว ·{' '}
              <Link to="/cart" className="font-semibold text-ink underline underline-offset-4">
                ไปที่ตะกร้า
              </Link>
            </p>
          )}

          <SellerCard seller={product.seller} />

          {product.description && (
            <div className="border-t-2 border-ink pt-5">
              <h2 className="mb-2 text-lg font-semibold">รายละเอียด</h2>
              <p className="whitespace-pre-line leading-relaxed">{product.description}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
