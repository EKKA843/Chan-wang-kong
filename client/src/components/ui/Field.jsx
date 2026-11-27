export function Field({ label, hint, className = '', children }) {
  return (
    <label className={`block ${className}`}>
      {label && <span className="label">{label}</span>}
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

export function Input({ label, hint, className, ...props }) {
  return (
    <Field label={label} hint={hint} className={className}>
      <input className="input" {...props} />
    </Field>
  );
}

export function Textarea({ label, hint, className, ...props }) {
  return (
    <Field label={label} hint={hint} className={className}>
      <textarea className="input min-h-28 resize-y" {...props} />
    </Field>
  );
}

export function Select({ label, hint, className, options, ...props }) {
  return (
    <Field label={label} hint={hint} className={className}>
      <select className="input appearance-none bg-[length:12px] bg-[right_12px_center] bg-no-repeat pr-9" style={{ backgroundImage: CARET }} {...props}>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.name}
          </option>
        ))}
      </select>
    </Field>
  );
}

const CARET = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 8'%3E%3Cpath d='M1 1l5 5 5-5' stroke='%230d0d0d' stroke-width='2' fill='none'/%3E%3C/svg%3E")`;
