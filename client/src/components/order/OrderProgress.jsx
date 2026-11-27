import { ORDER_STEPS } from '../../lib/status.js';

export default function OrderProgress({ status }) {
  if (status === 'cancelled') return null;
  return (
    <ol className="grid grid-cols-4">
      {ORDER_STEPS.map((step, i) => {
        const done = step.done(status);
        const next = ORDER_STEPS[i + 1]?.done(status);
        return (
          <li key={step.key} className="relative flex flex-col items-center gap-2 text-center">
            {i < ORDER_STEPS.length - 1 && (
              <span className={`absolute left-1/2 top-3.5 h-0.5 w-full ${next ? 'bg-ink' : 'bg-line'}`} />
            )}
            <span
              className={`relative z-10 grid size-7 place-items-center rounded-full border-2 text-xs font-bold ${
                done ? 'border-ink bg-accent text-ink' : 'border-line bg-paper text-muted'
              }`}
            >
              {done ? '✓' : i + 1}
            </span>
            <span className={`text-xs sm:text-sm ${done ? 'font-semibold text-ink' : 'text-muted'}`}>{step.label}</span>
          </li>
        );
      })}
    </ol>
  );
}
