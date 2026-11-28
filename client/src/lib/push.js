// สมัคร/ยกเลิก Web Push บนอุปกรณ์นี้
// หมายเหตุ: iPhone/iPad ต้อง "เพิ่มไปยังหน้าจอโฮม" ก่อน ถึงจะรับแจ้งเตือนได้ (iOS 16.4 ขึ้นไป)

export const pushSupported = () =>
  typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

export function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.register('/sw.js').catch(() => {});
}

/** unsupported | denied | enabled | disabled */
export async function getPushState() {
  if (!pushSupported()) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  return sub && Notification.permission === 'granted' ? 'enabled' : 'disabled';
}

function base64ToUint8Array(base64) {
  const padded = (base64 + '='.repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
}

export async function enablePush(api) {
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') throw new Error('ยังไม่ได้อนุญาตการแจ้งเตือนในเบราว์เซอร์');
  const reg = await navigator.serviceWorker.ready;
  const { publicKey } = await api('/push/key');
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64ToUint8Array(publicKey) }));
  await api('/push/subscribe', { method: 'POST', body: { subscription: sub.toJSON() } });
}

export async function disablePush(api) {
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  if (!sub) return;
  await api('/push/unsubscribe', { method: 'POST', body: { endpoint: sub.endpoint } }).catch(() => {});
  await sub.unsubscribe();
}

/** หลังล็อกอิน: ถ้าเครื่องนี้เคยเปิดรับไว้ ผูก subscription กับบัญชีปัจจุบันอีกครั้ง */
export async function resyncPush(api) {
  if ((await getPushState()) !== 'enabled') return;
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg.pushManager.getSubscription();
  await api('/push/subscribe', { method: 'POST', body: { subscription: sub.toJSON() } }).catch(() => {});
}
