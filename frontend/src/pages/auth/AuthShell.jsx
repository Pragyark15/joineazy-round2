import { useState } from 'react';
import { Logo } from '../../components/layout/Layout.jsx';
import { Field, Icon } from '../../components/ui/index.jsx';

const points = [
  ['book', 'Every course and deadline in one place'],
  ['users', 'Group work where one leader acknowledges for everyone'],
  ['check', 'Live progress for students and professors'],
];

// Split-screen layout shared by sign in and registration.
export default function AuthShell({ title, subtitle, children }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <aside className="relative hidden overflow-hidden bg-gradient-to-br from-brand-900 via-brand-700 to-violet-600 p-12 text-white lg:flex lg:flex-col lg:justify-center">
        <div className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-white/10 blur-2xl" />
        <div className="absolute -bottom-32 -left-16 h-96 w-96 rounded-full bg-violet-300/20 blur-3xl" />
        <div className="relative max-w-md">
          <h2 className="text-4xl font-extrabold leading-tight">Submit together.<br />Stay on track.</h2>
          <ul className="mt-8 space-y-4">
            {points.map(([icon, text], i) => (
              <li key={text} className="flex animate-fade-up items-center gap-3 text-brand-100" style={{ animationDelay: `${i * 120}ms` }}>
                <span className="rounded-lg bg-white/15 p-2"><Icon name={icon} /></span>
                {text}
              </li>
            ))}
          </ul>
        </div>
      </aside>
      <main className="flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-md animate-fade-up">
          <Logo />
          <h1 className="mt-6 text-2xl font-extrabold tracking-tight text-slate-900">{title}</h1>
          <p className="mb-6 mt-1 text-sm text-slate-500">{subtitle}</p>
          {children}
        </div>
      </main>
    </div>
  );
}

export function PasswordField(props) {
  const [show, setShow] = useState(false);
  return (
    <Field
      {...props}
      type={show ? 'text' : 'password'}
      trailing={
        <button type="button" onClick={() => setShow((s) => !s)} className="rounded-lg p-1.5 text-slate-400 hover:text-slate-700" aria-label={show ? 'Hide password' : 'Show password'}>
          <Icon name={show ? 'eyeOff' : 'eye'} />
        </button>
      }
    />
  );
}
