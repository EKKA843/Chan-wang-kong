import AuthImage from './AuthImage.jsx';
import RefCard from './RefCard.jsx';

const time = (iso) => new Date(iso).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });

function dayLabel(iso) {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date(Date.now() - 86_400_000);
  if (d.toDateString() === today.toDateString()) return 'วันนี้';
  if (d.toDateString() === yesterday.toDateString()) return 'เมื่อวาน';
  return d.toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function MessageBubble({ message: m, mine, side, prev, read, onImageLoad, onUnsend }) {
  const newDay = !prev || new Date(prev.createdAt).toDateString() !== new Date(m.createdAt).toDateString();
  // ข้อความต่อเนื่องจากคนเดิมภายใน 2 นาที → ชิดกัน
  const grouped = !newDay && prev?.sender === m.sender && new Date(m.createdAt) - new Date(prev.createdAt) < 120_000;

  return (
    <>
      {newDay && (
        <li className="my-3 flex items-center gap-3 text-[11px] text-muted">
          <span className="h-px flex-1 bg-line" />
          {dayLabel(m.createdAt)}
          <span className="h-px flex-1 bg-line" />
        </li>
      )}
      <li className={`group flex flex-col ${mine ? 'items-end' : 'items-start'} ${grouped ? '' : 'pt-1.5'}`}>
        <div className={`flex max-w-[85%] flex-col gap-1.5 ${mine ? 'items-end' : 'items-start'}`}>
          {m.deleted && (
            <p className="rounded-2xl border-2 border-dashed border-line px-3 py-2 text-sm italic text-muted">
              {mine ? 'คุณยกเลิกข้อความแล้ว' : 'ข้อความถูกยกเลิกแล้ว'}
            </p>
          )}
          {m.ref && <RefCard refData={m.ref} side={side} />}
          {m.hasImage && (
            <AuthImage
              path={`/chat/messages/${m.id}/image`}
              alt="รูปในแชท"
              onLoad={onImageLoad}
              className="max-h-64 max-w-full rounded-lg border-2 border-ink object-contain"
            />
          )}
          {m.body && (
            <p
              className={`whitespace-pre-wrap break-words rounded-2xl border-2 border-ink px-3 py-2 text-[15px] leading-snug ${
                mine ? 'rounded-br-md bg-accent text-ink' : 'rounded-bl-md bg-paper text-ink'
              }`}
            >
              {m.body}
            </p>
          )}
        </div>
        <span className="mt-0.5 px-1 text-[10px] text-muted">
          {time(m.createdAt)}
          {read && ' · อ่านแล้ว'}
          {mine && !m.deleted && onUnsend && (
            <>
              {' · '}
              {/* มือถือเห็นตลอด / จอใหญ่เห็นตอนชี้ที่ข้อความ */}
              <button
                type="button"
                onClick={() => onUnsend(m)}
                className="text-muted underline-offset-2 hover:text-pink hover:underline sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100"
              >
                ยกเลิกส่ง
              </button>
            </>
          )}
        </span>
      </li>
    </>
  );
}
