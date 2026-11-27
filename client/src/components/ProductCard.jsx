import { Link } from 'react-router';
import { nameOf, useShop } from '../context/ShopContext.jsx';
import { formatTHB } from '../lib/format.js';
import ProductImage from './ProductImage.jsx';
import SellerAvatar from './seller/SellerAvatar.jsx';

export default function ProductCard({ product }) {
  const { meta } = useShop();
  const soldOut = product.stock <= 0;

  return (
    <Link
      to={`/products/${product.id}`}
      className="group card flex flex-col overflow-hidden transition-all duration-150 hover:-translate-y-1 hover:shadow-hard-lg"
    >
      <div className="relative aspect-[4/5] overflow-hidden border-b-2 border-ink">
        <ProductImage
          src={product.images[0]?.url}
          alt={product.title}
          className={`transition-transform duration-300 group-hover:scale-[1.03] ${soldOut ? 'grayscale' : ''}`}
        />
        {soldOut && (
          <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 -rotate-12 rounded border-[3px] border-pink bg-paper/90 px-3 py-1 font-display text-lg font-bold tracking-wider text-pink">
            ขายแล้ว
          </span>
        )}
        <span className="absolute left-2 top-2 rounded-md border-2 border-ink bg-paper px-1.5 py-0.5 text-[11px] font-medium text-ink">
          {nameOf(meta?.conditions, product.condition)}
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-2 p-3">
        <h3 className="line-clamp-2 text-[15px] font-semibold leading-snug">{product.title}</h3>
        {product.seller && (
          <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted">
            <SellerAvatar seller={product.seller} size="sm" className="border" />
            <span className="truncate">{product.seller.displayName}</span>
          </span>
        )}
        <div className="mt-auto flex items-end justify-between gap-2">
          <span className="font-display text-xl font-bold text-ink">{formatTHB(product.price)}</span>
          {!soldOut && product.stock > 1 && <span className="text-xs text-muted">เหลือ {product.stock}</span>}
        </div>
      </div>
    </Link>
  );
}
