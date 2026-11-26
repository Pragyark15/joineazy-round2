import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { useForm } from '../../hooks/useForm.js';
import { rules } from '../../lib/validation.js';
import { Alert, Button, Field } from '../../components/ui/index.jsx';
import AuthShell, { PasswordField } from './AuthShell.jsx';

const demo = [
  ['Professor', 'professor@joineazy.com'],
  ['Group leader', 'aarav@student.com'],
  ['Group member', 'diya@student.com'],
  ['No group yet', 'isha@student.com'],
];

export default function Login() {
  const { login } = useAuth();
  const toast = useToast();
  const form = useForm(
    { email: '', password: '' },
    { email: rules.email, password: rules.required('Enter your password') },
    async (values) => {
      const { user } = await login(values); // routing then follows the server's redirectTo
      toast.success(`Welcome back, ${user.name}`);
    }
  );

  return (
    <AuthShell title="Welcome back" subtitle="Sign in to continue to your dashboard.">
      <form onSubmit={form.submit} noValidate className="space-y-4">
        <Alert>{form.formError}</Alert>
        <Field label="Email" type="email" autoComplete="email" placeholder="you@college.edu" {...form.field('email')} />
        <PasswordField label="Password" autoComplete="current-password" {...form.field('password')} />
        <Button className="w-full" loading={form.busy}>{form.busy ? 'Signing in…' : 'Sign in'}</Button>
      </form>
      <p className="mt-5 text-center text-sm text-slate-500">
        New here? <Link to="/register" className="font-semibold text-brand-600 hover:underline">Create an account</Link>
      </p>
      <div className="mt-6 rounded-2xl border border-dashed border-slate-300 p-4">
        <p className="mb-2 text-xs font-semibold text-slate-600">Try a demo account</p>
        <div className="flex flex-wrap gap-2">
          {demo.map(([label, email]) => (
            <Button key={email} type="button" variant="secondary" className="btn-sm"
              onClick={() => form.setValues({ email, password: 'password123' })}>
              {label}
            </Button>
          ))}
        </div>
      </div>
    </AuthShell>
  );
}
