import { useAuth, useClerk } from '@clerk/react';
import { useChat } from '../../context/ChatContext.jsx';
import { useShop } from '../../context/ShopContext.jsx';

/** เปิดแชทพร้อมแนบสินค้า/ออเดอร์ไว้ในช่องพิมพ์ */
export default function AskSellerButton({ refData, children, className = '' }) {
  const { isSignedIn } = useAuth();
  const clerk = useClerk();
  const { isAdmin } = useShop();
  const { openChat } = useChat();

  // ผู้ขายไม่ต้องทักตัวเอง (null = ยังเช็คสิทธิ์ไม่เสร็จ)
  if (isAdmin !== false) return null;

  return (
    <button
      type="button"
      onClick={() => (isSignedIn ? openChat(refData) : clerk.openSignIn())}
      className={`inline-flex items-center gap-2 text-sm font-medium text-ink underline-offset-4 hover:underline ${className}`}
    >
      <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
        <path d="M4 5h16v11H9l-5 4V5Z" />
      </svg>
      {children}
    </button>
  );
}
