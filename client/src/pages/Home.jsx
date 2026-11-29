import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import ProductCard from '../components/ProductCard.jsx';
import Alert, { EmptyState } from '../components/ui/Alert.jsx';
import { PageLoader } from '../components/ui/Spinner.jsx';
import { useShop } from '../context/ShopContext.jsx';
import { useFetch } from '../lib/api.js';

export default function Home() {
  const { categories } = useShop();
  const [params, setParams] = useSearchParams();
  const category = params.get('category') || '';
  const q = params.get('q') || '';
  const [search, setSearch] = useState(q);

  // หน่วงการค้นหาเล็กน้อยระหว่างพิมพ์
  useEffect(() => {
    const t = setTimeout(() => update({ q: search.trim() }), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  function update(next) {
    const merged = { category, q, ...next };
    setParams(Object.fromEntries(Object.entries(merged).filter(([, v]) => v)), { replace: true });
  }

  const query = new URLSearchParams(Object.entries({ category, q }).filter(([, v]) => v)).toString();
  const { data: products, loading, error } = useFetch(`/products${query ? `?${query}` : ''}`);

  return (
    <div className="space-y-8">
      <section className="grid gap-6 border-b-2 border-ink pb-8 md:grid-cols-[1.4fr_1fr] md:items-end">
        <div>
          <p className="mb-3 font-mono text-xs uppercase tracking-widest text-muted">ของจากชั้นวางส่วนตัว</p>
          <h1 className="text-4xl font-bold leading-[1.1] sm:text-5xl">
            หนังสือ โมเดล ไรงี้
            <br />
            และของสะสม <span className="relative inline-block whitespace-nowrap">
              <span className="relative z-10">ที่ส่งต่อได้ มั้ง</span>
              <span className="absolute inset-x-0 bottom-1 z-0 h-3 bg-accent" />
            </span>
          </h1>
        </div>
        <p className="max-w-md text-body md:justify-self-end">
          ของทุกชิ้นถ่ายจากของจริง บอกตำหนิตรงๆ บางอันไม่บอก โอนผ่านพร้อมเพย์แล้วแนบสลิป เดี๋ยวผมส่งของให้ตามไป จากนั้นติดตามเลขพัสดุได้ในหน้าออเดอร์เอาโล้ดดดดด
        </p>
      </section>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          {[{ id: '', name: 'ทั้งหมด' }, ...categories.filter((c) => c.productCount > 0)].map((c) => (
            <button
              key={c.id}
              onClick={() => update({ category: String(c.id) })}
              className={`chip ${category === String(c.id) ? 'bg-ink text-paper' : 'bg-paper text-ink hover:bg-accent'}`}
            >
              {c.name}
            </button>
          ))}
        </div>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="ค้นหาชื่อสินค้า…"
          className="input sm:max-w-64"
        />
      </div>

      {error && <Alert tone="error">{error.message}</Alert>}
      {loading && !products ? (
        <PageLoader />
      ) : products?.length === 0 ? (
        <EmptyState title="ไม่พบสินค้า">ลองเปลี่ยนหมวดหมู่หรือคำค้นหาดูนะ</EmptyState>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
          {products?.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}
    </div>
  );
}
