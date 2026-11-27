import { useState } from 'react';
import AddressForm from '../components/address/AddressForm.jsx';
import AddressSummary from '../components/address/AddressSummary.jsx';
import Alert, { EmptyState } from '../components/ui/Alert.jsx';
import Button from '../components/ui/Button.jsx';
import { PageLoader } from '../components/ui/Spinner.jsx';
import { useApi, useFetch } from '../lib/api.js';

export default function Addresses() {
  const api = useApi();
  const { data: addresses, loading, error, reload, setData } = useFetch('/addresses');
  const [editing, setEditing] = useState(null); // null | 'new' | address
  const [actionError, setActionError] = useState('');

  if (loading && !addresses) return <PageLoader />;
  if (error) return <Alert tone="error">{error.message}</Alert>;

  async function run(path, method) {
    setActionError('');
    try {
      setData(await api(path, { method }));
    } catch (err) {
      setActionError(err.message);
    }
  }

  function remove(a) {
    if (window.confirm(`ลบที่อยู่ของ ${a.name}?`)) run(`/addresses/${a.id}`, 'DELETE');
  }

  const saved = () => {
    setEditing(null);
    reload();
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">ที่อยู่ของฉัน</h1>
          <p className="text-sm text-muted">บันทึกไว้ได้หลายที่ แล้วเลือกตอนสั่งซื้อ</p>
        </div>
        {editing === null && addresses.length > 0 && (
          <Button onClick={() => setEditing('new')}>+ เพิ่มที่อยู่</Button>
        )}
      </div>

      {actionError && <Alert tone="error">{actionError}</Alert>}

      {editing === 'new' && (
        <div className="card-shadow p-5">
          <h2 className="mb-4 text-lg font-semibold">เพิ่มที่อยู่ใหม่</h2>
          <AddressForm onSaved={saved} onCancel={() => setEditing(null)} />
        </div>
      )}

      {addresses.length === 0 && editing === null ? (
        <EmptyState title="ยังไม่มีที่อยู่" action={<Button onClick={() => setEditing('new')}>เพิ่มที่อยู่แรก</Button>}>
          เพิ่มไว้ครั้งเดียว ตอนสั่งซื้อครั้งต่อไปแค่กดเลือก
        </EmptyState>
      ) : (
        <ul className="space-y-3">
          {addresses.map((a) =>
            editing?.id === a.id ? (
              <li key={a.id} className="card-shadow p-5">
                <h2 className="mb-4 text-lg font-semibold">แก้ไขที่อยู่</h2>
                <AddressForm initial={a} onSaved={saved} onCancel={() => setEditing(null)} />
              </li>
            ) : (
              <li key={a.id} className={`card flex flex-col gap-3 p-4 sm:flex-row sm:items-start ${a.isDefault ? 'shadow-hard' : ''}`}>
                <div className="flex-1">
                  <AddressSummary address={a} />
                </div>
                <div className="flex shrink-0 flex-wrap gap-1">
                  {!a.isDefault && (
                    <Button variant="ghost" size="sm" onClick={() => run(`/addresses/${a.id}/default`, 'POST')}>
                      ตั้งเป็นหลัก
                    </Button>
                  )}
                  <Button variant="ghost" size="sm" onClick={() => setEditing(a)}>
                    แก้ไข
                  </Button>
                  <button onClick={() => remove(a)} className="px-2 text-sm text-muted hover:text-pink">
                    ลบ
                  </button>
                </div>
              </li>
            ),
          )}
        </ul>
      )}
    </div>
  );
}
