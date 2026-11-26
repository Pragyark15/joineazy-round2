// Small, reusable presentation components shared by every page.
import { forwardRef, useEffect, useId, useRef } from 'react';
import { Link } from 'react-router-dom';
import Icon from './Icon.jsx';
import { initials } from '../../lib/format.js';

export { Icon };

export const Spinner = ({ className = 'h-4 w-4' }) => (
  <svg className={`animate-spin ${className}`} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity=".25" strokeWidth="3" />
    <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
  </svg>
);

export function Button({ variant = 'primary', loading = false, icon, className = '', children, disabled, ...props }) {
  return (
    <button className={`btn-${variant} ${className}`} disabled={disabled || loading} aria-busy={loading} {...props}>
      {loading ? <Spinner /> : icon && <Icon name={icon} className="h-4 w-4" />}
      {children}
    </button>
  );
}

// Labelled input / textarea with inline error and hint text.
export const Field = forwardRef(function Field({ label, error, hint, as = 'input', trailing, className = '', ...props }, ref) {
  const id = useId();
  const Control = as;
  return (
    <div className={className}>
      <label htmlFor={id} className="label">{label}</label>
      <div className="relative">
        <Control
          ref={ref}
          id={id}
          className={`input ${error ? 'input-error' : ''} ${trailing ? 'pr-11' : ''}`}
          aria-invalid={!!error}
          aria-describedby={error || hint ? `${id}-msg` : undefined}
          {...props}
        />
        {trailing && <div className="absolute inset-y-0 right-2 flex items-center">{trailing}</div>}
      </div>
      {(error || hint) && (
        <p id={`${id}-msg`} className={`mt-1.5 text-xs ${error ? 'animate-fade-up font-medium text-red-600' : 'text-slate-500'}`}>
          {error || hint}
        </p>
      )}
    </div>
  );
});

export const Alert = ({ tone = 'red', children }) => {
  if (!children) return null;
  const tones = {
    red: 'border-red-200 bg-red-50 text-red-700',
    amber: 'border-amber-200 bg-amber-50 text-amber-800',
    blue: 'border-brand-200 bg-brand-50 text-brand-900',
    green: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  };
  return (
    <div role={tone === 'red' ? 'alert' : 'status'} className={`flex animate-fade-up items-start gap-2.5 rounded-xl border px-3.5 py-3 text-sm ${tones[tone]}`}>
      <Icon name={tone === 'green' ? 'check' : 'alert'} className="mt-0.5 h-4 w-4 shrink-0" />
      <div>{children}</div>
    </div>
  );
};

