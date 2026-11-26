import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../../api/client.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useForm } from '../../hooks/useForm.js';
import { useResource } from '../../hooks/useResource.js';
import { rules } from '../../lib/validation.js';
import { deadlineInfo, formatDate, plural } from '../../lib/format.js';
import { Alert, Avatar, Badge, Button, EmptyState, Field, Icon, PageHeader, ProgressBar, Resource, StatusBreakdown, Tabs, TypeBadge } from '../../components/ui/index.jsx';
import CopyCode from '../../components/ui/CopyCode.jsx';
import CourseFormModal from '../../components/course/CourseFormModal.jsx';

function Assignments({ courseId, assignments }) {
  if (!assignments.length) {
    return (
      <EmptyState icon="edit" title="No assignments yet">
        <Link to={`/professor/courses/${courseId}/assignments/new`} className="btn-primary mt-3">Create the first one</Link>
      </EmptyState>
    );
  }
  return (
    <ul className="space-y-3">
      {assignments.map((a, i) => {
        const past = new Date(a.deadline) < new Date();
        return (
          <li key={a.id} className="animate-fade-up" style={{ animationDelay: `${i * 60}ms` }}>
            <Link to={`/professor/assignments/${a.id}`} className="card-link grid items-center gap-4 md:grid-cols-2">
              <div>
                <h3 className="font-bold text-slate-900">{a.title}</h3>
                <div className="mt-2 flex flex-wrap gap-2">
                  <TypeBadge type={a.submissionType} />
                  {!a.assignToAll && <Badge>Selected groups</Badge>}
                  <Badge tone={past ? 'red' : deadlineInfo(a.deadline).tone} icon="clock">{past ? 'Closed ' : 'Due '}{formatDate(a.deadline)}</Badge>
                </div>
              </div>
              <StatusBreakdown acknowledged={a.acknowledged} submitted={a.submitted} pending={a.pending} />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function Students({ courseId, students, onAdded }) {
  const toast = useToast();
  const form = useForm({ email: '' }, { email: rules.email }, async ({ email }) => {
    const { student } = await api.addStudent(courseId, email);
    form.setValues({ email: '' });
    toast.success(`${student.name} enrolled`);
    onAdded();
  });
  return (
    <div className="space-y-4">
      <form onSubmit={form.submit} noValidate className="card space-y-3">
        <Alert>{form.formError}</Alert>
        <div className="flex flex-wrap items-start gap-3">
          <Field className="min-w-[220px] flex-1" label="Enrol a registered student by email" type="email" {...form.field('email')} />
          <Button className="mt-7" icon="plus" loading={form.busy}>Enrol</Button>
        </div>
      </form>
      {students.length === 0 ? (
        <EmptyState icon="users" title="No students yet">Share the enrolment code, or add students by email.</EmptyState>
      ) : (
        <ul className="card divide-y divide-slate-100 !py-1">
          {students.map((s) => (
            <li key={s.id} className="grid items-center gap-3 py-3 md:grid-cols-[2fr_1fr_2fr]">
              <div className="flex min-w-0 items-center gap-3">
                <Avatar name={s.name} />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{s.name}</p>
                  <p className="truncate text-xs text-slate-500">{s.email}{s.rollNumber && ` · ${s.rollNumber}`}</p>
                </div>
              </div>
              <div>{s.groupName ? <Badge tone="brand">{s.groupName}</Badge> : <Badge>No group</Badge>}</div>
              <ProgressBar percent={s.progress} label={`${s.acknowledged} of ${s.total} acknowledged`} size="h-2" />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Groups({ groups }) {
  if (!groups.length) return <EmptyState icon="users" title="No groups yet">Students form their own groups from the course page.</EmptyState>;
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {groups.map((g) => (
        <section key={g.id} className="card animate-fade-up">
          <h3 className="font-bold">{g.name}</h3>
          <p className="mb-3 text-xs text-slate-500">{plural(g.members.length, 'member')}</p>
          <ul className="space-y-2">
            {g.members.map((m) => (
              <li key={m.id} className="flex items-center gap-2 text-sm">
                <Avatar name={m.name} className="h-7 w-7 text-[10px]" />
                <span className="flex-1">{m.name}</span>
                {m.isLeader && <Badge tone="brand" icon="crown">Leader</Badge>}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

export default function Course() {
  const { id } = useParams();
  const resource = useResource(() => api.course(id), [id]);
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'assignments';
  const [editing, setEditing] = useState(false);

  return (
    <Resource resource={resource}>
      {({ course, assignments, students, groups }) => (
        <>
          <PageHeader back={{ to: '/professor', label: 'Courses I teach' }} title={course.title} subtitle={`${course.code} · ${plural(students.length, 'student')}`}>
            <Button variant="secondary" icon="edit" onClick={() => setEditing(true)}>Edit course</Button>
            <Link to={`/professor/courses/${course.id}/assignments/new`} className="btn-primary"><Icon name="plus" className="h-4 w-4" /> New assignment</Link>
          </PageHeader>
          <div className="-mt-2 mb-6 space-y-3">
            {course.description && <p className="max-w-2xl text-sm text-slate-600">{course.description}</p>}
            <CopyCode code={course.joinCode} label="Enrolment code" />
          </div>
          <Tabs label="Course sections" active={tab} onChange={(t) => setParams({ tab: t }, { replace: true })}
            tabs={[
              { id: 'assignments', label: 'Assignments', count: assignments.length },
              { id: 'students', label: 'Students', count: students.length },
              { id: 'groups', label: 'Groups', count: groups.length },
            ]} />
          {tab === 'students' ? <Students courseId={course.id} students={students} onAdded={resource.reload} />
            : tab === 'groups' ? <Groups groups={groups} />
            : <Assignments courseId={course.id} assignments={assignments} />}
          {editing && <CourseFormModal course={course} onClose={() => setEditing(false)} onSaved={() => { setEditing(false); resource.reload(); }} />}
        </>
      )}
    </Resource>
  );
}
