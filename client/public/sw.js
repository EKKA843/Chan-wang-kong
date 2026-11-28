// Service worker: รับ push จาก server แล้วแสดงแจ้งเตือน แม้จะปิดแท็บเว็บไปแล้ว

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data?.json() ?? {};
  } catch {
    data = { body: event.data?.text() };
  }
  event.waitUntil(
    self.registration.showNotification(data.title || 'แจ้งเตือนใหม่', {
      body: data.body || '',
      tag: data.tag, // แจ้งเตือนเรื่องเดียวกัน (เช่น แชทห้องเดียวกัน) จะแทนที่อันเก่า ไม่ซ้อนกัน
      renotify: !!data.tag,
      data: { url: data.url || '/' },
    }),
  );
});

// กดที่แจ้งเตือน → ใช้แท็บเว็บที่เปิดอยู่ถ้ามี ไม่งั้นเปิดแท็บใหม่
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = event.notification.data?.url || '/';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      const win = windows.find((w) => new URL(w.url).origin === self.location.origin);
      if (win) {
        win.postMessage({ type: 'navigate', url });
        return win.focus();
      }
      return self.clients.openWindow(url);
    }),
  );
});
