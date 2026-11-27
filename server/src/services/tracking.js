// ขนส่งที่รองรับ — แก้ / เพิ่มได้ที่นี่ที่เดียว ({n} จะถูกแทนด้วยเลขพัสดุ)
export const CARRIERS = [
  { id: 'thailandpost', name: 'ไปรษณีย์ไทย', url: 'https://track.thailandpost.co.th/?trackNumber={n}' },
  { id: 'kerry', name: 'KEX (Kerry Express)', url: 'https://th.kex-express.com/th/track/?track={n}' },
  { id: 'flash', name: 'Flash Express', url: 'https://www.flashexpress.co.th/fle/tracking?se={n}' },
  { id: 'jt', name: 'J&T Express', url: 'https://www.jtexpress.co.th/service/track?billcode={n}' },
  { id: 'ninjavan', name: 'Ninja Van', url: 'https://www.ninjavan.co/th-th/tracking?id={n}' },
  { id: 'other', name: 'อื่นๆ', url: null },
];

export const findCarrier = (id) => CARRIERS.find((c) => c.id === id);

export function trackingUrl(carrierId, number) {
  const carrier = findCarrier(carrierId);
  if (!carrier?.url || !number) return null;
  return carrier.url.replace('{n}', encodeURIComponent(number));
}