const badgeTones = {
  green: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  amber: 'bg-amber-50 text-amber-800 ring-amber-600/20',
  red: 'bg-red-50 text-red-700 ring-red-600/20',
  slate: 'bg-slate-100 text-slate-600 ring-slate-500/15',
  blue: 'bg-sky-50 text-sky-700 ring-sky-600/20',
  brand: 'bg-brand-50 text-brand-700 ring-brand-600/20',
};
export const Badge = ({ tone = 'slate', icon, children }) => (
  <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${badgeTones[tone]}`}>
    {icon && <Icon name={icon} className="h-3.5 w-3.5" />}
    {children}
  </span>
);

// Status is always conveyed by icon + text, never colour alone.
export const STATUS = {
  pending: { label: 'Not submitted', tone: 'amber', icon: 'clock', color: '#f59e0b', bar: 'bg-amber-400' },
  submitted: { label: 'Awaiting acknowledgment', tone: 'blue', icon: 'upload', color: '#0ea5e9', bar: 'bg-sky-500' },
  acknowledged: { label: 'Acknowledged', tone: 'green', icon: 'check', color: '#10b981', bar: 'bg-emerald-500' },
};
export const StatusBadge = ({ status, late }) => (
  <span className="inline-flex flex-wrap gap-1.5">
    <Badge key={status} tone={STATUS[status].tone} icon={STATUS[status].icon}>{STATUS[status].label}</Badge>
    {late && <Badge tone="red">Late</Badge>}
  </span>
);

export const TypeBadge = ({ type }) => (
  <Badge tone="brand" icon={type === 'group' ? 'users' : 'user'}>{type === 'group' ? 'Group' : 'Individual'}</Badge>
);

export function ProgressBar({ percent, label, size = 'h-2.5' }) {
  const color = percent >= 100 ? 'bg-emerald-500' : percent >= 50 ? 'bg-brand-500' : 'bg-amber-500';
  return (
    <div>
      {label && (
        <div className="mb-1.5 flex justify-between gap-2 text-xs text-slate-500">
          <span>{label}</span>
          <span className="font-bold tabular-nums text-slate-700">{percent}%</span>
        </div>
      )}
      <div className={`w-full overflow-hidden rounded-full bg-slate-100 ${size}`} role="progressbar" aria-label={label || 'Progress'} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
        <div className={`h-full animate-grow rounded-full transition-all duration-700 ease-out ${color}`} style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

// Three-part bar: acknowledged / submitted / not submitted, with a legend.
export function StatusBreakdown({ acknowledged, submitted, pending }) {
  const total = acknowledged + submitted + pending;
  const parts = [
    ['acknowledged', acknowledged, 'Acknowledged'],
    ['submitted', submitted, 'Submitted'],
    ['pending', pending, 'Not submitted'],
  ];
  return (
    <div>
      <div className="flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-slate-100">
        {parts.map(([k, v]) => v > 0 && <div key={k} className={`animate-grow ${STATUS[k].bar}`} style={{ width: `${(v / total) * 100}%` }} />)}
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500">
        {parts.map(([k, v, label]) => (
          <li key={k} className="flex items-center gap-1.5">
            <span className={`h-2 w-2 rounded-full ${STATUS[k].bar}`} />
            {label} <b className="tabular-nums text-slate-700">{v}</b>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ProgressRing({ percent, size = 96, light = false }) {
  const r = 40;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={`${percent}% complete`}>
      <svg viewBox="0 0 100 100" className="-rotate-90">
        <circle cx="50" cy="50" r={r} fill="none" strokeWidth="10" className={light ? 'stroke-white/25' : 'stroke-slate-100'} />
        <circle cx="50" cy="50" r={r} fill="none" strokeWidth="10" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c - (percent / 100) * c}
          className={`transition-[stroke-dashoffset] duration-1000 ease-out ${light ? 'stroke-white' : percent >= 100 ? 'stroke-emerald-500' : 'stroke-brand-500'}`} />
      </svg>
      <span className={`absolute inset-0 flex items-center justify-center text-lg font-bold tabular-nums ${light ? 'text-white' : 'text-slate-900'}`}>{percent}%</span>
    </div>
  );
}

// Checkmark that draws itself; used to celebrate a completed step.
export const AnimatedCheck = ({ className = 'h-16 w-16' }) => (
  <svg viewBox="0 0 52 52" className={`animate-pop ${className}`} aria-hidden="true">
    <circle cx="26" cy="26" r="25" className="fill-emerald-500" />
    <path d="M14 27l8 8 16-17" fill="none" stroke="white" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="40" strokeDashoffset="40" className="animate-draw" />
  </svg>
);

export const Avatar = ({ name, className = 'h-9 w-9 text-xs' }) => (
  <span className={`inline-flex shrink-0 items-center justify-center rounded-full bg-brand-100 font-bold text-brand-700 ${className}`} aria-hidden="true">
    {initials(name)}
  </span>
);

export const PageHeader = ({ title, subtitle, back, badges, children }) => (
  <header className="mb-6 animate-fade-up">
    {back && (
      <Link to={back.to} className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-brand-700">
        <Icon name="back" className="h-4 w-4" /> {back.label}
      </Link>
    )}
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h1 className="break-words text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
        {badges && <div className="mt-3 flex flex-wrap gap-2">{badges}</div>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  </header>
);

export const StatCard = ({ icon, label, value, hint }) => (
  <div className="card flex animate-fade-up items-start gap-4 !p-4">
    <span className="hidden rounded-xl bg-brand-50 p-2.5 text-brand-600 sm:block"><Icon name={icon} /></span>
    <div>
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-0.5 text-2xl font-extrabold tabular-nums text-slate-900">{value}</p>
      {hint && <p className="text-xs text-slate-500">{hint}</p>}
    </div>
  </div>
);

export function Tabs({ tabs, active, onChange, label }) {
  return (
    <div role="tablist" aria-label={label} className="mb-5 flex gap-1 overflow-x-auto rounded-xl bg-slate-200/60 p-1 sm:inline-flex">
      {tabs.map((t) => (
        <button key={t.id} role="tab" type="button" aria-selected={active === t.id} onClick={() => onChange(t.id)}
          className={`flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-4 py-2 text-sm font-semibold transition ${active === t.id ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}>
          {t.label}
          {t.count !== undefined && <span className="rounded-full bg-slate-100 px-1.5 text-xs tabular-nums text-slate-500">{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

export const EmptyState = ({ icon = 'book', title, children }) => (
  <div className="card flex animate-fade-up flex-col items-center py-12 text-center">
    <span className="mb-3 rounded-2xl bg-brand-50 p-3 text-brand-600"><Icon name={icon} className="h-7 w-7" /></span>
    <h3 className="font-semibold text-slate-900">{title}</h3>
    {children && <div className="mt-1 max-w-sm text-sm text-slate-500">{children}</div>}
  </div>
);

const Bone = ({ className }) => (
  <div className={`relative overflow-hidden rounded-lg bg-slate-200/70 ${className}`}>
    <div className="absolute inset-0 -translate-x-full animate-shimmer bg-gradient-to-r from-transparent via-white/70 to-transparent" />
  </div>
);
export const PageSkeleton = () => (
  <div role="status" aria-label="Loading">
    <Bone className="mb-3 h-8 w-64" />
    <Bone className="mb-8 h-4 w-40" />
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {[0, 1, 2].map((i) => (
        <div key={i} className="card space-y-3"><Bone className="h-20" /><Bone className="h-4 w-3/4" /><Bone className="h-2.5" /></div>
      ))}
    </div>
  </div>
);

// Handles the loading / error states of useResource so pages only render real data.
export function Resource({ resource, children }) {
  const { data, error, reload } = resource;
  if (data) return <>{error && <div className="mb-4"><Alert>{error.message}</Alert></div>}{children(data)}</>;
  if (error) {
    return (
      <EmptyState icon="alert" title="We couldn't load this page">
        <p>{error.message}</p>
        <Button variant="secondary" className="mt-4" onClick={reload}>Try again</Button>
      </EmptyState>
    );
  }
  return <PageSkeleton />;
}

export function Modal({ title, onClose, children, wide = false }) {
  const ref = useRef(null);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    const previous = document.activeElement;
    (ref.current.querySelector('input, textarea') || ref.current).focus();
    const onKey = (e) => e.key === 'Escape' && close.current();
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      previous?.focus?.();
    };
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
      <div className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm" onClick={onClose} />
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title}
        className={`relative max-h-[90vh] w-full animate-pop overflow-y-auto rounded-t-2xl bg-white p-6 shadow-2xl outline-none sm:rounded-2xl ${wide ? 'sm:max-w-xl' : 'sm:max-w-md'}`}>
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className="text-lg font-bold text-slate-900">{title}</h2>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="Close"><Icon name="close" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}
