import { useEffect, useState } from 'react';
import { useApi } from '../../lib/api.js';
import Spinner from '../ui/Spinner.jsx';

/** รูปที่ต้องแนบ token ถึงจะดูได้ (รูปในแชท) — โหลดเป็น blob แล้วแสดง */
export default function AuthImage({ path, alt = '', className = '', onLoad }) {
  const api = useApi();
  const [url, setUrl] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let objectUrl;
    let cancelled = false;
    api(path, { raw: true })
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
  }, [api, path]);

  if (failed) return <span className="text-xs text-muted">โหลดรูปไม่สำเร็จ</span>;
  if (!url) {
    return (
      <span className="grid h-40 w-48 place-items-center">
        <Spinner className="size-5" />
      </span>
    );
  }
  return (
    <a href={url} target="_blank" rel="noreferrer">
      <img src={url} alt={alt} onLoad={onLoad} className={className} />
    </a>
  );
}
