import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import SellerAvatar from '../../components/seller/SellerAvatar.jsx';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import { Input, Textarea } from '../../components/ui/Field.jsx';
import { PageLoader } from '../../components/ui/Spinner.jsx';
import { useApi, useFetch } from '../../lib/api.js';

export default function AdminProfile() {
  const api = useApi();
  const { data: profile, loading, error, setData } = useFetch('/admin/profile');
  const [form, setForm] = useState({ displayName: '', bio: '', contactUrl: '' });
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [removeAvatar, setRemoveAvatar] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);

  useEffect(() => {
    if (profile) setForm({ displayName: profile.displayName, bio: profile.bio, contactUrl: profile.contactUrl });
  }, [profile]);

  useEffect(() => {
    if (!file) return setPreview(null);
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  if (loading && !profile) return <PageLoader />;
  if (error) return <Alert tone="error">{error.message}</Alert>;

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  // รูปที่จะแสดงในตัวอย่าง: รูปใหม่ > ลบรูปที่อัปโหลด (กลับไปใช้รูป Clerk/ตัวอักษร) > รูปเดิม
  const avatar = preview ?? (removeAvatar ? null : profile.avatar);

  async function submit(e) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    const data = new FormData();
    Object.entries(form).forEach(([k, v]) => data.append(k, v));
    if (file) data.append('avatar', file);
    if (removeAvatar) data.append('removeAvatar', 'true');
    try {
      setData(await api('/admin/profile', { method: 'PUT', form: data }));
      setFile(null);
      setRemoveAvatar(false);
      setMessage({ tone: 'info', text: 'บันทึกโปรไฟล์แล้ว' });
    } catch (err) {
      setMessage({ tone: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-6 lg:grid-cols-[1fr_320px] lg:items-start">
      <div className="card space-y-4 p-5">
        <div>
          <h2 className="text-xl font-semibold">โปรไฟล์ผู้ขาย</h2>
          <p className="text-sm text-muted">แสดงในหน้าสินค้าทุกชิ้นของคุณ และในหน้าโปรไฟล์ผู้ขาย</p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <SellerAvatar seller={{ ...profile, displayName: form.displayName, avatar }} size="lg" />
          <div className="flex flex-wrap gap-2">
            <label className="cursor-pointer rounded-lg border-2 border-ink px-3 py-1.5 text-sm font-medium text-ink hover:bg-bg">
              เปลี่ยนรูป
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={(e) => {
                  setFile(e.target.files[0] ?? null);
                  setRemoveAvatar(false);
                  e.target.value = '';
                }}
              />
            </label>
            {(file || (profile.hasUploadedAvatar && !removeAvatar)) && (
              <button
                type="button"
                onClick={() => {
                  setFile(null);
                  if (profile.hasUploadedAvatar) setRemoveAvatar(true);
                }}
                className="px-2 text-sm text-muted hover:text-pink"
              >
                ลบรูปที่อัปโหลด
              </button>
            )}
          </div>
        </div>

        <Input label="ชื่อที่แสดง" value={form.displayName} onChange={set('displayName')} required maxLength={60} />
        <Textarea
          label="แนะนำตัว"
          value={form.bio}
          onChange={set('bio')}
          rows={4}
          maxLength={500}
          hint="เช่น ขายของสะสมส่วนตัว แพ็กกันกระแทกอย่างดี ส่งภายใน 1–2 วันหลังโอน"
        />
        <Input
          label="ลิงก์ติดต่อ (ไม่บังคับ)"
          value={form.contactUrl}
          onChange={set('contactUrl')}
          type="url"
          placeholder="https://www.facebook.com/…"
          hint="แสดงเป็นปุ่ม “ช่องทางติดต่ออื่น” ในหน้าโปรไฟล์ผู้ขาย"
        />

        {message && <Alert tone={message.tone}>{message.text}</Alert>}
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" loading={saving}>
            บันทึกโปรไฟล์
          </Button>
          <Link to={`/sellers/${profile.id}`} className="text-sm text-muted underline-offset-4 hover:text-ink hover:underline">
            ดูหน้าโปรไฟล์ที่ลูกค้าเห็น ↗
          </Link>
        </div>
      </div>

      <div className="card space-y-2 p-5 text-sm">
        <p className="label">ตัวเลขของคุณ</p>
        <p>
          วางขายอยู่ <strong className="text-ink">{profile.activeCount}</strong> ชิ้น
        </p>
        <p>
          ขายไปแล้ว <strong className="text-ink">{profile.soldCount}</strong> ชิ้น
        </p>
        <p className="pt-2 text-xs text-muted">สินค้าที่คุณลงขายจะผูกกับโปรไฟล์นี้อัตโนมัติ</p>
      </div>
    </form>
  );
}
