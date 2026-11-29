import { verifyToken } from '@clerk/express';
import { Server } from 'socket.io';
import { config } from './config.js';
import { isAdmin } from './middleware/auth.js';
import { authorizedParties } from './middleware/security.js';
import { findConversationByUser, getConversationRow, serializeConversation } from './services/chat.js';
import { events as bus } from './utils/events.js';

// ห้อง socket: "user:<id>" = ผู้ใช้แต่ละคน (ทุกแท็บ), "sellers" = แอดมินทุกคน
let io = null;

export function initRealtime(httpServer) {
  io = new Server(httpServer, { cors: { origin: config.clientOrigin } });

  // ยืนยันตัวตนด้วย Clerk session token ที่ client ส่งมาตอนเชื่อมต่อ
  io.use(async (socket, next) => {
    try {
      const payload = await verifyToken(socket.handshake.auth?.token, {
        secretKey: process.env.CLERK_SECRET_KEY,
        authorizedParties,
      });
      socket.data.userId = payload.sub;
      socket.data.isAdmin = isAdmin(payload.sub);
      next();
    } catch {
      next(new Error('unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    const { userId, isAdmin: admin } = socket.data;
    socket.join(`user:${userId}`);
    if (admin) socket.join('sellers');

    // "กำลังพิมพ์…" ส่งต่อให้อีกฝั่งเท่านั้น ไม่บันทึก
    socket.on('chat:typing', (payload = {}) => {
      if (admin && payload.conversationId) {
        const c = getConversationRow(Number(payload.conversationId));
        if (c) io.to(`user:${c.user_id}`).emit('chat:typing', { conversationId: c.id });
      } else if (!admin) {
        const c = findConversationByUser(userId);
        if (c) io.to('sellers').emit('chat:typing', { conversationId: c.id });
      }
    });
  });
}

/** แจ้งข้อความใหม่ให้ผู้ซื้อและผู้ขาย (แต่ละฝั่งได้ตัวนับ unread ของตัวเอง) */
/** ผู้ใช้เปิดเว็บค้างไว้อยู่ไหม (มี socket เชื่อมต่ออย่างน้อย 1 แท็บ) */
export const isOnline = (userId) => (io?.sockets.adapter.rooms.get(`user:${userId}`)?.size ?? 0) > 0;

/** ส่ง event ให้ผู้ใช้คนหนึ่ง (ทุกแท็บที่เปิดอยู่) */
export function emitToUser(userId, event, data) {
  io?.to(`user:${userId}`).emit(event, data);
}

export function emitMessage(conversationId, message) {
  const c = getConversationRow(conversationId);
  bus.emit('chat', { conversation: c, message });
  if (!io) return;
  io.to(`user:${c.user_id}`).emit('chat:message', { message, conversation: serializeConversation(c) });
  io.to('sellers').emit('chat:message', { message, conversation: serializeConversation(c, { forSeller: true }) });
}

/** ยกเลิกส่งข้อความ → ลบออกจากหน้าจอทั้งสองฝั่ง */
export function emitDeleted(conversation, messageId) {
  if (!io) return;
  const payload = { conversationId: conversation.id, messageId };
  io.to(`user:${conversation.user_id}`).emit('chat:deleted', { ...payload, conversation: serializeConversation(conversation) });
  io.to('sellers').emit('chat:deleted', { ...payload, conversation: serializeConversation(conversation, { forSeller: true }) });
}

/** side = ฝั่งที่เพิ่งอ่าน */
export function emitRead(conversationId, side, at) {
  if (!io) return;
  const c = getConversationRow(conversationId);
  io.to(`user:${c.user_id}`).to('sellers').emit('chat:read', { conversationId, side, at });
}
