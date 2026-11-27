import { useState } from 'react';
import { Link } from 'react-router';
import Alert, { EmptyState } from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import { PageLoader } from '../../components/ui/Spinner.jsx';
import { useShop } from '../../context/ShopContext.jsx';
import { useApi, useFetch } from '../../lib/api.js';

export default function AdminCategories() {
  const api = useApi();
  const { reloadCategories } = useShop();
  const { data: categories, loading, error, setData } = useFetch('/admin/categories');
  const [name, setName] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState('');
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');

  if (loading && !categories) return <PageLoader />;
  if (error) return <Alert tone="error">{error.message}</Alert>;

  // ทุก endpoint คืนรายการหมวดล่าสุดกลับมา
  async function run(path, method, body) {
    setBusy(true);
    setActionError('');
    try {
      setData(await api(path, { method, body }));
      reloadCategories();
      return true;
    } catch (err) {
      setActionError(err.message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function add(e) {
    e.preventDefault();
    if (await run('/admin/categories', 'POST', { name })) setName('');
  }

  async function rename(e) {
    e.preventDefault();
    if (await run(`/admin/categories/${editingId}`, 'PUT', { name: editName })) setEditingId(null);
  }

  function move(index, dir) {
    const ids = categories.map((c) => c.id);
    [ids[index], ids[index + dir]] = [ids[index + dir], ids[index]];
    run('/admin/categories-order', 'PUT', { ids });
  }

  function remove(c) {
    const msg = c.productCount
      ? `ลบหมวด "${c.name}"?\nสินค้า ${c.productCount} ชิ้นในหมวดนี้จะไม่ถูกลบ แต่จะกลายเป็น "ไม่มีหมวด"`
      : `ลบหมวด "${c.name}"?`;
    if (window.confirm(msg)) run(`/admin/categories/${c.id}`, 'DELETE');
  }

  return (
    <div className="max-w-2xl space-y-4">
      <form onSubmit={add} className="card flex gap-3 p-4">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="ชื่อหมวดใหม่ เช่น การ์ตูน, การ์ดสะสม"
          maxLength={50}
          required
          className="input"
        />
        <Button type="submit" disabled={busy || !name.trim()} className="shrink-0">
          + เพิ่ม
        </Button>
      </form>

      {actionError && <Alert tone="error">{actionError}</Alert>}

      {categories.length === 0 ? (
        <EmptyState title="ยังไม่มีหมวดหมู่">สินค้าทั้งหมดจะแสดงรวมกันในหน้าร้าน</EmptyState>
      ) : (
        <ul className="card divide-y-2 divide-ink">
          {categories.map((c, i) => (
            <li key={c.id} className="flex items-center gap-3 p-3">
              <div className="flex flex-col">
                <button
                  onClick={() => move(i, -1)}
                  disabled={busy || i === 0}
                  className="px-1 text-xs leading-4 text-ink disabled:opacity-20"
                  aria-label="เลื่อนขึ้น"
                >
                  ▲
                </button>
                <button
                  onClick={() => move(i, 1)}
                  disabled={busy || i === categories.length - 1}
                  className="px-1 text-xs leading-4 text-ink disabled:opacity-20"
                  aria-label="เลื่อนลง"
                >
                  ▼
                </button>
              </div>

              {editingId === c.id ? (
                <form onSubmit={rename} className="flex flex-1 gap-2">
                  <input
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    maxLength={50}
                    required
                    autoFocus
                    className="input py-1.5"
                  />
                  <Button type="submit" size="sm" disabled={busy}>
                    บันทึก
                  </Button>
                  <Button type="button" size="sm" variant="ghost" onClick={() => setEditingId(null)}>
                    ยกเลิก
                  </Button>
                </form>
              ) : (
                <>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-ink">{c.name}</p>
                    <Link
                      to={`/admin/products?category=${c.id}`}
                      className="text-xs text-muted underline-offset-2 hover:text-ink hover:underline"
                    >
                      {c.productCount} สินค้า
                    </Link>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setEditingId(c.id);
                      setEditName(c.name);
                    }}
                  >
                    เปลี่ยนชื่อ
                  </Button>
                  <button onClick={() => remove(c)} disabled={busy} className="px-2 text-sm text-muted hover:text-pink">
                    ลบ
                  </button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs text-muted">ลำดับนี้คือลำดับที่แสดงในหน้าร้าน · หมวดที่ไม่มีสินค้าจะไม่แสดงให้ลูกค้าเห็น</p>
    </div>
  );
}
