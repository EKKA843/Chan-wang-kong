import { useEffect, useRef, useState } from 'react';
import RefCard from './RefCard.jsx';

export default function Composer({ onSend, onTyping, pendingRef, onClearRef, side }) {
  const [body, setBody] = useState('');
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const textRef = useRef(null);
  const lastTyping = useRef(0);

  useEffect(() => {
    if (!file) return setPreview(null);
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  // ขยายช่องพิมพ์ตามจำนวนบรรทัด (สูงสุด ~5 บรรทัด)
  useEffect(() => {
    const el = textRef.current;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 132)}px`;
  }, [body]);

  useEffect(() => {
    if (pendingRef) textRef.current?.focus();
  }, [pendingRef]);

  const canSend = !sending && (body.trim() || file || pendingRef);

  async function submit(e) {
    e?.preventDefault();
    if (!canSend) return;
    setSending(true);
    setError('');
    try {
      await onSend({ body: body.trim(), file, ref: pendingRef });
      setBody('');
      setFile(null);
      onClearRef?.();
      textRef.current?.focus();
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  }

  function onKeyDown(e) {
    // Enter = ส่ง, Shift+Enter = ขึ้นบรรทัดใหม่ (ไม่ส่งระหว่างกำลังเลือกคำจาก IME)
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit();
    }
  }

  function onChange(e) {
    setBody(e.target.value);
    if (Date.now() - lastTyping.current > 2000) {
      lastTyping.current = Date.now();
      onTyping?.();
    }
  }

  return (
    <form onSubmit={submit} className="space-y-2 border-t-2 border-ink bg-paper p-2.5">
      {(pendingRef || preview) && (
        <div className="flex flex-wrap items-center gap-2">
          {pendingRef && <RefCard refData={pendingRef} side={side} onRemove={onClearRef} />}
          {preview && (
            <div className="relative">
              <img src={preview} alt="" className="h-16 rounded-md border-2 border-ink object-cover" />
              <button
                type="button"
                onClick={() => setFile(null)}
                className="absolute -right-2 -top-2 grid size-5 place-items-center rounded-full border-2 border-ink bg-paper text-[10px]"
                aria-label="เอารูปออก"
              >
                ✕
              </button>
            </div>
          )}
        </div>
      )}
      {error && <p className="px-1 text-xs text-pink">{error}</p>}
      <div className="flex items-end gap-2">
        <label
          className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-lg border-2 border-ink text-ink hover:bg-bg"
          title="แนบรูป"
        >
          <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
            <rect x="3" y="5" width="18" height="14" rx="2" />
            <circle cx="9" cy="10" r="1.6" />
            <path d="m4 18 5-5 4 4 3-3 4 4" />
          </svg>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            onChange={(e) => {
              setFile(e.target.files[0] ?? null);
              e.target.value = '';
            }}
          />
        </label>
        <textarea
          ref={textRef}
          rows={1}
          value={body}
          onChange={onChange}
          onKeyDown={onKeyDown}
          placeholder="พิมพ์ข้อความ…"
          maxLength={2000}
          className="input min-h-10 resize-none py-2 leading-snug"
        />
        <button
          type="submit"
          disabled={!canSend}
          className="grid size-10 shrink-0 place-items-center rounded-lg border-2 border-ink bg-accent text-ink transition disabled:opacity-40"
          aria-label="ส่ง"
        >
          <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round">
            <path d="M4 12 20 4l-6 16-3-7-7-1Z" />
          </svg>
        </button>
      </div>
    </form>
  );
}
