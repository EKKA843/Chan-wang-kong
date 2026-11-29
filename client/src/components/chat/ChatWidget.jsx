import { useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { useAuth, useClerk } from '@clerk/react';
import { useChat } from '../../context/ChatContext.jsx';
import { useShop } from '../../context/ShopContext.jsx';
import ChatThread from './ChatThread.jsx';

/** ปุ่มแชทลอยมุมขวาล่าง + หน้าต่างแชทกับผู้ขาย (สำหรับผู้ซื้อ) */
export default function ChatWidget() {
  const { isSignedIn, isLoaded } = useAuth();
  const clerk = useClerk();
  const { isAdmin, meta } = useShop();
  const { unread, widget, openChat, closeChat, clearPendingRef } = useChat();
  const { pathname, search } = useLocation();
  const navigate = useNavigate();

  // ลิงก์ ?chat=1 (เช่น จากการแจ้งเตือนข้อความใหม่) → เปิดหน้าต่างแชทให้เลย
  useEffect(() => {
    const params = new URLSearchParams(search);
    if (params.get('chat') !== '1' || !isSignedIn || isAdmin !== false) return;
    openChat();
    params.delete('chat');
    navigate({ pathname, search: params.toString() }, { replace: true });
  }, [search, pathname, isSignedIn, isAdmin, openChat, navigate]);

  // ปิดหน้าต่างด้วย Esc
  useEffect(() => {
    if (!widget.open) return;
    const onKey = (e) => e.key === 'Escape' && closeChat();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [widget.open, closeChat]);

  // รอให้รู้ก่อนว่าเป็นผู้ซื้อหรือผู้ขาย ไม่งั้นปุ่มจะโผล่แวบหนึ่งแล้วเปลี่ยน
  if (!isLoaded || isAdmin === null || pathname.startsWith('/admin')) return null;

  // ผู้ขาย: ปุ่มลัดไปกล่องแชทลูกค้าในหลังร้าน
  if (isAdmin) {
    return (
      <Link
        to="/admin/chat"
        className="fixed bottom-5 right-5 z-40 flex items-center gap-2 rounded-full border-2 border-ink bg-ink px-4 py-3 font-display font-semibold text-paper shadow-hard transition hover:-translate-y-0.5"
      >
        <ChatIcon />
        <span className="hidden sm:inline">แชทลูกค้า</span>
        <UnreadBadge count={unread} />
      </Link>
    );
  }

  function toggle() {
    if (!isSignedIn) return clerk.openSignIn();
    widget.open ? closeChat() : openChat();
  }

  return (
    <>
      {widget.open && isSignedIn && (
        <div
          role="dialog"
          aria-label="แชทกับผู้ขาย"
          className="fixed inset-0 z-40 flex flex-col overflow-hidden bg-bg sm:inset-auto sm:bottom-24 sm:right-5 sm:h-[min(600px,calc(100dvh-8rem))] sm:w-[380px] sm:rounded-xl sm:border-2 sm:border-ink sm:shadow-hard-lg"
        >
          <ChatThread
            side="buyer"
            pendingRef={widget.pendingRef}
            onClearRef={clearPendingRef}
            header={({ clearChat, canClear }) => (
              <div className="flex items-center gap-3 border-b-2 border-ink bg-paper px-4 py-3">
                <span className="grid size-9 place-items-center rounded-full border-2 border-ink bg-accent font-display font-bold text-ink">
                  {meta?.shopName?.[0] ?? '•'}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-display font-semibold leading-tight text-ink">{meta?.shopName}</p>
                  <p className="text-xs text-muted">ผู้ขายจะตอบกลับในแชทนี้</p>
                </div>
                {canClear && (
                  <button
                    onClick={clearChat}
                    className="grid size-8 place-items-center rounded-md text-muted hover:bg-bg hover:text-pink"
                    aria-label="ลบแชท"
                    title="ลบแชท"
                  >
                    <TrashIcon />
                  </button>
                )}
                <button onClick={closeChat} className="grid size-8 place-items-center rounded-md text-ink hover:bg-bg" aria-label="ปิดแชท">
                  ✕
                </button>
              </div>
            )}
            emptyHint={
              <div className="mx-auto mt-6 max-w-64 text-center text-sm text-muted">
                สอบถามเรื่องสินค้า ขอดูรูปเพิ่ม หรือถามสถานะออเดอร์ได้เลย ผู้ขายจะตอบกลับที่นี่
              </div>
            }
          />
        </div>
      )}

      <button
        onClick={toggle}
        className={`fixed bottom-5 right-5 z-40 items-center gap-2 rounded-full border-2 border-ink bg-ink px-4 py-3 font-display font-semibold text-paper shadow-hard transition hover:-translate-y-0.5 ${
          widget.open ? 'hidden sm:flex' : 'flex'
        }`}
        aria-label="แชทกับผู้ขาย"
      >
        <ChatIcon />
        <span className="hidden sm:inline">{widget.open ? 'ปิดแชท' : 'แชทกับผู้ขาย'}</span>
        <UnreadBadge count={unread} />
      </button>
    </>
  );
}

export function TrashIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
    </svg>
  );
}

function ChatIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
      <path d="M4 5h16v11H9l-5 4V5Z" />
    </svg>
  );
}

function UnreadBadge({ count }) {
  if (!count) return null;
  return (
    <span className="absolute -right-1 -top-1 grid min-w-5 place-items-center rounded-full border-2 border-ink bg-pink px-1 text-[11px] font-bold leading-4 text-paper">
      {count}
    </span>
  );
}
