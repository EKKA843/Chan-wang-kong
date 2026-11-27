// รูปสินค้า — ถ้าไม่มีรูปจะแสดงกรอบลายเส้น แทน placeholder ทั่วไป
export default function ProductImage({ src, alt, className = '' }) {
  if (src) {
    return <img src={src} alt={alt} loading="lazy" className={`h-full w-full object-cover ${className}`} />;
  }
  return (
    <div
      className={`grid h-full w-full place-items-center bg-bg ${className}`}
      style={{
        backgroundImage: 'repeating-linear-gradient(-45deg, transparent 0 10px, rgba(13,13,13,.06) 10px 11px)',
      }}
    >
      <span className="rounded border-2 border-ink bg-paper px-2 py-0.5 font-mono text-[10px] uppercase text-ink">
        no photo
      </span>
    </div>
  );
}
