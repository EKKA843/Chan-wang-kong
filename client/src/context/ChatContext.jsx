import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '@clerk/react';
import { io } from 'socket.io-client';
import { useApi } from '../lib/api.js';
import { useShop } from './ShopContext.jsx';

const ChatContext = createContext(null);

/**
 * เชื่อม socket ตอนล็อกอิน + เก็บจำนวนข้อความที่ยังไม่อ่าน + สถานะหน้าต่างแชทของผู้ซื้อ
 * ผู้ขาย (isAdmin) ใช้หน้า /admin/chat แทนหน้าต่างแชท
 */
export function ChatProvider({ children }) {
  const api = useApi();
  const { isSignedIn, getToken } = useAuth();
  const { isAdmin } = useShop();
  const [socket, setSocket] = useState(null);
  const [unread, setUnread] = useState(0);
  const [widget, setWidget] = useState({ open: false, pendingRef: null });

  const tokenRef = useRef(getToken);
  tokenRef.current = getToken;

  useEffect(() => {
    if (!isSignedIn) return;
    // auth เป็นฟังก์ชัน → ขอ token ใหม่ทุกครั้งที่เชื่อมต่อ/เชื่อมต่อใหม่
    const s = io({ auth: (cb) => tokenRef.current().then((token) => cb({ token })) });
    setSocket(s);
    return () => {
      s.disconnect();
      setSocket(null);
    };
  }, [isSignedIn]);

  const refreshUnread = useCallback(() => {
    if (!isSignedIn || isAdmin === null) return;
    api(isAdmin ? '/admin/chat/unread' : '/chat/unread')
      .then((r) => setUnread(r.unread))
      .catch(() => {});
  }, [api, isSignedIn, isAdmin]);

  useEffect(() => {
    if (!isSignedIn) return setUnread(0);
    refreshUnread();
  }, [isSignedIn, refreshUnread]);

  useEffect(() => {
    if (!socket) return;
    socket.on('chat:message', refreshUnread);
    socket.on('chat:read', refreshUnread);
    socket.on('connect', refreshUnread); // ตามข้อความที่พลาดไปตอนหลุด
    return () => {
      socket.off('chat:message', refreshUnread);
      socket.off('chat:read', refreshUnread);
      socket.off('connect', refreshUnread);
    };
  }, [socket, refreshUnread]);

  // แสดงจำนวนข้อความใหม่ที่แท็บของเบราว์เซอร์
  useEffect(() => {
    const base = document.title.replace(/^\(\d+\) /, '');
    document.title = unread > 0 ? `(${unread}) ${base}` : base;
  }, [unread]);

  const openChat = useCallback((pendingRef = null) => setWidget({ open: true, pendingRef }), []);
  const closeChat = useCallback(() => setWidget((w) => ({ ...w, open: false })), []);
  const clearPendingRef = useCallback(() => setWidget((w) => ({ ...w, pendingRef: null })), []);

  const value = useMemo(
    () => ({ socket, unread, refreshUnread, widget, openChat, closeChat, clearPendingRef }),
    [socket, unread, refreshUnread, widget, openChat, closeChat, clearPendingRef],
  );
  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
}

export const useChat = () => useContext(ChatContext);

/** ฟัง event ของ socket ภายใน component */
export function useSocketEvent(event, handler) {
  const { socket } = useChat();
  useEffect(() => {
    if (!socket) return;
    socket.on(event, handler);
    return () => socket.off(event, handler);
  }, [socket, event, handler]);
}
