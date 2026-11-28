import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import { config } from '../config.js';

/** โดเมน Clerk ของแอปนี้ อ่านจาก publishable key (pk_test_<base64 ของ "xxx.clerk.accounts.dev$">) */
function clerkHost() {
  const key = process.env.CLERK_PUBLISHABLE_KEY ?? '';
  try {
    return Buffer.from(key.split('_')[2] ?? '', 'base64').toString().replace(/\$$/, '') || null;
  } catch {
    return null;
  }
}

/** origin ที่อนุญาตให้ใช้ token ของ Clerk ได้ (กันเอา token จากเว็บอื่นมายิง API เรา) */
export const authorizedParties = [...new Set([config.clientOrigin, config.appUrl])];

const clerk = clerkHost();
// โดเมนของแอปเรา + บริการของ Clerk เอง (เช่น cdn.protect.clerk.com กันบอทตอนสมัคร, img.clerk.com รูปโปรไฟล์)
const clerkSrc = [...(clerk ? [`https://${clerk}`] : []), 'https://*.clerk.com'];

/**
 * HTTP security headers (helmet) + Content Security Policy
 * CSP กำหนดว่าหน้าเว็บโหลดสคริปต์/รูป/ฟอนต์จากที่ไหนได้บ้าง — ช่วยกัน XSS
 * มีผลกับหน้าเว็บที่ Express เสิร์ฟเอง (production) ตอน dev หน้าเว็บมาจาก Vite
 */
export const securityHeaders = helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      // static.cloudflareinsights.com = สถิติผู้เข้าชมที่ Cloudflare แทรกให้เอง (Web Analytics)
      scriptSrc: ["'self'", ...clerkSrc, 'https://challenges.cloudflare.com', 'https://static.cloudflareinsights.com'],
      // ระบบกันบอทของ Clerk ทดสอบเชื่อมต่อ *.protect.clerk.com หลายพอร์ต จึงเปิดทุกพอร์ตเฉพาะโดเมน Clerk
      connectSrc: [
        "'self'",
        ...clerkSrc,
        'https://*.clerk.com:*',
        'https://clerk-telemetry.com',
        'https://cloudflareinsights.com',
      ],
      imgSrc: ["'self'", 'data:', 'blob:', 'https://*.clerk.com'],
      // Clerk และ Tailwind ใส่ style inline
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com'],
      frameSrc: ['https://challenges.cloudflare.com'], // CAPTCHA ของหน้าสมัครสมาชิก Clerk
      workerSrc: ["'self'", 'blob:'],
      formAction: ["'self'"],
      frameAncestors: ["'none'"], // ห้ามเว็บอื่นเอาไปใส่ iframe (กัน clickjacking)
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      // บังคับ https เฉพาะตอนเว็บจริงเป็น https (localhost ใช้ http)
      upgradeInsecureRequests: config.appUrl.startsWith('https://') ? [] : null,
    },
  },
  // รูปสินค้าต้องแสดงได้จากโดเมนเราเท่านั้น
  crossOriginResourcePolicy: { policy: 'same-site' },
  // หน้าต่าง login ของ Clerk (Google ฯลฯ) ต้องคุยกับ popup ได้
  crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
  // HSTS เฉพาะ https
  strictTransportSecurity: config.appUrl.startsWith('https://') ? { maxAge: 15552000 } : false,
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
});

const tooMany = (message) => (_req, res) => res.status(429).json({ error: message });

// IP จริงของผู้ใช้: หลัง Cloudflare ใช้ CF-Connecting-IP (ไม่งั้นทุกคนจะเป็น IP ของ Cloudflare)
// ipKeyGenerator จัดกลุ่ม IPv6 เป็นช่วง /56 กันการเปลี่ยน IP หนี limit
const clientKey = (req) =>
  ipKeyGenerator((config.behindCloudflare && req.headers['cf-connecting-ip']) || req.ip);

const limiter = (windowMs, limit, message) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    keyGenerator: clientKey,
    handler: tooMany(message),
  });

// ค่าทั่วไปของ API: 300 คำขอ / นาที / IP (หน้าเว็บปกติใช้ไม่ถึง 20)
export const apiLimiter = limiter(60_000, 300, 'มีคำขอมากเกินไป กรุณารอสักครู่แล้วลองใหม่');

// การกระทำที่หนัก (สร้างออเดอร์, อัปโหลดไฟล์): 20 ครั้ง / 10 นาที / IP
export const strictLimiter = limiter(10 * 60_000, 20, 'ทำรายการบ่อยเกินไป กรุณารอสักครู่แล้วลองใหม่');
