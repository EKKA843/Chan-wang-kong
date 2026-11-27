import { SignInButton, useAuth } from '@clerk/react';
import { useShop } from '../context/ShopContext.jsx';
import Button from './ui/Button.jsx';
import { EmptyState } from './ui/Alert.jsx';
import { PageLoader } from './ui/Spinner.jsx';

export default function RequireAuth({ admin = false, children }) {
  const { isLoaded, isSignedIn, userId } = useAuth();
  const { isAdmin } = useShop();

  if (!isLoaded) return <PageLoader />;

  if (!isSignedIn) {
    return (
      <EmptyState
        title="เข้าสู่ระบบก่อนนะ"
        action={
          <SignInButton mode="modal">
            <Button>เข้าสู่ระบบ / สมัครสมาชิก</Button>
          </SignInButton>
        }
      >
        ต้องเข้าสู่ระบบเพื่อสั่งซื้อและติดตามสถานะพัสดุของคุณ
      </EmptyState>
    );
  }

  if (admin && isAdmin === null) return <PageLoader />;
  if (admin && !isAdmin) {
    return (
      <EmptyState title="หน้านี้สำหรับผู้ขายเท่านั้น">
        บัญชีนี้ไม่มีสิทธิ์เข้าหลังร้าน — ถ้าคุณคือเจ้าของร้าน ให้ใส่ User ID ด้านล่างใน{' '}
        <code className="font-mono">ADMIN_USER_IDS</code> ของ server/.env แล้วรีสตาร์ต server
        <code className="mt-3 block select-all rounded-lg border-2 border-ink bg-bg px-3 py-2 font-mono text-sm text-ink">
          {userId}
        </code>
      </EmptyState>
    );
  }

  return children;
}
