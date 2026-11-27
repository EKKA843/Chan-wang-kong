const SIZES = { sm: 'size-6 text-[11px]', md: 'size-11 text-lg', lg: 'size-20 text-3xl sm:size-24' };

export default function SellerAvatar({ seller, size = 'md', className = '' }) {
  const cls = `${SIZES[size]} shrink-0 rounded-full border-2 border-ink ${className}`;
  if (seller?.avatar) return <img src={seller.avatar} alt="" className={`${cls} object-cover`} />;
  return (
    <span className={`${cls} grid place-items-center bg-accent font-display font-bold text-ink`}>
      {seller?.displayName?.[0] ?? '?'}
    </span>
  );
}
