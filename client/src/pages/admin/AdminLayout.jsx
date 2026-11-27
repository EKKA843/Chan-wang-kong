import { NavLink, Outlet } from 'react-router';
import { useChat } from '../../context/ChatContext.jsx';

const tabs = [
  { to: '/admin', label: 'ภาพรวม', end: true },
  { to: '/admin/chat', label: 'แชท', chat: true },
  { to: '/admin/orders', label: 'คำสั่งซื้อ' },
  { to: '/admin/products', label: 'สินค้า' },
  { to: '/admin/categories', label: 'หมวดหมู่' },
  { to: '/admin/profile', label: 'โปรไฟล์ผู้ขาย' },
];

export default function AdminLayout() {
  const { unread } = useChat();
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold">หลังร้าน</h1>
        <nav className="flex max-w-full overflow-x-auto whitespace-nowrap rounded-lg border-2 border-ink bg-paper p-1">
          {tabs.map((t) => (
            <NavLink
              key={t.to}
              to={t.to}
              end={t.end}
              className={({ isActive }) =>
                `rounded-md px-3 py-1.5 text-sm font-medium transition ${isActive ? 'bg-ink text-paper' : 'text-ink hover:bg-bg'}`
              }
            >
              {t.label}
              {t.chat && unread > 0 && (
                <span className="ml-1.5 rounded-full bg-pink px-1.5 text-[11px] font-bold text-paper">{unread}</span>
              )}
            </NavLink>
          ))}
        </nav>
      </div>
      <Outlet />
    </div>
  );
}
