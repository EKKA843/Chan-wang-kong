import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { useAuth } from '@clerk/react';
import { useSocketEvent } from '../../context/ChatContext.jsx';
import { useApi, useFetch } from '../../lib/api.js';
import { disablePush, enablePush, getPushState, resyncPush } from '../../lib/push.js';

function timeAgo(iso) {
  const s = Math.max(0, (Date.now() - new Date(iso)) / 1000);
  if (s < 60) return 'เมื่อสักครู่';
  if (s < 3600) return `${Math.floor(s / 60)} นาทีที่แล้ว`;
  if (s < 86400) return `${Math.floor(s / 3600)} ชั่วโมงที่แล้ว`;
  if (s < 7 * 86400) return `${Math.floor(s / 86400)} วันที่แล้ว`;
  return new Date(iso).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' });
}

/** กระดิ่งแจ้งเตือน: รายการแจ้งเตือนในเว็บ + เปิด/ปิดการแจ้งเตือนบนอุปกรณ์ */
export default function NotificationBell() {
  const api = useApi();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { userId } = useAuth();
  const { data, setData } = useFetch('/notifications');
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  const items = data?.items ?? [];
  const unread = data?.unread ?? 0;

  // แจ้งเตือนใหม่แบบ realtime
  useSocketEvent(
    'notification',
    useCallback(
      (n) =>
        setData((d) =>
          d && !d.items.some((x) => x.id === n.id) ? { items: [n, ...d.items].slice(0, 30), unread: d.unread + 1 } : d,
        ),
      [setData],
    ),
  );

  useEffect(() => {
    if (userId) resyncPush(api);
  }, [api, userId]);

  useEffect(() => setOpen(false), [pathname]);

  // ปิดเมื่อคลิกข้างนอก / กด Esc
  useEffect(() => {
    if (!open) return;
    const onClick = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onClick);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  async function markRead(id) {
    setData(await api('/notifications/read', { method: 'POST', body: id ? { id } : {} }));
  }

  function openItem(n) {
    if (!n.readAt) markRead(n.id).catch(() => {});
    setOpen(false);
    if (n.url) navigate(n.url);
  }

  return (
    // จอเล็ก: กล่องแจ้งเตือนกว้างเต็มแถบเมนู (ยึดกับ header) / จอใหญ่: ยึดกับปุ่มกระดิ่ง
    <div ref={ref} className="shrink-0 sm:relative">
      <button
        onClick={() => setOpen((o) => !o)}
        className="relative grid size-10 place-items-center rounded-lg border-2 border-ink bg-paper text-ink transition hover:shadow-hard"
        aria-label={unread ? `การแจ้งเตือน (${unread} ใหม่)` : 'การแจ้งเตือน'}
        aria-expanded={open}
      >
        <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
          <path d="M6 9a6 6 0 1 1 12 0c0 6 2 7.5 2 7.5H4S6 15 6 9Zm4 11a2 2 0 0 0 4 0" />
        </svg>
        {unread > 0 && (
          <span className="absolute -right-2 -top-2 grid min-w-5 place-items-center rounded-full border-2 border-ink bg-pink px-1 text-[11px] font-bold leading-4 text-paper">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute top-full z-40 mt-2 overflow-hidden rounded-xl border-2 border-ink bg-paper shadow-hard-lg max-sm:inset-x-4 sm:right-0 sm:w-[360px]">
          <div className="flex items-center justify-between border-b-2 border-ink px-4 py-3">
            <p className="font-display font-semibold text-ink">การแจ้งเตือน</p>
            {unread > 0 && (
              <button onClick={() => markRead()} className="text-xs font-medium text-ink underline-offset-4 hover:underline">
                อ่านทั้งหมด
              </button>
            )}
          </div>

          <ul className="max-h-[min(420px,60dvh)] divide-y divide-line overflow-y-auto">
            {items.length === 0 && <li className="px-4 py-10 text-center text-sm text-muted">ยังไม่มีการแจ้งเตือน</li>}
            {items.map((n) => (
              <li key={n.id}>
                <button
                  onClick={() => openItem(n)}
                  className={`flex w-full gap-3 px-4 py-3 text-left transition hover:bg-bg ${n.readAt ? '' : 'bg-accent/10'}`}
                >
                  <span className={`mt-1.5 size-2 shrink-0 rounded-full ${n.readAt ? 'bg-transparent' : 'bg-pink'}`} />
                  <span className="min-w-0 flex-1">
                    <span className={`block text-sm text-ink ${n.readAt ? '' : 'font-semibold'}`}>{n.title}</span>
                    {n.body && <span className="block whitespace-pre-line text-xs text-body">{n.body}</span>}
                    <span className="mt-0.5 block text-[11px] text-muted">{timeAgo(n.createdAt)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>

          <PushToggle />
        </div>
      )}
    </div>
  );
}

function PushToggle() {
  const api = useApi();
  const [state, setState] = useState('loading');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    getPushState().then(setState);
  }, []);

  async function toggle() {
    setBusy(true);
    setError('');
    try {
      if (state === 'enabled') await disablePush(api);
      else await enablePush(api);
    } catch (err) {
      setError(err.message);
    } finally {
      setState(await getPushState());
      setBusy(false);
    }
  }

  if (state === 'loading') return null;

  return (
    <div className="space-y-1.5 border-t-2 border-ink bg-bg px-4 py-3 text-xs">
      {state === 'unsupported' ? (
        <p className="text-muted">
          เบราว์เซอร์นี้ไม่รองรับการแจ้งเตือน — บน iPhone ให้กด “แชร์ → เพิ่มไปยังหน้าจอโฮม” แล้วเปิดเว็บจากไอคอนนั้น
        </p>
      ) : state === 'denied' ? (
        <p className="text-muted">การแจ้งเตือนถูกบล็อกไว้ เปิดได้ที่การตั้งค่าเว็บไซต์ของเบราว์เซอร์ (ไอคอนแม่กุญแจข้างแถบที่อยู่)</p>
      ) : (
        <div className="flex items-center justify-between gap-3">
          <span className="text-body">
            {state === 'enabled' ? 'แจ้งเตือนบนอุปกรณ์นี้: เปิดอยู่' : 'รับแจ้งเตือนแม้ปิดเว็บอยู่'}
          </span>
          <button
            onClick={toggle}
            disabled={busy}
            className={`shrink-0 rounded-md border-2 border-ink px-2.5 py-1 font-semibold text-ink transition disabled:opacity-50 ${
              state === 'enabled' ? 'bg-paper hover:bg-bg' : 'bg-accent hover:-translate-y-px'
            }`}
          >
            {busy ? '…' : state === 'enabled' ? 'ปิด' : 'เปิดแจ้งเตือน'}
          </button>
        </div>
      )}
      {error && <p className="text-pink">{error}</p>}
    </div>
  );
}
