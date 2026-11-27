import { useState } from 'react';
import { formatDate } from '../../lib/format.js';

export default function TrackingCard({ order, children }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(order.trackingNumber);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard ไม่รองรับ */
    }
  }

  return (
    <div className="card-shadow p-5">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">ข้อมูลพัสดุ</h2>
        {order.shippedAt && <span className="text-xs text-muted">ส่งเมื่อ {formatDate(order.shippedAt)}</span>}
      </div>
      <p className="text-sm text-muted">{order.carrierName}</p>
      <div className="mt-1 flex flex-wrap items-center gap-3">
        <span className="font-mono text-2xl tracking-wide text-ink">{order.trackingNumber}</span>
        <button onClick={copy} className="chip bg-paper text-xs text-ink hover:bg-bg">
          {copied ? 'คัดลอกแล้ว' : 'คัดลอก'}
        </button>
      </div>
      <div className="mt-4 flex flex-wrap gap-3">
        {order.trackingUrl ? (
          <a
            href={order.trackingUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 rounded-lg border-2 border-ink bg-ink px-4 py-2.5 font-display font-semibold text-paper hover:bg-body"
          >
            ติดตามพัสดุ ↗
          </a>
        ) : (
          <p className="text-sm text-muted">คัดลอกเลขพัสดุไปตรวจสอบที่เว็บไซต์ของขนส่ง</p>
        )}
        {children}
      </div>
    </div>
  );
}
