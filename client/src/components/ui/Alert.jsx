const TONES = {
  info: 'border-ink bg-paper',
  warn: 'border-ink bg-accent/20',
  error: 'border-pink bg-pink/10 text-pink',
};

export default function Alert({ tone = 'info', title, children, className = '' }) {
  return (
    <div className={`rounded-lg border-2 px-4 py-3 text-sm ${TONES[tone]} ${className}`} role={tone === 'error' ? 'alert' : undefined}>
      {title && <p className="font-display font-semibold">{title}</p>}
      {children}
    </div>
  );
}

export function EmptyState({ title, children, action }) {
  return (
    <div className="card flex flex-col items-center gap-3 border-dashed px-6 py-14 text-center">
      <p className="font-display text-xl font-semibold text-ink">{title}</p>
      {children && <p className="max-w-sm text-muted">{children}</p>}
      {action}
    </div>
  );
}
