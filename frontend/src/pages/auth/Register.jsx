import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { useForm } from '../../hooks/useForm.js';
import { passwordStrength, rules } from '../../lib/validation.js';
import { Alert, Button, Field, Icon } from '../../components/ui/index.jsx';
import AuthShell, { PasswordField } from './AuthShell.jsx';

function Strength({ value }) {
  if (!value) return null;
  const { score, label } = passwordStrength(value);
  const color = score >= 3 ? 'bg-emerald-500' : score === 2 ? 'bg-amber-500' : 'bg-red-500';
  return (
    <div className="-mt-2 flex items-center gap-2" aria-live="polite">
      {[1, 2, 3, 4].map((i) => <span key={i} className={`h-1.5 flex-1 rounded-full transition-colors ${i <= score ? color : 'bg-slate-200'}`} />)}
      <span className="w-16 text-right text-xs text-slate-500">{label}</span>
    </div>
  );
}

export default function Register() {
  const { register } = useAuth();
  const toast = useToast();
  const form = useForm(
    { role: 'student', name: '', email: '', password: '', confirm: '', rollNumber: '', department: '', professorCode: '' },
    {
      name: rules.name,
      email: rules.email,
      password: rules.newPassword,
      confirm: (v) => (v ? '' : 'Repeat your password'),
    },
    async ({ confirm, role, rollNumber, department, professorCode, ...rest }) => {
      const fail = (field, message) => {
        throw Object.assign(new Error(message), { fields: { [field]: message } });
      };
      if (confirm !== rest.password) fail('confirm', 'Passwords do not match');
      if (role === 'professor' && !professorCode.trim()) fail('professorCode', 'Enter the professor signup code');
      const extra = role === 'professor' ? { department, professorCode } : { rollNumber: rollNumber || undefined };
      await register({ ...rest, role, ...extra });
      toast.success('Account created');
    }
  );
  const isProfessor = form.values.role === 'professor';

  return (
    <AuthShell title="Create your account" subtitle="It takes less than a minute.">
      <form onSubmit={form.submit} noValidate className="space-y-4">
        <Alert>{form.formError}</Alert>
        <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="I am a">
          {[['student', 'Student', 'user'], ['professor', 'Professor', 'book']].map(([id, label, icon]) => (
            <button key={id} type="button" role="radio" aria-checked={form.values.role === id} onClick={() => form.setValue('role', id)}
              className={`flex items-center justify-center gap-2 rounded-xl border-2 px-3 py-3 text-sm font-semibold transition ${form.values.role === id ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-slate-200 text-slate-600 hover:border-slate-300'}`}>
              <Icon name={icon} className="h-4 w-4" /> {label}
            </button>
          ))}
        </div>
        <Field label="Full name" autoComplete="name" {...form.field('name')} />
        <Field label="Email" type="email" autoComplete="email" {...form.field('email')} />
        <PasswordField label="Password" autoComplete="new-password" hint="At least 8 characters, with a letter and a number." {...form.field('password')} />
        <Strength value={form.values.password} />
        <PasswordField label="Confirm password" autoComplete="new-password" {...form.field('confirm')} />
        {isProfessor ? (
          <>
            <Field label="Department (optional)" {...form.field('department')} />
            <Field label="Professor signup code" autoComplete="off" hint="Issued by the institution, not a password you choose. Demo code: PROF-2026" {...form.field('professorCode')} />
          </>
        ) : (
          <Field label="Roll number (optional)" hint="Group leaders can add you using this or your email." {...form.field('rollNumber')} />
        )}
        <Button className="w-full" loading={form.busy}>{form.busy ? 'Creating account…' : 'Create account'}</Button>
      </form>
      <p className="mt-5 text-center text-sm text-slate-500">
        Already registered? <Link to="/login" className="font-semibold text-brand-600 hover:underline">Sign in</Link>
      </p>
    </AuthShell>
  );
}
