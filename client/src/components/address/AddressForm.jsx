import { useState } from 'react';
import { useApi } from '../../lib/api.js';
import Alert from '../ui/Alert.jsx';
import Button from '../ui/Button.jsx';
import { Input } from '../ui/Field.jsx';

const EMPTY = {
  label: '',
  name: '',
  phone: '',
  address: '',
  subdistrict: '',
  district: '',
  province: '',
  postcode: '',
  isDefault: false,
};
const LABELS = ['บ้าน', 'ที่ทำงาน', 'หอพัก'];

/** ฟอร์มเพิ่ม/แก้ที่อยู่ — บันทึกลงสมุดที่อยู่ผ่าน API แล้วคืนที่อยู่ที่บันทึกผ่าน onSaved */
export default function AddressForm({ initial, onSaved, onCancel, submitLabel = 'บันทึกที่อยู่', showDefault = true }) {
  const api = useApi();
  const [form, setForm] = useState(() => ({ ...EMPTY, ...initial }));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const saved = await api(initial?.id ? `/addresses/${initial.id}` : '/addresses', {
        method: initial?.id ? 'PUT' : 'POST',
        body: form,
      });
      onSaved(saved);
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div>
        <span className="label">ชื่อเรียก (ไม่บังคับ)</span>
        <div className="flex flex-wrap items-center gap-2">
          {LABELS.map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => setForm((f) => ({ ...f, label: f.label === l ? '' : l }))}
              className={`chip ${form.label === l ? 'bg-ink text-paper' : 'bg-paper text-ink hover:bg-accent'}`}
            >
              {l}
            </button>
          ))}
          <input
            value={LABELS.includes(form.label) ? '' : form.label}
            onChange={set('label')}
            placeholder="หรือพิมพ์เอง"
            maxLength={40}
            className="input w-36 py-1.5 text-sm"
          />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="ชื่อ-นามสกุลผู้รับ" value={form.name} onChange={set('name')} required autoComplete="name" />
        <Input
          label="เบอร์โทร"
          value={form.phone}
          onChange={set('phone')}
          required
          inputMode="tel"
          autoComplete="tel"
          placeholder="08x-xxx-xxxx"
        />
      </div>
      <Input
        label="บ้านเลขที่ / หมู่ / ซอย / ถนน"
        value={form.address}
        onChange={set('address')}
        required
        autoComplete="street-address"
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="ตำบล / แขวง" value={form.subdistrict} onChange={set('subdistrict')} required />
        <Input label="อำเภอ / เขต" value={form.district} onChange={set('district')} required />
        <Input label="จังหวัด" value={form.province} onChange={set('province')} required />
        <Input
          label="รหัสไปรษณีย์"
          value={form.postcode}
          onChange={set('postcode')}
          required
          inputMode="numeric"
          maxLength={5}
          pattern="\d{5}"
          autoComplete="postal-code"
        />
      </div>
      {showDefault && !initial?.isDefault && (
        <label className="flex items-center gap-2 text-sm text-ink">
          <input
            type="checkbox"
            checked={form.isDefault}
            onChange={(e) => setForm((f) => ({ ...f, isDefault: e.target.checked }))}
            className="size-4 accent-ink"
          />
          ตั้งเป็นที่อยู่หลัก
        </label>
      )}
      {error && <Alert tone="error">{error}</Alert>}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" loading={saving}>
          {submitLabel}
        </Button>
        {onCancel && (
          <Button type="button" variant="ghost" onClick={onCancel}>
            ยกเลิก
          </Button>
        )}
      </div>
    </form>
  );
}
