import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import { Input, Select, Textarea } from '../../components/ui/Field.jsx';
import { PageLoader } from '../../components/ui/Spinner.jsx';
import { useShop } from '../../context/ShopContext.jsx';
import { useApi, useFetch } from '../../lib/api.js';
import { satangToBaht } from '../../lib/format.js';

const EMPTY = {
  title: '',
  description: '',
  categoryId: null, // null = ยังไม่ได้เลือก → ใช้หมวดแรก
  condition: 'good',
  price: '',
  shippingFee: '50',
  stock: '1',
  status: 'active',
};

export default function ProductForm() {
  const { id } = useParams();
  const isNew = !id;
  const api = useApi();
  const navigate = useNavigate();
  const { meta, categories } = useShop();
  const location = useLocation();
  const existing = useFetch(isNew ? null : `/admin/products/${id}`);

  const [form, setForm] = useState(EMPTY);
  const [images, setImages] = useState([]); // รูปเดิมที่ยังเก็บไว้
  const [removeIds, setRemoveIds] = useState([]);
  const [files, setFiles] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const p = existing.data;
    if (!p) return;
    setForm({
      title: p.title,
      description: p.description,
      categoryId: p.categoryId ?? '',
      condition: p.condition,
      price: satangToBaht(p.price),
      shippingFee: satangToBaht(p.shippingFee),
      stock: String(p.stock),
      status: p.status,
    });
    setImages(p.images);
  }, [existing.data]);

  useEffect(() => {
    if (isNew && categories.length) setForm((f) => (f.categoryId === null ? { ...f, categoryId: categories[0].id } : f));
  }, [isNew, categories]);

  const previews = useObjectUrls(files);

  if (!isNew && existing.loading) return <PageLoader />;
  if (existing.error) return <Alert tone="error">{existing.error.message}</Alert>;

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    const data = new FormData();
    Object.entries(form).forEach(([k, v]) => data.append(k, v ?? ''));
    data.append('removeImageIds', removeIds.join(','));
    files.forEach((f) => data.append('images', f));
    try {
      await api(isNew ? '/admin/products' : `/admin/products/${id}`, { method: isNew ? 'POST' : 'PUT', form: data });
      // กลับไปหน้ารายการพร้อมตัวกรองเดิม (ถ้ามาจากหน้านั้น)
      if (location.key !== 'default') navigate(-1);
      else navigate('/admin/products');
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  const totalImages = images.length + files.length;

  return (
    <form onSubmit={submit} className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <Link to="/admin/products" className="text-sm text-muted hover:text-ink">
            ← สินค้าทั้งหมด
          </Link>
          <h2 className="text-2xl font-bold">{isNew ? 'เพิ่มสินค้า' : 'แก้ไขสินค้า'}</h2>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px] lg:items-start">
        <div className="card space-y-4 p-5">
          <Input label="ชื่อสินค้า" value={form.title} onChange={set('title')} required maxLength={200} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="หมวดหมู่"
              value={form.categoryId ?? ''}
              onChange={set('categoryId')}
              options={[...categories, { id: '', name: '— ไม่มีหมวด —' }]}
              hint={<Link to="/admin/categories" className="underline underline-offset-2">จัดการหมวดหมู่</Link>}
            />
            <Select label="สภาพ" value={form.condition} onChange={set('condition')} options={meta?.conditions ?? []} />
          </div>
          <Textarea
            label="รายละเอียด"
            value={form.description}
            onChange={set('description')}
            rows={6}
            hint="บอกตำหนิให้ชัด เช่น รอยขีดข่วน มุมปกพับ ชิ้นส่วนที่หาย"
          />
          <div className="grid gap-4 sm:grid-cols-3">
            <Input label="ราคา (บาท)" type="number" min="0" step="0.01" value={form.price} onChange={set('price')} required />
            <Input
              label="ค่าส่ง (บาท)"
              type="number"
              min="0"
              step="0.01"
              value={form.shippingFee}
              onChange={set('shippingFee')}
              hint="0 = ส่งฟรี"
            />
            <Input label="จำนวน" type="number" min="0" step="1" value={form.stock} onChange={set('stock')} required />
          </div>
        </div>

        <div className="space-y-6">
          <div className="card space-y-3 p-5">
            <p className="label">รูปสินค้า ({totalImages}/8)</p>
            <div className="grid grid-cols-3 gap-2">
              {images.map((img) => (
                <Thumb
                  key={img.id}
                  src={img.url}
                  onRemove={() => {
                    setImages((list) => list.filter((i) => i.id !== img.id));
                    setRemoveIds((ids) => [...ids, img.id]);
                  }}
                />
              ))}
              {previews.map((url, i) => (
                <Thumb key={url} src={url} isNew onRemove={() => setFiles((list) => list.filter((_, j) => j !== i))} />
              ))}
              {totalImages < 8 && (
                <label className="grid aspect-square cursor-pointer place-items-center rounded-lg border-2 border-dashed border-muted text-2xl text-muted hover:border-ink hover:text-ink">
                  +
                  <input
                    type="file"
                    multiple
                    accept="image/jpeg,image/png,image/webp"
                    className="sr-only"
                    onChange={(e) => {
                      const picked = [...e.target.files].slice(0, 8 - totalImages);
                      setFiles((list) => [...list, ...picked]);
                      e.target.value = '';
                    }}
                  />
                </label>
              )}
            </div>
            <p className="text-xs text-muted">รูปแรกจะเป็นรูปหน้าปก · ไม่เกิน 15MB ต่อรูป (ระบบย่อให้อัตโนมัติ)</p>
          </div>

          <div className="card space-y-3 p-5">
            <p className="label">การแสดงผล</p>
            {[
              { id: 'active', label: 'แสดงในร้าน' },
              { id: 'hidden', label: 'ซ่อนไว้ก่อน' },
            ].map((o) => (
              <label key={o.id} className="flex items-center gap-2 text-sm text-ink">
                <input
                  type="radio"
                  name="status"
                  value={o.id}
                  checked={form.status === o.id}
                  onChange={set('status')}
                  className="size-4 accent-ink"
                />
                {o.label}
              </label>
            ))}
          </div>

          {error && <Alert tone="error">{error}</Alert>}
          <Button type="submit" size="lg" className="w-full" loading={saving}>
            {isNew ? 'ลงขาย' : 'บันทึก'}
          </Button>
        </div>
      </div>
    </form>
  );
}

function Thumb({ src, onRemove, isNew }) {
  return (
    <div className="group relative aspect-square overflow-hidden rounded-lg border-2 border-ink">
      <img src={src} alt="" className="h-full w-full object-cover" />
      {isNew && (
        <span className="absolute bottom-1 left-1 rounded bg-accent px-1 text-[10px] font-bold text-ink">ใหม่</span>
      )}
      <button
        type="button"
        onClick={onRemove}
        className="absolute right-1 top-1 grid size-6 place-items-center rounded-full border-2 border-ink bg-paper text-xs text-ink opacity-0 transition group-hover:opacity-100 max-sm:opacity-100"
        aria-label="ลบรูป"
      >
        ✕
      </button>
    </div>
  );
}

function useObjectUrls(files) {
  const [urls, setUrls] = useState([]);
  useEffect(() => {
    const next = files.map((f) => URL.createObjectURL(f));
    setUrls(next);
    return () => next.forEach((u) => URL.revokeObjectURL(u));
  }, [files]);
  return urls;
}
