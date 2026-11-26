import { formatDate } from '../../lib/format.js';
import { Icon } from '../ui/index.jsx';

// Visualises pending -> submitted -> acknowledged, animating as each step completes.
export default function StatusStepper({ my }) {
  const reached = { pending: 0, submitted: 1, acknowledged: 2 }[my.status];
  const steps = [
    { title: 'Assigned', detail: 'Upload your work to OneDrive' },
    { title: 'Submitted', detail: my.submittedAt ? `${my.submittedBy} · ${formatDate(my.submittedAt)}` : 'Mark your upload as submitted' },
    { title: 'Acknowledged', detail: my.acknowledgedAt ? `${my.acknowledgedBy} · ${formatDate(my.acknowledgedAt)}` : 'Final confirmation' },
  ];
  return (
    <ol className="grid gap-4 sm:grid-cols-3 sm:gap-2" aria-label="Submission progress">
      {steps.map((s, i) => {
        const done = i <= reached;
        const current = i === reached + 1;
        return (
          <li key={s.title} className="relative flex gap-3 sm:flex-col" aria-current={current ? 'step' : undefined}>
            {i < 2 && (
              <span className="absolute left-10 right-0 top-4 hidden h-1 overflow-hidden rounded bg-slate-100 sm:block">
                <span className="block h-full bg-emerald-500 transition-all duration-700 ease-out" style={{ width: i < reached ? '100%' : '0%' }} />
              </span>
            )}
            <span key={done ? 'done' : 'todo'} className={`relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold ${done ? 'animate-pop bg-emerald-500 text-white' : current ? 'border-2 border-brand-600 bg-white text-brand-600 ring-4 ring-brand-100' : 'border-2 border-slate-200 bg-white text-slate-400'}`}>
              {done ? <Icon name="check" className="h-5 w-5" /> : i + 1}
            </span>
            <div className="sm:pr-4">
              <p className={`text-sm font-bold ${done || current ? 'text-slate-900' : 'text-slate-400'}`}>{s.title}</p>
              <p className="text-xs text-slate-500">{s.detail}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
