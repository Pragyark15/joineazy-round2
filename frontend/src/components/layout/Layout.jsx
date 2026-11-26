import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { Avatar, Icon } from '../ui/index.jsx';

export const Logo = () => (
  <span className="flex items-center gap-2 text-lg font-extrabold tracking-tight text-slate-900">
    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-brand-600 to-violet-500 text-white">
      <Icon name="check" className="h-5 w-5" />
    </span>
    Joineazy
  </span>
);

export default function Layout({ children }) {
  const { user, home, logout } = useAuth();
  return (
    <div className="min-h-screen">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2">
        Skip to content
      </a>
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-6">
            <Link to={home} aria-label="Joineazy home"><Logo /></Link>
            <nav className="hidden sm:block">
              <NavLink to={home} end className={({ isActive }) => `rounded-lg px-3 py-2 text-sm font-semibold ${isActive ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-100'}`}>
                {user.role === 'professor' ? 'Courses I teach' : 'My courses'}
              </NavLink>
            </nav>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden text-right leading-tight sm:block">
              <p className="text-sm font-semibold text-slate-800">{user.name}</p>
              <p className="text-xs capitalize text-slate-500">{user.role}</p>
            </div>
            <Avatar name={user.name} />
            <button type="button" onClick={logout} className="btn-secondary btn-sm" aria-label="Log out">
              <Icon name="logout" className="h-4 w-4" /> <span className="hidden sm:inline">Log out</span>
            </button>
          </div>
        </div>
      </header>
      <main id="main" className="mx-auto max-w-6xl px-4 py-6 sm:py-8">{children}</main>
    </div>
  );
}
