import { useParams } from 'react-router';
import AskSellerButton from '../components/chat/AskSellerButton.jsx';
import ProductCard from '../components/ProductCard.jsx';
import SellerAvatar from '../components/seller/SellerAvatar.jsx';
import Alert, { EmptyState } from '../components/ui/Alert.jsx';
import { PageLoader } from '../components/ui/Spinner.jsx';
import { useFetch } from '../lib/api.js';
import { useTitle } from '../lib/useTitle.js';
import { formatDate } from '../lib/format.js';

export default function SellerProfile() {
  const { id } = useParams();
  const seller = useFetch(`/sellers/${id}`);
  const products = useFetch(`/products?seller=${id}`);
  useTitle(seller.data?.displayName);

  if (seller.loading) return <PageLoader />;
  if (seller.error) return <Alert tone="error">{seller.error.message}</Alert>;
  const s = seller.data;

  return (
    <div className="space-y-8">
      <section className="card-shadow flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:p-6">
        <SellerAvatar seller={s} size="lg" />
        <div className="min-w-0 flex-1 space-y-2">
          <p className="font-mono text-xs uppercase tracking-widest text-muted">ผู้ขาย</p>
          <h1 className="text-3xl font-bold leading-tight">{s.displayName}</h1>
          {s.bio && <p className="max-w-xl whitespace-pre-line text-body">{s.bio}</p>}
          <dl className="flex flex-wrap gap-x-6 gap-y-1 pt-1 text-sm">
            <div>
              <dt className="inline text-muted">วางขายอยู่ </dt>
              <dd className="inline font-semibold text-ink">{s.activeCount} ชิ้น</dd>
            </div>
            <div>
              <dt className="inline text-muted">ขายไปแล้ว </dt>
              <dd className="inline font-semibold text-ink">{s.soldCount} ชิ้น</dd>
            </div>
            <div>
              <dt className="inline text-muted">เข้าร่วมเมื่อ </dt>
              <dd className="inline font-semibold text-ink">{formatDate(s.joinedAt, false)}</dd>
            </div>
          </dl>
        </div>
        <div className="flex flex-col gap-2 sm:items-end">
          <AskSellerButton>ทักแชทผู้ขาย</AskSellerButton>
          {s.contactUrl && (
            <a
              href={s.contactUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-sm font-medium text-ink underline-offset-4 hover:underline"
            >
              ช่องทางติดต่ออื่น ↗
            </a>
          )}
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold">สินค้าของ {s.displayName}</h2>
        {products.loading && !products.data ? (
          <PageLoader />
        ) : products.data?.length ? (
          <div className="grid grid-cols-2 gap-4 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
            {products.data.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        ) : (
          <EmptyState title="ตอนนี้ยังไม่มีสินค้าวางขาย">แวะมาดูใหม่ภายหลังนะ</EmptyState>
        )}
      </section>
    </div>
  );
}
