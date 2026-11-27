import { Link } from 'react-router';
import { formatTHB } from '../../lib/format.js';
import ProductImage from '../ProductImage.jsx';
import StatusBadge from '../StatusBadge.jsx';

/** การ์ดสินค้า/ออเดอร์ที่แนบมากับข้อความ */
export default function RefCard({ refData, side, onRemove }) {
  const isProduct = refData.type === 'product';
  const to = isProduct
    ? `/products/${refData.id}`
    : side === 'seller'
      ? `/admin/orders/${refData.id}`
      : `/orders/${refData.id}`;

  const content = (
    <>
      {isProduct ? (
        <span className="size-11 shrink-0 overflow-hidden rounded-md border-2 border-ink">
          <ProductImage src={refData.image} alt="" />
        </span>
      ) : (
        <span className="grid size-11 shrink-0 place-items-center rounded-md border-2 border-ink bg-bg font-mono text-[10px] text-ink">
          ORDER
        </span>
      )}
      <span className="min-w-0 flex-1 text-left">
        <span className="line-clamp-1 text-sm font-medium text-ink">{isProduct ? refData.title : refData.code}</span>
        <span className="flex items-center gap-2 text-xs text-muted">
          {formatTHB(isProduct ? refData.price : refData.total)}
          {!isProduct && <StatusBadge status={refData.status} className="text-[10px]" />}
        </span>
      </span>
    </>
  );

  if (onRemove) {
    return (
      <div className="flex items-center gap-2 rounded-lg border-2 border-ink bg-paper p-1.5">
        {content}
        <button type="button" onClick={onRemove} className="px-2 text-muted hover:text-pink" aria-label="เอาออก">
          ✕
        </button>
      </div>
    );
  }
  return (
    <Link to={to} className="flex w-60 max-w-full items-center gap-2 rounded-lg border-2 border-ink bg-paper p-1.5 hover:shadow-hard">
      {content}
    </Link>
  );
}
