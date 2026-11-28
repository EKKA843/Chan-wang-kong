import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router';
import { SignInButton, UserButton, useAuth } from '@clerk/react';
import { useCart } from '../../context/CartContext.jsx';
import { useChat } from '../../context/ChatContext.jsx';
import { useShop } from '../../context/ShopContext.jsx';
import NotificationBell from '../notifications/NotificationBell.jsx';

const navCls = ({ isActive }) =>
  `rounded-md px-2.5 py-1.5 text-sm font-medium transition ${isActive ? 'bg-ink text-paper' : 'text-ink hover:bg-ink/5'}`;

const mobileCls = ({ isActive }) =>
  `flex items-center gap-3 rounded-lg px-3 py-3 font-medium transition ${isActive ? 'bg-ink text-paper' : 'text-ink hover:bg-bg'}`;

export default function Navbar() {
  const { isSignedIn, isLoaded } = useAuth();
  const { meta, isAdmin } = useShop();
  const { count } = useCart();
  const { unread } = useChat();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();

  // ปิดเมนูเมื่อเปลี่ยนหน้า
  useEffect(() => setOpen(false), [pathname]);

  // ระหว่างเปิดเมนู: กด Esc เพื่อปิด และล็อกไม่ให้หน้าด้านหลังเลื่อน
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open]);

  return (
    <header className="sticky top-0 z-30 border-b-2 border-ink bg-bg/90 backdrop-blur">
      <div className="relative mx-auto flex h-16 max-w-6xl items-center gap-2 px-4 sm:gap-3">
        <Link to="/" className="mr-auto flex min-w-0 items-center gap-2">
          <span className="grid size-8 shrink-0 place-items-center rounded-md border-2 border-ink bg-accent font-display text-lg font-bold text-ink">
            {meta?.shopName?.[0] ?? '•'}
          </span>
          <span className="truncate font-display text-lg font-bold text-ink">{meta?.shopName}</span>
        </Link>

        {/* เมนูเต็มบนจอใหญ่ */}
        <nav className="hidden items-center gap-1 md:flex">
          <NavLink to="/" end className={navCls}>
            สินค้า
          </NavLink>
          {isSignedIn && (
            <NavLink to="/orders" className={navCls}>
              ออเดอร์ของฉัน
            </NavLink>
          )}
          {meta?.contactUrl && (
            <a
              href={meta.contactUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-md px-2.5 py-1.5 text-sm font-medium text-ink transition hover:bg-ink/5"
            >
              ติดต่อเรา
            </a>
          )}
          {isAdmin && (
            <NavLink to="/admin" className={(s) => `relative ${navCls(s)}`}>
              หลังร้าน
              <Badge count={unread} className="absolute -right-1.5 -top-1.5" />
            </NavLink>
          )}
        </nav>

        {isSignedIn && <NotificationBell />}

        <Link
          to="/cart"
          className="relative grid size-10 shrink-0 place-items-center rounded-lg border-2 border-ink bg-paper text-ink transition hover:shadow-hard"
          aria-label="ตะกร้า"
        >
          <Icon d={ICONS.bag} className="size-5" />
          {count > 0 && (
            <span className="absolute -right-2 -top-2 grid min-w-5 place-items-center rounded-full border-2 border-ink bg-pink px-1 text-[11px] font-bold leading-4 text-paper">
              {count}
            </span>
          )}
        </Link>

        {isLoaded &&
          (isSignedIn ? (
            <span className="grid shrink-0 place-items-center">
              <UserButton>
                <UserButton.MenuItems>
                  <UserButton.Link label="ออเดอร์ของฉัน" href="/orders" labelIcon={<Icon d={ICONS.box} />} />
                  <UserButton.Link label="ที่อยู่ของฉัน" href="/addresses" labelIcon={<Icon d={ICONS.pin} />} />
                </UserButton.MenuItems>
              </UserButton>
            </span>
          ) : (
            <SignInButton mode="modal">
              <button className="hidden rounded-lg border-2 border-ink bg-ink px-3 py-2 text-sm font-semibold text-paper transition hover:bg-body md:block">
                เข้าสู่ระบบ
              </button>
            </SignInButton>
          ))}

        {/* ปุ่มแฮมเบอร์เกอร์บนจอเล็ก */}
        <button
          onClick={() => setOpen((o) => !o)}
          className="relative grid size-10 shrink-0 place-items-center rounded-lg border-2 border-ink bg-paper text-ink md:hidden"
          aria-label={open ? 'ปิดเมนู' : 'เปิดเมนู'}
          aria-expanded={open}
          aria-controls="mobile-menu"
        >
          <span className="relative block h-3.5 w-5">
            <span className={`absolute left-0 h-0.5 w-5 rounded bg-ink transition-all ${open ? 'top-1.5 rotate-45' : 'top-0'}`} />
            <span className={`absolute left-0 top-1.5 h-0.5 w-5 rounded bg-ink transition-opacity ${open ? 'opacity-0' : ''}`} />
            <span className={`absolute left-0 h-0.5 w-5 rounded bg-ink transition-all ${open ? 'top-1.5 -rotate-45' : 'top-3'}`} />
          </span>
          {/* มีแชทใหม่แต่เมนูหลังร้านซ่อนอยู่ในแฮมเบอร์เกอร์ */}
          {!open && isAdmin && unread > 0 && (
            <span className="absolute -right-1 -top-1 size-3 rounded-full border-2 border-ink bg-pink" />
          )}
        </button>
      </div>

      {/* เมนูบนจอเล็ก */}
      {open && (
        <>
          {/* ใช้ absolute แทน fixed เพราะ backdrop-blur ของ header ทำให้ fixed อ้างอิงกับ header */}
          <div
            className="absolute inset-x-0 top-full z-20 h-[calc(100dvh-4rem)] bg-ink/30 md:hidden"
            onClick={() => setOpen(false)}
          />
          <nav
            id="mobile-menu"
            // กดลิงก์ไหนก็ปิดเมนู (รวมลิงก์ไปหน้าเดิมที่ pathname ไม่เปลี่ยน)
            onClick={(e) => e.target.closest('a') && setOpen(false)}
            className="absolute inset-x-0 top-full z-30 border-b-2 border-ink bg-paper px-4 pb-4 pt-2 shadow-hard md:hidden"
          >
            <ul className="space-y-1">
              <li>
                <NavLink to="/" end className={mobileCls}>
                  <Icon d={ICONS.grid} />
                  สินค้าทั้งหมด
                </NavLink>
              </li>
              {isSignedIn && (
                <>
                  <li>
                    <NavLink to="/orders" className={mobileCls}>
                      <Icon d={ICONS.box} />
                      ออเดอร์ของฉัน
                    </NavLink>
                  </li>
                  <li>
                    <NavLink to="/addresses" className={mobileCls}>
                      <Icon d={ICONS.pin} />
                      ที่อยู่ของฉัน
                    </NavLink>
                  </li>
                </>
              )}
              {isAdmin && (
                <li>
                  <NavLink to="/admin" className={mobileCls}>
                    <Icon d={ICONS.store} />
                    หลังร้าน
                    <Badge count={unread} className="ml-auto" />
                  </NavLink>
                </li>
              )}
              {meta?.contactUrl && (
                <li>
                  <a href={meta.contactUrl} target="_blank" rel="noopener noreferrer" className={mobileCls({})}>
                    <Icon d={ICONS.chat} />
                    ติดต่อเรา
                    <span className="ml-auto text-muted">↗</span>
                  </a>
                </li>
              )}
            </ul>
            {isLoaded && !isSignedIn && (
              <SignInButton mode="modal">
                <button className="mt-3 w-full rounded-lg border-2 border-ink bg-ink px-4 py-3 font-display font-semibold text-paper">
                  เข้าสู่ระบบ / สมัครสมาชิก
                </button>
              </SignInButton>
            )}
          </nav>
        </>
      )}
    </header>
  );
}

function Badge({ count, className = '' }) {
  if (!count) return null;
  return (
    <span
      className={`grid min-w-4 place-items-center rounded-full border-2 border-ink bg-pink px-0.5 text-[10px] font-bold leading-3 text-paper ${className}`}
    >
      {count}
    </span>
  );
}

const ICONS = {
  bag: 'M5 8h14l-1.2 11.2a1 1 0 0 1-1 .8H7.2a1 1 0 0 1-1-.8L5 8Zm4 0V6a3 3 0 0 1 6 0v2',
  box: 'M3 7.5 12 3l9 4.5v9L12 21l-9-4.5v-9Zm0 0L12 12m0 0 9-4.5M12 12v9',
  pin: 'M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21Zm0-9a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z',
  grid: 'M4 4h7v7H4V4Zm9 0h7v7h-7V4ZM4 13h7v7H4v-7Zm9 0h7v7h-7v-7Z',
  store: 'M4 10v10h16V10M3 10l2-6h14l2 6H3Zm6 10v-5h6v5',
  chat: 'M4 5h16v11H9l-5 4V5Z',
};

function Icon({ d, className = 'size-4' }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
      <path d={d} />
    </svg>
  );
}
