import { Link } from 'react-router';
import SellerAvatar from './SellerAvatar.jsx';

/** การ์ดผู้ขายในหน้าสินค้า */
export default function SellerCard({ seller, children }) {
  if (!seller) return null;
  return (
    <div className="card flex flex-wrap items-center gap-3 p-3">
      <Link to={`/sellers/${seller.id}`} className="flex min-w-0 flex-1 items-center gap-3">
        <SellerAvatar seller={seller} />
        <span className="min-w-0">
          <span className="block text-xs text-muted">ผู้ขาย</span>
          <span className="block truncate font-display font-semibold text-ink">{seller.displayName}</span>
        </span>
      </Link>
      <div className="flex items-center gap-3">
        {children}
        <Link
          to={`/sellers/${seller.id}`}
          className="rounded-lg border-2 border-ink px-3 py-1.5 text-sm font-medium text-ink transition hover:bg-bg"
        >
          ดูโปรไฟล์
        </Link>
      </div>
    </div>
  );
}
