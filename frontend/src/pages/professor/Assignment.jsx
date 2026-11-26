import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../../api/client.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useResource } from '../../hooks/useResource.js';
import { formatDate } from '../../lib/format.js';
import { Avatar, Badge, Button, EmptyState, Icon, Modal, PageHeader, ProgressRing, Resource, StatusBadge, StatusBreakdown, TypeBadge } from '../../components/ui/index.jsx';

const filters = [['all', 'All'], ['pending', 'Not submitted'], ['submitted', 'Submitted'], ['acknowledged', 'Acknowledged'], ['late', 'Late']];

export default function Assignment() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const status = params.get('status') || 'all';
  const [search, setSearch] = useState(params.get('q') || '');
  const [q, setQ] = useState(search);
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState(false);

  // Debounce typing before asking the server.
  useEffect(() => {
    const t = setTimeout(() => setQ(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  const resource = useResource(() => api.assignment(id, { status, q }), [id, status, q]);

  const remove = async (courseId) => {
    setBusy(true);
    try {
      await api.deleteAssignment(id);
      toast.success('Assignment deleted');
      navigate(`/professor/courses/${courseId}`);
    } catch (e) {
      toast.error(e.message);
      setBusy(false);
    }
  };

  return (
    <Resource resource={resource}>
      {({ assignment: a, course, counts, progress, submissions }) => (
        <>
          <PageHeader back={{ to: `/professor/courses/${course.id}`, label: `${course.code} ${course.title}` }} title={a.title}
            badges={<><TypeBadge type={a.submissionType} /><Badge icon="clock">Due {formatDate(a.deadline)}</Badge></>}>
            <a href={a.onedriveLink} target="_blank" rel="noopener noreferrer" className="btn-secondary"><Icon name="external" className="h-4 w-4" /> OneDrive</a>
            <Link to={`/professor/assignments/${a.id}/edit`} className="btn-primary"><Icon name="edit" className="h-4 w-4" /> Edit</Link>
            <Button variant="secondary" icon="trash" className="!text-red-600" onClick={() => setDeleting(true)}>Delete</Button>
          </PageHeader>

          <section className="card mb-6 flex flex-col gap-5 sm:flex-row sm:items-center">
            <ProgressRing percent={progress} />
            <div className="flex-1 space-y-3">
              {a.description && <p className="whitespace-pre-line text-sm text-slate-600">{a.description}</p>}
              <StatusBreakdown acknowledged={counts.acknowledged} submitted={counts.submitted} pending={counts.pending} />
            </div>
          </section>

          <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap gap-2" role="group" aria-label="Filter submissions by status">
              {filters.map(([key, label]) => (
                <button key={key} type="button" aria-pressed={status === key} onClick={() => setParams(key === 'all' ? {} : { status: key }, { replace: true })}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${status === key ? 'bg-slate-900 text-white' : 'border border-slate-200 bg-white text-slate-600 hover:border-slate-300'}`}>
                  {label} ({counts[key]})
                </button>
              ))}
            </div>
            <div className="relative lg:w-72">
              <Icon name="search" className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <input type="search" className="input pl-9" placeholder="Search student or group" aria-label="Search student or group" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
          </div>

          {submissions.length === 0 ? (
            <EmptyState icon="search" title="No students match">Try another status or search term.</EmptyState>
          ) : (
            <div className={`card !p-0 transition-opacity ${resource.loading ? 'opacity-60' : ''}`}>
              <div className="hidden grid-cols-[2fr_1fr_1.5fr_2fr] gap-4 border-b border-slate-100 px-5 py-3 text-xs font-semibold uppercase text-slate-400 md:grid">
                <span>Student</span><span>Group</span><span>Status</span><span>Activity</span>
              </div>
              <ul className="divide-y divide-slate-100">
                {submissions.map((s) => (
                  <li key={s.studentId} className="grid items-center gap-2 px-5 py-3.5 md:grid-cols-[2fr_1fr_1.5fr_2fr] md:gap-4">
                    <div className="flex min-w-0 items-center gap-3">
                      <Avatar name={s.name} />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">{s.name}</p>
                        <p className="truncate text-xs text-slate-500">{s.rollNumber || s.email}</p>
                      </div>
                    </div>
                    <p className="text-sm text-slate-600">
                      {a.submissionType === 'individual' ? <span className="text-slate-400">Individual</span> : s.groupName ? <>{s.groupName}{s.isLeader && <span className="ml-1 text-xs text-brand-600">(leader)</span>}</> : <span className="text-slate-400">No group</span>}
                    </p>
                    <div><StatusBadge status={s.status} late={s.isLate} /></div>
                    <div className="text-xs text-slate-500">
                      {s.acknowledgedAt ? <p>Acknowledged by {s.acknowledgedBy} · {formatDate(s.acknowledgedAt)}</p>
                        : s.submittedAt ? <p>Submitted by {s.submittedBy} · {formatDate(s.submittedAt)}</p>
                        : <p>—</p>}
                      {s.awaitingInclusion && <p className="text-amber-700">Joined after the group acknowledged</p>}
                      {s.note && <p className="mt-0.5 italic">“{s.note}”</p>}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {deleting && (
            <Modal title="Delete assignment" onClose={() => setDeleting(false)}>
              <p className="text-sm text-slate-600">Delete <b>{a.title}</b>? All its submissions and acknowledgments will be permanently removed.</p>
              <div className="mt-5 flex justify-end gap-2">
                <Button variant="secondary" onClick={() => setDeleting(false)}>Cancel</Button>
                <Button variant="danger" loading={busy} onClick={() => remove(course.id)}>Delete assignment</Button>
              </div>
            </Modal>
          )}
        </>
      )}
    </Resource>
  );
}
