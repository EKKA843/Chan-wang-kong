import { Link } from 'react-router';
import Spinner from './Spinner.jsx';

const VARIANTS = {
  primary: 'bg-accent text-ink border-ink shadow-hard hover:-translate-y-px active:translate-x-[3px] active:translate-y-[3px] active:shadow-none',
  secondary: 'bg-paper text-ink border-ink shadow-hard hover:-translate-y-px active:translate-x-[3px] active:translate-y-[3px] active:shadow-none',
  dark: 'bg-ink text-paper border-ink hover:bg-body',
  danger: 'bg-paper text-pink border-pink hover:bg-pink hover:text-paper',
  ghost: 'border-transparent text-ink hover:bg-ink/5',
};

const SIZES = {
  sm: 'px-3 py-1.5 text-sm',
  md: 'px-4 py-2.5',
  lg: 'px-6 py-3.5 text-lg',
};

export default function Button({ variant = 'primary', size = 'md', to, loading, className = '', children, ...props }) {
  const cls = `inline-flex items-center justify-center gap-2 rounded-lg border-2 font-display font-semibold transition-all duration-100 disabled:pointer-events-none disabled:opacity-50 ${VARIANTS[variant]} ${SIZES[size]} ${className}`;

  if (to) {
    return (
      <Link to={to} className={cls} {...props}>
        {children}
      </Link>
    );
  }
  return (
    <button className={cls} disabled={loading || props.disabled} {...props}>
      {loading && <Spinner className="size-4" />}
      {children}
    </button>
  );
}
