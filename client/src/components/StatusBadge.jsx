import { ORDER_STATUS } from '../lib/status.js';

const TONES = {
  accent: 'bg-accent text-ink',
  warn: 'bg-[#ffe3a3] text-ink',
  ink: 'bg-ink text-paper',
  blue: 'bg-[#c9dcff] text-ink',
  green: 'bg-[#c8efc9] text-ink',
  pink: 'bg-pink text-paper',
};

export default function StatusBadge({ status, className = '' }) {
  const s = ORDER_STATUS[status] ?? { label: status, tone: 'ink' };
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-md border-2 border-ink px-2 py-0.5 text-xs font-semibold ${TONES[s.tone]} ${className}`}
    >
      {s.label}
    </span>
  );
}
