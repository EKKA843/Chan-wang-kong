import { useEffect, useState } from 'react';
import { useApi } from '../../lib/api.js';
import { formatTHB } from '../../lib/format.js';
import Alert from '../ui/Alert.jsx';
import Button from '../ui/Button.jsx';

function useCountdown(iso) {
  const [left, setLeft] = useState(() => new Date(iso) - Date.now());
  useEffect(() => {
    const t = setInterval(() => setLeft(new Date(iso) - Date.now()), 1000);
    return () => clearInterval(t);
  }, [iso]);
  return Math.max(0, left);
}

const pad = (n) => String(n).padStart(2, '0');

export default function PaymentPanel({ order, onUpdated, rejectedReason }) {
  const left = useCountdown(order.expiresAt);
  const minutes = Math.floor(left / 60000);
  const seconds = Math.floor((left % 60000) / 1000);
  const { payment } = order;

  return (
    <div className="card-shadow overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b-2 border-ink bg-accent px-5 py-3">
        <h2 className="text-lg font-bold">โอนเงินผ่านพร้อมเพย์</h2>
        <span className="font-mono text-sm text-ink" title="เวลาที่เหลือก่อนออเดอร์ถูกยกเลิก">
          {left > 0 ? `เหลือ ${pad(minutes)}:${pad(seconds)}` : 'หมดเวลา'}
        </span>
      </div>

      <div className="grid gap-6 p-5 md:grid-cols-[auto_1fr]">
        <div className="mx-auto w-full max-w-60 space-y-2">
          {payment ? (
            <>
              <div className="rounded-lg border-2 border-ink bg-white p-2">
                <img src={payment.qr} alt="QR พร้อมเพย์" className="aspect-square w-full" />
              </div>
              <a
                href={payment.qr}
                download={`promptpay-${order.code}.png`}
                className="block text-center text-sm font-medium text-ink underline underline-offset-4"
              >
                บันทึกรูป QR
              </a>
            </>
          ) : (
            <Alert tone="error">ร้านยังไม่ได้ตั้งค่าพร้อมเพย์ กรุณาติดต่อผู้ขาย</Alert>
          )}
        </div>

        <div className="space-y-4">
          <div>
            <p className="text-sm text-muted">ยอดที่ต้องโอน</p>
            <p className="font-display text-4xl font-bold text-ink">{formatTHB(order.total)}</p>
          </div>
          {payment && (
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
              <dt className="text-muted">ชื่อบัญชี</dt>
              <dd className="font-medium text-ink">{payment.accountName || '-'}</dd>
              <dt className="text-muted">พร้อมเพย์</dt>
              <dd className="font-mono text-ink">{payment.accountId}</dd>
              <dt className="text-muted">อ้างอิง</dt>
              <dd className="font-mono text-ink">{order.code}</dd>
            </dl>
          )}
          <ol className="list-decimal space-y-1 pl-5 text-sm">
            <li>เปิดแอปธนาคาร แล้วสแกน QR (ยอดเงินจะขึ้นให้อัตโนมัติ)</li>
            <li>ตรวจชื่อบัญชีให้ตรงกับด้านบนก่อนยืนยัน</li>
            <li>บันทึกสลิป แล้วแนบด้านล่างนี้</li>
          </ol>
        </div>
      </div>

      <div className="border-t-2 border-ink p-5">
        {rejectedReason && (
          <Alert tone="error" title="สลิปก่อนหน้าไม่ผ่าน" className="mb-4">
            {rejectedReason}
          </Alert>
        )}
        <SlipUpload orderId={order.id} onUploaded={onUpdated} />
      </div>
    </div>
  );
}

function SlipUpload({ orderId, onUploaded }) {
  const api = useApi();
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!file) return setPreview(null);
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  async function upload() {
    setError('');
    setUploading(true);
    try {
      const form = new FormData();
      form.append('slip', file);
      await api(`/orders/${orderId}/slip`, { method: 'POST', form });
      onUploaded();
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-3">
      <p className="font-display font-semibold text-ink">แนบสลิปการโอน</p>
      <label
        className={`flex cursor-pointer items-center gap-4 rounded-lg border-2 border-dashed p-4 transition ${
          file ? 'border-ink bg-paper' : 'border-muted hover:border-ink hover:bg-paper'
        }`}
      >
        {preview ? (
          <img src={preview} alt="ตัวอย่างสลิป" className="h-24 w-auto rounded border-2 border-ink object-contain" />
        ) : (
          <span className="grid size-12 place-items-center rounded-lg border-2 border-ink bg-bg text-xl text-ink">+</span>
        )}
        <span className="text-sm">
          {file ? (
            <>
              <span className="font-medium text-ink">{file.name}</span>
              <br />
              <span className="text-muted">กดเพื่อเปลี่ยนรูป</span>
            </>
          ) : (
            'เลือกรูปสลิป (JPG, PNG ไม่เกิน 15MB)'
          )}
        </span>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          onChange={(e) => setFile(e.target.files[0] ?? null)}
        />
      </label>
      {error && <Alert tone="error">{error}</Alert>}
      <Button onClick={upload} disabled={!file} loading={uploading} className="w-full sm:w-auto">
        ส่งสลิปให้ผู้ขายตรวจสอบ
      </Button>
    </div>
  );
}
