import Button from '../components/ui/Button.jsx';
import { EmptyState } from '../components/ui/Alert.jsx';

export default function NotFound() {
  return (
    <EmptyState title="ไม่พบหน้านี้" action={<Button to="/">กลับหน้าแรก</Button>}>
      ลิงก์อาจผิด หรือหน้านี้ถูกลบไปแล้ว
    </EmptyState>
  );
}
