import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import ProductImage from '../../components/ProductImage.jsx';
import Alert, { EmptyState } from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import { PageLoader } from '../../components/ui/Spinner.jsx';
import { useShop } from '../../context/ShopContext.jsx';
import { useApi, useFetch } from '../../lib/api.js';
import { formatTHB } from '../../lib/format.js';

const STATUS_FILTERS = [
  { id: '', label: 'ทั้งหมด' },
  { id: 'active', label: 'วางขายอยู่' },
  { id: 'soldout', label: 'สินค้าหมด' },
  { id: 'hidden', label: 'ซ่อนอยู่' },
];

export default function AdminProducts() {
  const api = useApi();
  const { categories } = useShop();
  const [params, setParams] = useSearchParams();
  const q = params.get('q') || '';
  const category = params.get('category') || '';
  const status = params.get('status') || '';
  const [search, setSearch] = useState(q);

  function update(next) {
    const merged = { q, category, status, ...next };
    setParams(Object.fromEntries(Object.entries(merged).filter(([, v]) => v)), { replace: true });
  }

  // หน่วงการค้นหาเล็กน้อยระหว่างพิมพ์
  useEffect(() => {
    const t = setTimeout(() => {
      if (search.trim() !== q) update({ q: search.trim() });
    }, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const query = params.toString();
  const { data: products, loading, error, reload, setData } = useFetch(`/admin/products${query ? `?${query}` : ''}`);
  const filtered = q || category || status;

  async function toggleHidden(p) {
    const next = p.status === 'hidden' ? 'active' : 'hidden';
    try {
      const updated = await api(`/admin/products/${p.id}/status`, { method: 'PATCH', body: { status: next } });
      // ถ้ากำลังกรองตามสถานะ สินค้าที่เปลี่ยนแล้วจะหลุดจากรายการ ให้โหลดใหม่
      if (status) reload();
      else setData(products.map((x) => (x.id === p.id ? updated : x)));
    } catch (err) {
      window.alert(err.message);
    }
  }

  async function remove(p) {
    if (!window.confirm(`ลบ "${p.title}"?`)) return;
    try {
      const res = await api(`/admin/products/${p.id}`, { method: 'DELETE' });
      if (res.hidden) window.alert('สินค้านี้มีประวัติการสั่งซื้อ จึงซ่อนไว้แทนการลบ');
      reload();
    } catch (err) {
      window.alert(err.message);
    }
  }

  return (
    <div className="space-y-4">
      <div className="card space-y-3 p-4">
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ค้นหาชื่อหรือรายละเอียดสินค้า…"
            className="input"
          />
          <select
            value={category}
            onChange={(e) => update({ category: e.target.value })}
            className="input sm:max-w-56"
            aria-label="กรองตามหมวดหมู่"
          >
            <option value="">ทุกหมวดหมู่</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
            <option value="none">— ไม่มีหมวด —</option>
          </select>
          <Button to="/admin/products/new" className="shrink-0">
            + เพิ่มสินค้า
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {STATUS_FILTERS.map((f) => (
            <button
              key={f.id}
              onClick={() => update({ status: f.id })}
              className={`chip text-xs ${status === f.id ? 'bg-ink text-paper' : 'bg-paper text-ink hover:bg-accent'}`}
            >
              {f.label}
            </button>
          ))}
          {filtered && (
            <button
              onClick={() => {
                setSearch('');
                setParams({}, { replace: true });
              }}
              className="ml-auto text-sm text-muted underline-offset-4 hover:text-ink hover:underline"
            >
              ล้างตัวกรอง
            </button>
          )}
        </div>
      </div>

      {error && <Alert tone="error">{error.message}</Alert>}
      {loading && !products ? (
        <PageLoader />
      ) : products?.length === 0 ? (
        filtered ? (
          <EmptyState title="ไม่พบสินค้าที่ตรงกับตัวกรอง" />
        ) : (
          <EmptyState title="ยังไม่มีสินค้า" action={<Button to="/admin/products/new">เพิ่มสินค้าชิ้นแรก</Button>} />
        )
      ) : (
        products && (
          <>
            <p className="text-sm text-muted">{products.length} รายการ</p>
            <ul className={`card divide-y-2 divide-ink transition-opacity ${loading ? 'opacity-60' : ''}`}>
              {products.map((p) => (
                <ProductRow key={p.id} product={p} onToggle={() => toggleHidden(p)} onRemove={() => remove(p)} />
              ))}
            </ul>
          </>
        )
      )}
    </div>
  );
}

function ProductRow({ product: p, onToggle, onRemove }) {
  const hidden = p.status === 'hidden';
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 p-3 sm:flex-nowrap">
      <div className={`size-14 shrink-0 overflow-hidden rounded-lg border-2 border-ink ${hidden ? 'opacity-50' : ''}`}>
        <ProductImage src={p.images[0]?.url} alt="" />
      </div>
      <div className="min-w-0 flex-1">
        <Link to={`/admin/products/${p.id}`} className="line-clamp-1 font-medium text-ink hover:underline">
          {p.title}
        </Link>
        <p className="text-xs text-muted">
          {p.categoryName ?? 'ไม่มีหมวด'} · {formatTHB(p.price)} ·{' '}
          {p.stock > 0 ? `สต็อก ${p.stock}` : <span className="font-semibold text-pink">หมด</span>}
        </p>
      </div>
      <div className="flex w-full shrink-0 items-center justify-end gap-2 sm:w-auto">
        <button
          onClick={onToggle}
          role="switch"
          aria-checked={!hidden}
          className="flex items-center gap-2 text-xs text-ink"
          title={hidden ? 'กดเพื่อแสดงในร้าน' : 'กดเพื่อซ่อนจากร้าน'}
        >
          <span
            className={`relative h-5 w-9 rounded-full border-2 border-ink transition ${hidden ? 'bg-bg' : 'bg-accent'}`}
          >
            <span
              className={`absolute top-0.5 size-3 rounded-full bg-ink transition-all ${hidden ? 'left-0.5' : 'left-[18px]'}`}
            />
          </span>
          <span className="w-12 text-left">{hidden ? 'ซ่อนอยู่' : 'แสดง'}</span>
        </button>
        <Button to={`/admin/products/${p.id}`} variant="ghost" size="sm">
          แก้ไข
        </Button>
        <button onClick={onRemove} className="px-2 text-sm text-muted hover:text-pink">
          ลบ
        </button>
      </div>
    </li>
  );
}
