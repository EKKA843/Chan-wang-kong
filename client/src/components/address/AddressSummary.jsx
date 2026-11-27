import { formatPhone } from '../../lib/format.js';

/** แสดงที่อยู่จากสมุดที่อยู่ 1 รายการ */
export default function AddressSummary({ address }) {
  return (
    <div className="min-w-0 space-y-0.5 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-semibold text-ink">{address.name}</span>
        <span className="text-muted">{formatPhone(address.phone)}</span>
        {address.label && (
          <span className="rounded-md border-2 border-ink px-1.5 text-[11px] font-medium text-ink">{address.label}</span>
        )}
        {address.isDefault && (
          <span className="rounded-md border-2 border-ink bg-accent px-1.5 text-[11px] font-semibold text-ink">
            ที่อยู่หลัก
          </span>
        )}
      </div>
      <p>
        {address.address} ต.{address.subdistrict} อ.{address.district} จ.{address.province} {address.postcode}
      </p>
    </div>
  );
}
