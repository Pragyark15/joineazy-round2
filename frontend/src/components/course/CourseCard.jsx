import { Link } from 'react-router-dom';
import { courseGradient } from '../../lib/format.js';
import { Icon } from '../ui/index.jsx';

// Clickable course tile; the body differs between the student and professor dashboards.
export default function CourseCard({ course, to, subtitle, index = 0, children }) {
  return (
    <Link to={to} className="card-link group flex animate-fade-up flex-col overflow-hidden !p-0" style={{ animationDelay: `${index * 70}ms` }}>
      <div className={`relative bg-gradient-to-br p-5 text-white ${courseGradient(course.id)}`}>
        <div className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-white/10" />
        <span className="rounded-md bg-white/20 px-2 py-0.5 text-xs font-bold tracking-wide">{course.code}</span>
        <h3 className="mt-3 line-clamp-2 text-lg font-bold leading-snug">{course.title}</h3>
        <p className="mt-1 text-xs text-white/80">{subtitle}</p>
      </div>
      <div className="flex flex-1 flex-col gap-4 p-5">
        {children}
        <span className="mt-auto flex items-center gap-1.5 text-sm font-semibold text-brand-600">
          Open course <Icon name="arrow" className="h-4 w-4 transition-transform group-hover:translate-x-1" />
        </span>
      </div>
    </Link>
  );
}
