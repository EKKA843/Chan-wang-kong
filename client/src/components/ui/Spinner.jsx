export default function Spinner({ className = 'size-6' }) {
  return (
    <span
      className={`inline-block animate-spin rounded-full border-2 border-current border-r-transparent ${className}`}
      aria-label="กำลังโหลด"
    />
  );
}

export function PageLoader() {
  return (
    <div className="grid min-h-[40vh] place-items-center text-ink">
      <Spinner />
    </div>
  );
}
