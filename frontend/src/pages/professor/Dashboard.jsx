import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api } from '../../api/client.js';
import { useResource } from '../../hooks/useResource.js';
import { plural } from '../../lib/format.js';
import { Button, EmptyState, PageHeader, ProgressBar, Resource, STATUS, StatCard, StatusBreakdown } from '../../components/ui/index.jsx';
import CourseCard from '../../components/course/CourseCard.jsx';
import CourseFormModal from '../../components/course/CourseFormModal.jsx';

export default function Dashboard() {
  const resource = useResource(api.courses, []);
  const [creating, setCreating] = useState(false);

  return (
    <>
      <PageHeader title="Courses I teach" subtitle="Submission status across your courses">
        <Button icon="plus" onClick={() => setCreating(true)}>New course</Button>
      </PageHeader>

      <Resource resource={resource}>
        {({ courses }) => {
          if (!courses.length) {
            return (
              <EmptyState title="Create your first course">
                <p>Then share its enrolment code with students and post assignments.</p>
                <Button className="mt-4" onClick={() => setCreating(true)}>New course</Button>
              </EmptyState>
            );
          }
          const sum = (key) => courses.reduce((n, c) => n + c[key], 0);
          const expected = sum('expected');
          const chart = courses.map((c) => ({ name: c.code, Acknowledged: c.acknowledged, Submitted: c.submitted, 'Not submitted': c.pending }));
          return (
            <>
              <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
                <StatCard icon="book" label="Courses" value={courses.length} hint={plural(sum('groups'), 'group')} />
                <StatCard icon="users" label="Enrolments" value={sum('students')} hint="students across courses" />
                <StatCard icon="edit" label="Assignments" value={sum('assignments')} />
                <StatCard icon="check" label="Completion" value={`${expected ? Math.round((sum('acknowledged') / expected) * 100) : 0}%`} hint={`${sum('acknowledged')} of ${expected} acknowledged`} />
              </div>

              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {courses.map((c, i) => (
                  <CourseCard key={c.id} course={c} index={i} to={`/professor/courses/${c.id}`}
                    subtitle={`${plural(c.students, 'student')} · ${plural(c.assignments, 'assignment')}`}>
                    <ProgressBar percent={c.progress} label="Acknowledged" />
                    <StatusBreakdown acknowledged={c.acknowledged} submitted={c.submitted} pending={c.pending} />
                  </CourseCard>
                ))}
              </div>

              {expected > 0 && (
                <section className="card mt-6">
                  <h2 className="font-bold">Submission status by course</h2>
                  <p className="mb-4 text-xs text-slate-500">Counted per student, per assignment</p>
                  <div className="h-72">
                    <ResponsiveContainer>
                      <BarChart data={chart} margin={{ left: -20 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                        <XAxis dataKey="name" tick={{ fontSize: 12 }} tickLine={false} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 12 }} tickLine={false} axisLine={false} />
                        <Tooltip cursor={{ fill: '#f1f5f9' }} />
                        <Legend />
                        <Bar dataKey="Acknowledged" stackId="s" maxBarSize={72} fill={STATUS.acknowledged.color} stroke="#fff" />
                        <Bar dataKey="Submitted" stackId="s" maxBarSize={72} fill={STATUS.submitted.color} stroke="#fff" />
                        <Bar dataKey="Not submitted" stackId="s" maxBarSize={72} fill={STATUS.pending.color} stroke="#fff" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </section>
              )}
            </>
          );
        }}
      </Resource>

      {creating && <CourseFormModal onClose={() => setCreating(false)} onSaved={() => { setCreating(false); resource.reload(); }} />}
    </>
  );
}
