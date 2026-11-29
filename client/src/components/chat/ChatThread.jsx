import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useChat, useSocketEvent } from '../../context/ChatContext.jsx';
import { useApi } from '../../lib/api.js';
import Alert from '../ui/Alert.jsx';
import Spinner from '../ui/Spinner.jsx';
import Composer from './Composer.jsx';
import MessageBubble from './MessageBubble.jsx';

/**
 * ห้องแชท ใช้ร่วมกันทั้งสองฝั่ง
 * side = 'buyer' → API /chat     | side = 'seller' → API /admin/chat/:conversationId
 * header ส่งเป็นฟังก์ชันได้: header({ clearChat }) — ใช้วางปุ่ม "ลบแชท" ในแถบหัว
 * onCleared: เรียกหลังลบแชทสำเร็จ
 */
export default function ChatThread({ side, conversationId, pendingRef, onClearRef, header, emptyHint, onLoaded, onCleared }) {
  const api = useApi();
  const { socket, refreshUnread } = useChat();
  const base = side === 'buyer' ? '/chat' : `/admin/chat/${conversationId}`;

  const [messages, setMessages] = useState([]);
  const [conversation, setConversation] = useState(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [error, setError] = useState('');
  const [typing, setTyping] = useState(false);

  const scrollRef = useRef(null);
  const stickToBottom = useRef(true);
  const restoreFrom = useRef(null); // ความสูงเดิมตอนโหลดข้อความเก่า เพื่อไม่ให้หน้าจอกระโดด
  const convIdRef = useRef(conversationId);

  const markRead = useCallback(() => {
    if (document.visibilityState !== 'visible') return;
    api(side === 'buyer' ? '/chat/read' : `${base}/read`, { method: 'POST' })
      .then(refreshUnread)
      .catch(() => {});
  }, [api, side, base, refreshUnread]);

  const markReadRef = useRef(markRead);
  markReadRef.current = markRead;
  const onLoadedRef = useRef(onLoaded);
  onLoadedRef.current = onLoaded;

  // โหลดห้องแชท
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    stickToBottom.current = true;
    api(base)
      .then((data) => {
        if (cancelled) return;
        setMessages(data.messages);
        setHasMore(data.hasMore);
        setConversation(data.conversation);
        convIdRef.current = data.conversation?.id ?? conversationId;
        onLoadedRef.current?.(data);
        if (data.conversation?.unread) markReadRef.current();
      })
      .catch((err) => !cancelled && setError(err.message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [api, base, conversationId]);

  // ข้อความใหม่แบบ realtime
  useSocketEvent(
    'chat:message',
    useCallback(
      ({ message, conversation: conv }) => {
        // ผู้ซื้อได้รับเฉพาะห้องของตัวเองอยู่แล้ว ส่วนผู้ขายต้องกรองตามห้องที่เปิดอยู่
        if (side === 'seller' && message.conversationId !== conversationId) return;
        convIdRef.current = message.conversationId;
        setConversation((c) => ({ ...c, ...conv }));
        setMessages((list) => (list.some((m) => m.id === message.id) ? list : [...list, message]));
        if (message.sender !== side) {
          setTyping(false);
          markRead();
        }
      },
      [side, conversationId, markRead],
    ),
  );

  useSocketEvent(
    'chat:read',
    useCallback(
      ({ conversationId: id, side: readSide, at }) => {
        if (id !== convIdRef.current || readSide === side) return;
        setConversation((c) => (c ? { ...c, otherReadAt: at } : c));
      },
      [side],
    ),
  );

  // อีกฝั่ง (หรือแท็บอื่นของเรา) ยกเลิกส่งข้อความ
  useSocketEvent(
    'chat:deleted',
    useCallback(({ conversationId: id, messageId }) => {
      if (id !== convIdRef.current) return;
      setMessages((list) => list.map((m) => (m.id === messageId ? { ...m, deleted: true, body: '', hasImage: false, ref: null } : m)));
    }, []),
  );

  useSocketEvent(
    'chat:typing',
    useCallback(
      ({ conversationId: id }) => {
        if (side === 'seller' && id !== conversationId) return;
        setTyping(true);
      },
      [side, conversationId],
    ),
  );

  // "กำลังพิมพ์…" หายเองหลัง 3 วินาที
  useEffect(() => {
    if (!typing) return;
    const t = setTimeout(() => setTyping(false), 3000);
    return () => clearTimeout(t);
  }, [typing]);

  // กลับมาที่แท็บ → ถือว่าอ่านแล้ว
  useEffect(() => {
    const onVisible = () => document.visibilityState === 'visible' && markRead();
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [markRead]);

  // เลื่อนลงล่างสุดเมื่อมีข้อความใหม่ (ถ้าผู้ใช้ไม่ได้เลื่อนขึ้นไปอ่านของเก่า)
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    if (restoreFrom.current !== null) {
      el.scrollTop = el.scrollHeight - restoreFrom.current;
      restoreFrom.current = null;
    } else if (stickToBottom.current) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, typing, loading]);

  function onScroll() {
    const el = scrollRef.current;
    stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  }

  async function loadOlder() {
    if (!messages.length) return;
    setLoadingOlder(true);
    try {
      const data = await api(`${side === 'buyer' ? '/chat' : base}/messages?before=${messages[0].id}`);
      restoreFrom.current = scrollRef.current.scrollHeight;
      setMessages((list) => [...data.messages, ...list]);
      setHasMore(data.hasMore);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingOlder(false);
    }
  }

  async function send({ body, file, ref }) {
    const form = new FormData();
    form.append('body', body);
    if (file) form.append('image', file);
    if (ref) {
      form.append('refType', ref.type);
      form.append('refId', ref.id);
    }
    const message = await api(side === 'buyer' ? '/chat/messages' : `${base}/messages`, { method: 'POST', form });
    stickToBottom.current = true;
    setMessages((list) => (list.some((m) => m.id === message.id) ? list : [...list, message]));
  }

  async function unsend(message) {
    if (!window.confirm('ยกเลิกส่งข้อความนี้? ข้อความจะหายจากทั้งสองฝั่ง')) return;
    try {
      await api(side === 'buyer' ? `/chat/messages/${message.id}` : `${base}/messages/${message.id}`, { method: 'DELETE' });
      setMessages((list) => list.map((m) => (m.id === message.id ? { ...m, deleted: true, body: '', hasImage: false, ref: null } : m)));
    } catch (err) {
      setError(err.message);
    }
  }

  const clearChat = useCallback(async () => {
    const other = side === 'buyer' ? 'ผู้ขาย' : 'ลูกค้า';
    if (!window.confirm(`ลบประวัติแชททั้งหมด?
ข้อความจะหายจากฝั่งคุณเท่านั้น ${other}ยังเห็นอยู่`)) return;
    try {
      await api(side === 'buyer' ? '/chat/clear' : `${base}/clear`, { method: 'POST' });
      setMessages([]);
      setHasMore(false);
      refreshUnread();
      onCleared?.();
    } catch (err) {
      setError(err.message);
    }
  }, [api, side, base, refreshUnread, onCleared]);

  const emitTyping = useCallback(() => {
    socket?.emit('chat:typing', side === 'seller' ? { conversationId } : {});
  }, [socket, side, conversationId]);

  // ข้อความล่าสุดของเราที่อีกฝั่งอ่านแล้ว
  const otherReadAt = conversation?.otherReadAt;
  const lastOwnId = [...messages].reverse().find((m) => m.sender === side && !m.deleted)?.id;

  return (
    <div className="flex h-full min-h-0 flex-col">
      {typeof header === 'function' ? header({ clearChat, canClear: messages.length > 0 }) : header}
      <div ref={scrollRef} onScroll={onScroll} className="min-h-0 flex-1 overflow-y-auto px-3 py-4 sm:px-4">
        {loading ? (
          <div className="grid h-full place-items-center">
            <Spinner />
          </div>
        ) : (
          <>
            {hasMore && (
              <div className="mb-3 text-center">
                <button
                  onClick={loadOlder}
                  disabled={loadingOlder}
                  className="chip bg-paper text-xs text-ink hover:bg-bg disabled:opacity-50"
                >
                  {loadingOlder ? 'กำลังโหลด…' : 'ดูข้อความก่อนหน้า'}
                </button>
              </div>
            )}
            {messages.length === 0 && emptyHint}
            <ol className="space-y-1.5">
              {messages.map((m, i) => (
                <MessageBubble
                  key={m.id}
                  message={m}
                  mine={m.sender === side}
                  side={side}
                  prev={messages[i - 1]}
                  read={m.id === lastOwnId && otherReadAt && otherReadAt >= m.createdAt}
                  onUnsend={unsend}
                  onImageLoad={() => stickToBottom.current && (scrollRef.current.scrollTop = scrollRef.current.scrollHeight)}
                />
              ))}
            </ol>
            {typing && (
              <p className="mt-2 text-xs text-muted">
                {side === 'buyer' ? 'ผู้ขาย' : 'ลูกค้า'}กำลังพิมพ์
                <span className="animate-pulse">…</span>
              </p>
            )}
          </>
        )}
      </div>
      {error && (
        <Alert tone="error" className="mx-3 mb-2">
          {error}
        </Alert>
      )}
      <Composer onSend={send} onTyping={emitTyping} pendingRef={pendingRef} onClearRef={onClearRef} side={side} />
    </div>
  );
}
