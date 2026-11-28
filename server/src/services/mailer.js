import nodemailer from 'nodemailer';
import { config } from '../config.js';

// ส่งอีเมลเฉพาะเมื่อตั้งค่า SMTP ไว้ใน .env — ถ้าไม่ได้ตั้งจะข้ามไปเงียบๆ
const { host, port, user, pass, from } = config.smtp;
const transport = host
  ? nodemailer.createTransport({ host, port, secure: port === 465, auth: user ? { user, pass } : undefined })
  : null;

export const emailEnabled = !!transport;

const escape = (s = '') =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export async function sendEmail({ to, title, body, url }) {
  if (!transport || !to) return;
  const link = url ? `${config.appUrl}${url}` : config.appUrl;
  const html = `
    <div style="font-family:sans-serif;max-width:480px;margin:auto;padding:24px;border:2px solid #0d0d0d;border-radius:12px;background:#fffffe;color:#2a2a2a">
      <p style="margin:0 0 4px;font-size:13px;color:#6b6b70">${escape(config.shopName)}</p>
      <h2 style="margin:0 0 12px;color:#0d0d0d">${escape(title)}</h2>
      <p style="margin:0 0 20px;line-height:1.6;white-space:pre-line">${escape(body)}</p>
      <a href="${escape(link)}" style="display:inline-block;padding:10px 18px;background:#ff8e3c;color:#0d0d0d;border:2px solid #0d0d0d;border-radius:8px;font-weight:600;text-decoration:none">ดูรายละเอียด</a>
    </div>`;
  try {
    await transport.sendMail({
      from: `"${config.shopName}" <${from}>`,
      to,
      subject: `${title} — ${config.shopName}`,
      text: `${title}\n\n${body}\n\n${link}`,
      html,
    });
  } catch (err) {
    console.warn('ส่งอีเมลไม่สำเร็จ', err.message);
  }
}
