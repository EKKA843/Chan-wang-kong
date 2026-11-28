import { clerkMiddleware, getAuth, clerkClient } from '@clerk/express';
import { config } from '../config.js';
import { HttpError } from '../utils/http.js';
import { authorizedParties } from './security.js';

// รับเฉพาะ token ที่ออกให้หน้าเว็บของเราเอง
export const clerk = clerkMiddleware({ authorizedParties });

export const isAdmin = (userId) => !!userId && config.adminUserIds.includes(userId);

export function requireUser(req, _res, next) {
  const { userId } = getAuth(req);
  if (!userId) throw new HttpError(401, 'กรุณาเข้าสู่ระบบก่อน');
  req.userId = userId;
  req.isAdmin = isAdmin(userId);
  next();
}

export function requireAdmin(req, res, next) {
  requireUser(req, res, () => {
    if (!req.isAdmin) throw new HttpError(403, 'เฉพาะผู้ขายเท่านั้น');
    next();
  });
}

export async function getUserEmail(userId) {
  try {
    const user = await clerkClient.users.getUser(userId);
    return user.primaryEmailAddress?.emailAddress ?? null;
  } catch {
    return null;
  }
}
