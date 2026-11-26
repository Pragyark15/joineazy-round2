import { useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../../api/client.js';
import { useResource } from '../../hooks/useResource.js';
import { deadlineInfo, formatDate } from '../../lib/format.js';
import { Avatar, Badge, Icon, PageHeader, ProgressBar, Resource, StatusBadge, TypeBadge } from '../../components/ui/index.jsx';
import StatusStepper from '../../components/assignment/StatusStepper.jsx';
import SubmissionPanel from '../../components/assignment/SubmissionPanel.jsx';

export default function Assignment() {
  const { id } = useParams();
  const resource = useResource(() => api.assignment(id), [id]);
  const { data, reload } = resource;

  // While a group submission is waiting on someone else, poll so members see the change live.
  const waiting = data?.assignment.submissionType === 'group' && data.my.status !== 'acknowledged';
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => document.visibilityState === 'visible' && reload(), 10000);
    return () => clearInterval(timer);
  }, [waiting, reload]);

  return (
    <Resource resource={resource}>
      {({ assignment: a, course, my, members }) => {
        const due = deadlineInfo(a.deadline, my.status === 'acknowledged');
        const covered = members.filter((m) => m.status === 'acknowledged').length;
        return (
          <>
            <PageHeader back={{ to: `/student/courses/${course.id}`, label: `${course.code} ${course.title}` }} title={a.title}
              badges={<><TypeBadge type={a.submissionType} /><StatusBadge status={my.status} late={my.isLate} /><Badge tone={due.tone} icon="clock">{due.text}</Badge></>} />

            <section className="card mb-5"><StatusStepper my={my} /></section>

            <div className="grid items-start gap-5 lg:grid-cols-5">
              <div className="space-y-5 lg:col-span-3">
                <section className="card">
                  <h2 className="mb-2 font-bold text-slate-900">Details</h2>
                  <p className="whitespace-pre-line text-sm leading-relaxed text-slate-600">{a.description || 'No description provided.'}</p>
                  <dl className="mt-4 grid gap-3 border-t border-slate-100 pt-4 text-sm sm:grid-cols-2">
                    <div><dt className="text-xs font-semibold uppercase text-slate-400">Deadline</dt><dd className="font-medium">{formatDate(a.deadline)}</dd></div>
                    <div><dt className="text-xs font-semibold uppercase text-slate-400">Submission type</dt><dd className="font-medium">{a.submissionType === 'group' ? 'Group (leader acknowledges)' : 'Individual'}</dd></div>
                  </dl>
                  <a href={a.onedriveLink} target="_blank" rel="noopener noreferrer" className="btn-secondary mt-4">
                    <Icon name="external" className="h-4 w-4" /> Open OneDrive submission folder
                  </a>
                </section>

                {members.length > 0 && (
                  <section className="card">
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <h2 className="font-bold text-slate-900">{my.groupName}</h2>
                      <Badge tone={covered === members.length ? 'green' : 'slate'}>{covered}/{members.length} acknowledged</Badge>
                    </div>
                    <ProgressBar percent={Math.round((covered / members.length) * 100)} />
                    <ul className="mt-3 divide-y divide-slate-100">
                      {members.map((m) => (
                        <li key={m.id} className="flex flex-wrap items-center gap-3 py-3">
                          <Avatar name={m.name} />
                          <span className="min-w-0 flex-1 text-sm font-semibold">{m.name}</span>
                          {m.isLeader && <Badge tone="brand" icon="crown">Leader</Badge>}
                          <StatusBadge status={m.status} />
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
              </div>

              <section className="card lg:sticky lg:top-24 lg:col-span-2">
                <h2 className="mb-3 font-bold text-slate-900">Your submission</h2>
                <SubmissionPanel key={a.id} assignment={a} my={my} members={members} courseId={course.id} onUpdate={resource.setData} />
              </section>
            </div>
          </>
        );
      }}
    </Resource>
  );
}
