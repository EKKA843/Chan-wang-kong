const thb = new Intl.NumberFormat('th-TH', { minimumFractionDigits: 0, maximumFractionDigits: 2 });

/** ราคาจาก API เป็นสตางค์ → "฿1,250" */
export const formatTHB = (satang) => `฿${thb.format((satang ?? 0) / 100)}`;

export const satangToBaht = (satang) => ((satang ?? 0) / 100).toString();

export const formatDate = (iso, withTime = true) =>
  iso
    ? new Date(iso).toLocaleString('th-TH', {
        day: 'numeric',
        month: 'short',
        year: '2-digit',
        ...(withTime && { hour: '2-digit', minute: '2-digit' }),
      })
    : '-';

export const formatPhone = (p = '') =>
  p.length === 10 ? `${p.slice(0, 3)}-${p.slice(3, 6)}-${p.slice(6)}` : p;

export const fullAddress = (o) =>
  `${o.shipAddress} ต.${o.shipSubdistrict} อ.${o.shipDistrict} จ.${o.shipProvince} ${o.shipPostcode}`;
