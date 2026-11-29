import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import ChatThread from '../../components/chat/ChatThread.jsx';
import { TrashIcon } from '../../components/chat/ChatWidget.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';
import Alert from '../../components/ui/Alert.jsx';
import Spinner from '../../components/ui/Spinner.jsx';
import { useSocketEvent } from '../../context/ChatContext.jsx';
import { useFetch } from '../../lib/api.js';
import { formatDate, formatTHB } from '../../lib/format.js';

const byLatest = (a, b) => (b.lastMessageAt ?? '').localeCompare(a.lastMessageAt ?? '');

function shortTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return d.toDateString() === new Date().toDateString()
    ? d.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString('th-TH', { day: 'numeric', month: 'short' });
}

export default function AdminChat() {
  const { id } = useParams();
  const activeId = Number(id) || null;
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const { data, loading, error, setData } = useFetch(`/admin/chat${query ? `?q=${encodeURIComponent(query)}` : ''}`);
  const [detail, setDetail] = useState(null); // ข้อมูลประกอบของห้องที่เปิด (ออเดอร์ล่าสุด)

  useEffect(() => {
    const t = setTimeout(() => setQuery(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => setDetail(null), [activeId]);

  const conversations = data ?? [];
  const active = conversations.find((c) => c.id === activeId) ?? detail?.conversation;

  // อัปเดตรายการห้องแบบ realtime
  useSocketEvent(
    'chat:message',
    useCallback(
      ({ conversation }) => {
        setData((list) => {
          if (!list) return list;
          const next = list.filter((c) => c.id !== conversation.id);
          // ห้องที่เปิดดูอยู่ถือว่าอ่านแล้ว
          next.push(conversation.id === activeId ? { ...conversation, unread: 0 } : conversation);
          return next.sort(byLatest);
        });
      },
      [setData, activeId],
    ),
  );
  // ยกเลิกส่งข้อความ → ตัวอย่างข้อความล่าสุดในรายการอาจเปลี่ยน
  useSocketEvent(
    'chat:deleted',
    useCallback(
      ({ conversation }) => {
        setData((list) => list?.map((c) => (c.id === conversation.id ? { ...c, lastMessage: conversation.lastMessage } : c)));
      },
      [setData],
    ),
  );

  // ลบแชทแล้ว → เอาออกจากรายการ กลับไปหน้ารวม
  const onCleared = useCallback(() => {
    setData((list) => list?.filter((c) => c.id !== activeId));
    navigate('/admin/chat');
  }, [setData, activeId, navigate]);

  useSocketEvent(
    'chat:read',
    useCallback(
      ({ conversationId, side }) => {
        if (side !== 'seller') return;
        setData((list) => list?.map((c) => (c.id === conversationId ? { ...c, unread: 0 } : c)));
      },
      [setData],
    ),
  );

  return (
    <div className="card grid h-[calc(100dvh-13rem)] min-h-[480px] overflow-hidden md:grid-cols-[300px_1fr] xl:grid-cols-[300px_1fr_260px]">
      {/* รายชื่อห้อง */}
      <aside className={`min-h-0 flex-col border-ink md:flex md:border-r-2 ${activeId ? 'hidden' : 'flex'}`}>
        <div className="border-b-2 border-ink p-3">
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="ค้นหาชื่อหรืออีเมลลูกค้า…"
            className="input py-2 text-sm"
          />
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          {error && <Alert tone="error" className="m-3">{error.message}</Alert>}
          {loading && !data ? (
            <div className="grid h-32 place-items-center">
              <Spinner />
            </div>
          ) : conversations.length === 0 ? (
            <p className="p-6 text-center text-sm text-muted">{query ? 'ไม่พบลูกค้า' : 'ยังไม่มีลูกค้าทักแชทมา'}</p>
          ) : (
            <ul>
              {conversations.map((c) => (
                <li key={c.id}>
                  <Link
                    to={`/admin/chat/${c.id}`}
                    className={`flex items-center gap-3 border-b border-line px-3 py-3 transition ${
                      c.id === activeId ? 'bg-accent/25' : 'hover:bg-bg'
                    }`}
                  >
                    <Avatar conversation={c} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className={`truncate text-sm text-ink ${c.unread ? 'font-bold' : 'font-medium'}`}>
                          {c.customerName}
                        </span>
                        <span className="shrink-0 text-[11px] text-muted">{shortTime(c.lastMessageAt)}</span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className={`truncate text-xs ${c.unread ? 'font-semibold text-ink' : 'text-muted'}`}>
                          {c.lastMessage}
                        </span>
                        {c.unread > 0 && (
                          <span className="grid min-w-5 shrink-0 place-items-center rounded-full border-2 border-ink bg-pink px-1 text-[10px] font-bold leading-4 text-paper">
                            {c.unread}
                          </span>
                        )}
                      </div>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>

      {/* ห้องแชท */}
      <section className={`min-h-0 flex-col md:flex ${activeId ? 'flex' : 'hidden'}`}>
        {activeId ? (
          <ChatThread
            key={activeId}
            side="seller"
            conversationId={activeId}
            onLoaded={setDetail}
            onCleared={onCleared}
            header={({ clearChat, canClear }) => (
              <div className="flex items-center gap-3 border-b-2 border-ink bg-paper px-3 py-2.5">
                <button
                  onClick={() => navigate('/admin/chat')}
                  className="grid size-8 place-items-center rounded-md text-ink hover:bg-bg md:hidden"
                  aria-label="กลับไปรายชื่อ"
                >
                  ←
                </button>
                {active && <Avatar conversation={active} />}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-ink">{active?.customerName ?? '…'}</p>
                  <p className="truncate text-xs text-muted">{active?.customerEmail}</p>
                </div>
                {canClear && (
                  <button
                    onClick={clearChat}
                    className="ml-auto grid size-8 shrink-0 place-items-center rounded-md text-muted hover:bg-bg hover:text-pink"
                    aria-label="ลบแชทนี้"
                    title="ลบแชทนี้"
                  >
                    <TrashIcon />
                  </button>
                )}
              </div>
            )}
            emptyHint={<p className="mt-6 text-center text-sm text-muted">ยังไม่มีข้อความ</p>}
          />
        ) : (
          <div className="grid h-full place-items-center p-6 text-center text-sm text-muted">เลือกแชทจากรายการด้านซ้าย</div>
        )}
      </section>

      {/* ข้อมูลลูกค้า */}
      <aside className="hidden min-h-0 overflow-y-auto border-l-2 border-ink p-4 xl:block">
        {activeId && detail ? (
          <div className="space-y-4">
            <div>
              <p className="text-xs text-muted">ลูกค้า</p>
              <p className="font-semibold text-ink">{detail.conversation.customerName}</p>
              <p className="break-all text-xs text-muted">{detail.conversation.customerEmail}</p>
            </div>
            <div>
              <p className="mb-2 text-xs text-muted">ออเดอร์ล่าสุด</p>
              {detail.orders.length === 0 ? (
                <p className="text-sm text-muted">ยังไม่เคยสั่งซื้อ</p>
              ) : (
                <ul className="space-y-2">
                  {detail.orders.map((o) => (
                    <li key={o.id}>
                      <Link to={`/admin/orders/${o.id}`} className="block rounded-lg border-2 border-ink p-2 hover:shadow-hard">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs text-ink">{o.code}</span>
                          <StatusBadge status={o.status} className="text-[10px]" />
                        </div>
                        <p className="mt-1 text-xs text-muted">
                          {formatTHB(o.total)} · {formatDate(o.createdAt, false)}
                        </p>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        ) : null}
      </aside>
    </div>
  );
}

function Avatar({ conversation: c }) {
  return c.customerImage ? (
    <img src={c.customerImage} alt="" className="size-9 shrink-0 rounded-full border-2 border-ink object-cover" />
  ) : (
    <span className="grid size-9 shrink-0 place-items-center rounded-full border-2 border-ink bg-bg font-display font-bold text-ink">
      {c.customerName?.[0] ?? '?'}
    </span>
  );
}
