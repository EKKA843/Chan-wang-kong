import { useEffect, useState } from 'react';
import { useApi } from '../../lib/api.js';
import Spinner from '../ui/Spinner.jsx';

/** สลิปไม่ได้เปิด public จึงต้องโหลดผ่าน API พร้อม token แล้วแปลงเป็น blob URL */
export default function SlipImage({ orderId, version, className = '' }) {
  const api = useApi();
  const [url, setUrl] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let objectUrl;
    let cancelled = false;
    api(`/orders/${orderId}/slip`, { raw: true })
      .then((res) => res.blob())
      .then((blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [api, orderId, version]);

  if (failed) return <p className="text-sm text-muted">โหลดรูปสลิปไม่สำเร็จ</p>;
  if (!url) return <Spinner />;
  return (
    <a href={url} target="_blank" rel="noreferrer">
      <img src={url} alt="สลิปการโอน" className={`rounded-lg border-2 border-ink object-contain ${className}`} />
    </a>
  );
}
