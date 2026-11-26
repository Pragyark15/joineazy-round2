import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { useForm } from '../../hooks/useForm.js';
import { useResource } from '../../hooks/useResource.js';
import { rules } from '../../lib/validation.js';
import { deadlineInfo, plural } from '../../lib/format.js';
import { Alert, Badge, Button, EmptyState, Field, Modal, ProgressBar, ProgressRing, Resource } from '../../components/ui/index.jsx';
import CourseCard from '../../components/course/CourseCard.jsx';

function EnrollModal({ onClose }) {
  const navigate = useNavigate();
  const toast = useToast();
  const form = useForm({ code: '' }, { code: rules.required('Enter the code from your professor') }, async ({ code }) => {
    const { courseId } = await api.enroll(code);
    toast.success('You are enrolled');
    navigate(`/student/courses/${courseId}`);
  });
  return (
    <Modal title="Enrol in a course" onClose={onClose}>
      <form onSubmit={form.submit} noValidate className="space-y-4">
        <Alert>{form.formError}</Alert>
        <Field label="Course enrolment code" maxLength={8} placeholder="e.g. 4F9A2C" autoComplete="off" hint="Your professor shares this code." {...form.field('code')} />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button loading={form.busy}>Enrol</Button>
        </div>
      </form>
    </Modal>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const resource = useResource(api.courses, []);
  const [enrolling, setEnrolling] = useState(false);

  return (
    <>
      <Resource resource={resource}>
        {({ courses }) => {
          const sum = (key) => courses.reduce((n, c) => n + c[key], 0);
          const total = sum('total');
          const done = sum('acknowledged');
          const percent = total ? Math.round((done / total) * 100) : 0;
          return (
            <>
              <section className="mb-8 flex animate-fade-up flex-col items-start gap-5 rounded-3xl bg-gradient-to-br from-brand-700 to-violet-600 p-6 text-white shadow-lg sm:flex-row sm:items-center sm:p-8">
                <ProgressRing percent={percent} size={112} light />
                <div className="flex-1">
                  <h1 className="text-2xl font-extrabold sm:text-3xl">Hi, {user.name.split(' ')[0]} 👋</h1>
                  <p className="mt-1 text-brand-100">
                    {total === 0 ? 'No assignments yet.' : done === total ? 'Everything is acknowledged. Great work!' : `${done} of ${plural(total, 'assignment')} acknowledged.`}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold">
                    <span className="rounded-full bg-white/15 px-3 py-1">{sum('submitted')} awaiting acknowledgment</span>
                    <span className="rounded-full bg-white/15 px-3 py-1">{sum('overdue')} overdue</span>
                  </div>
                </div>
                <Button variant="secondary" icon="plus" onClick={() => setEnrolling(true)}>Enrol in course</Button>
              </section>

              <h2 className="mb-4 text-lg font-bold text-slate-900">Enrolled courses</h2>
              {courses.length === 0 ? (
                <EmptyState title="You are not enrolled in any course">
                  <p>Ask your professor for an enrolment code to get started.</p>
                  <Button className="mt-4" onClick={() => setEnrolling(true)}>Enter a code</Button>
                </EmptyState>
              ) : (
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {courses.map((c, i) => {
                    const next = c.nextDeadline && deadlineInfo(c.nextDeadline);
                    return (
                      <CourseCard key={c.id} course={c} index={i} to={`/student/courses/${c.id}`} subtitle={c.professorName}>
                        <ProgressBar percent={c.progress} label={`${c.acknowledged} of ${c.total} acknowledged`} />
                        <div className="flex flex-wrap gap-2">
                          {c.total > 0 && c.acknowledged === c.total && <Badge tone="green" icon="check">All done</Badge>}
                          {c.overdue > 0 && <Badge tone="red" icon="alert">{c.overdue} overdue</Badge>}
                          {c.submitted > 0 && <Badge tone="blue" icon="upload">{c.submitted} awaiting</Badge>}
                          {next && <Badge tone={next.tone} icon="clock">Next due: {next.text}</Badge>}
                          {c.total === 0 && <Badge>No assignments yet</Badge>}
                        </div>
                      </CourseCard>
                    );
                  })}
                </div>
              )}
            </>
          );
        }}
      </Resource>
      {enrolling && <EnrollModal onClose={() => setEnrolling(false)} />}
    </>
  );
}
