import { lazy, Suspense, useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import Layout from './components/layout/Layout.jsx';
import { PageSkeleton, Spinner } from './components/ui/index.jsx';
import Login from './pages/auth/Login.jsx';
import Register from './pages/auth/Register.jsx';
import StudentDashboard from './pages/student/Dashboard.jsx';
import StudentCourse from './pages/student/Course.jsx';
import StudentAssignment from './pages/student/Assignment.jsx';
import ProfessorCourse from './pages/professor/Course.jsx';
import ProfessorAssignment from './pages/professor/Assignment.jsx';
import AssignmentForm from './pages/professor/AssignmentForm.jsx';

// Recharts is heavy and only professors need it, so the dashboard loads on demand.
const ProfessorDashboard = lazy(() => import('./pages/professor/Dashboard.jsx'));

const FullScreenLoader = () => (
  <div className="flex min-h-screen items-center justify-center text-brand-600" role="status" aria-label="Loading">
    <Spinner className="h-10 w-10" />
  </div>
);

// Gate a route by authentication and role.
function Protected({ role, children }) {
  const { user, home, loading } = useAuth();
  const location = useLocation();
  if (loading) return <FullScreenLoader />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (user.role !== role) return <Navigate to={home} replace />;
  return (
    <Layout>
      <Suspense fallback={<PageSkeleton />}>{children}</Suspense>
    </Layout>
  );
}

// Signed-in users are sent to their role's home (or the page they originally asked for).
function PublicOnly({ children }) {
  const { user, home, loading } = useAuth();
  const from = useLocation().state?.from;
  if (loading) return <FullScreenLoader />;
  if (!user) return children;
  return <Navigate to={from?.startsWith(home) ? from : home} replace />;
}

export default function App() {
  const { home } = useAuth();
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  const student = (el) => <Protected role="student">{el}</Protected>;
  const professor = (el) => <Protected role="professor">{el}</Protected>;

  return (
    <Routes>
      <Route path="/login" element={<PublicOnly><Login /></PublicOnly>} />
      <Route path="/register" element={<PublicOnly><Register /></PublicOnly>} />

      <Route path="/student" element={student(<StudentDashboard />)} />
      <Route path="/student/courses/:id" element={student(<StudentCourse />)} />
      <Route path="/student/assignments/:id" element={student(<StudentAssignment />)} />

      <Route path="/professor" element={professor(<ProfessorDashboard />)} />
      <Route path="/professor/courses/:id" element={professor(<ProfessorCourse />)} />
      <Route path="/professor/courses/:courseId/assignments/new" element={professor(<AssignmentForm />)} />
      <Route path="/professor/assignments/:id" element={professor(<ProfessorAssignment />)} />
      <Route path="/professor/assignments/:id/edit" element={professor(<AssignmentForm />)} />

      <Route path="*" element={<Navigate to={home} replace />} />
    </Routes>
  );
}
