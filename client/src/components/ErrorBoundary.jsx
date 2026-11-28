import { Component } from 'react';

/**
 * ถ้าส่วนไหนของหน้าเว็บพัง ให้แสดงข้อความแทนการปล่อยจอขาวทั้งหน้า
 * resetKey เปลี่ยน (เช่น เปลี่ยนหน้า) → ลองแสดงใหม่
 */
export default class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('หน้าเว็บเกิดข้อผิดพลาด', error, info.componentStack);
  }

  componentDidUpdate(prev) {
    if (this.state.error && prev.resetKey !== this.props.resetKey) this.setState({ error: null });
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="mx-auto my-16 max-w-md rounded-xl border-2 border-ink bg-paper p-6 text-center shadow-hard">
        <p className="font-display text-xl font-bold text-ink">เกิดข้อผิดพลาดบางอย่าง</p>
        <p className="mt-2 text-sm text-body">
          ลองโหลดหน้านี้ใหม่อีกครั้ง ถ้ายังเป็นอยู่ ทักแชทหรือติดต่อผู้ขายได้เลย
        </p>
        <div className="mt-5 flex justify-center gap-3">
          <button
            onClick={() => window.location.reload()}
            className="rounded-lg border-2 border-ink bg-accent px-4 py-2 font-display font-semibold text-ink"
          >
            โหลดใหม่
          </button>
          <a href="/" className="rounded-lg border-2 border-ink px-4 py-2 font-display font-semibold text-ink">
            กลับหน้าแรก
          </a>
        </div>
      </div>
    );
  }
}
