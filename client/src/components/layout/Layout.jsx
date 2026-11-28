import { useEffect } from 'react';
import { Outlet, useNavigate } from 'react-router';
import { useShop } from '../../context/ShopContext.jsx';
import ChatWidget from '../chat/ChatWidget.jsx';
import Navbar from './Navbar.jsx';

export default function Layout() {
  const { meta } = useShop();
  const navigate = useNavigate();

  // กดแจ้งเตือนบนอุปกรณ์ขณะเว็บเปิดอยู่ → service worker ส่งลิงก์มาให้เปลี่ยนหน้า
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    const onMessage = (e) => e.data?.type === 'navigate' && navigate(e.data.url);
    navigator.serviceWorker.addEventListener('message', onMessage);
    return () => navigator.serviceWorker.removeEventListener('message', onMessage);
  }, [navigate]);
  return (
    <div className="flex min-h-dvh flex-col">
      <Navbar />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <Outlet />
      </main>
      <footer className="border-t-2 border-ink">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 pb-24 pt-6 text-sm text-muted">
          {/* เว้นที่ด้านล่าง ไม่ให้ปุ่มแชทลอยทับ */}
          <span>© {new Date().getFullYear()} {meta?.shopName}</span>
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>ชำระผ่านพร้อมเพย์ · ส่งพร้อมเลขพัสดุทุกออเดอร์</span>
            {meta?.contactUrl && (
              <a
                href={meta.contactUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-ink underline-offset-4 hover:underline"
              >
                ติดต่อเรา ↗
              </a>
            )}
          </span>
        </div>
      </footer>
      <ChatWidget />
    </div>
  );
}
