import { formatDate } from '../../lib/format.js';

export default function OrderTimeline({ events }) {
  const list = [...events].reverse();
  return (
    <div className="card p-5">
      <h2 className="mb-4 text-lg font-semibold">ประวัติคำสั่งซื้อ</h2>
      <ol className="relative space-y-4 border-l-2 border-ink pl-5">
        {list.map((e, i) => (
          <li key={i} className="relative">
            <span
              className={`absolute -left-[27px] top-1.5 size-3 rounded-full border-2 border-ink ${i === 0 ? 'bg-accent' : 'bg-paper'}`}
            />
            <p className={`text-sm ${i === 0 ? 'font-semibold text-ink' : ''}`}>{e.message}</p>
            <p className="text-xs text-muted">{formatDate(e.createdAt)}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
