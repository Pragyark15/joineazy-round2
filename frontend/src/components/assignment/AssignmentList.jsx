import { useState } from 'react';
import { Link } from 'react-router-dom';
import { deadlineInfo, formatDate } from '../../lib/format.js';
import { Badge, EmptyState, Icon, STATUS, StatusBadge, TypeBadge } from '../ui/index.jsx';

const filters = [['all', 'All'], ['pending', 'Not submitted'], ['submitted', 'Awaiting'], ['acknowledged', 'Acknowledged']];

// One line telling the student exactly what to do next.
function prompt({ submissionType, my }) {
  const group = submissionType === 'group';
  if (group && !my.groupId && my.status !== 'acknowledged') return 'Join or create a group to submit this.';
  if (my.awaitingInclusion) return 'Your group acknowledged before you joined. Ask the leader to include you.';
  if (my.status === 'pending') return 'Upload your work, then mark it as submitted.';
  if (my.status === 'submitted') return group && !my.isLeader ? 'Waiting for your group leader to acknowledge.' : 'Acknowledge to finish.';
  return `Acknowledged${group ? ` by ${my.acknowledgedBy}` : ''} on ${formatDate(my.acknowledgedAt)}`;
}

export default function AssignmentList({ assignments }) {
  const [filter, setFilter] = useState('all');
  const shown = assignments.filter((a) => filter === 'all' || a.my.status === filter);

  if (!assignments.length) return <EmptyState title="No assignments yet">Your professor has not posted any work for this course.</EmptyState>;

  return (
    <>
      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Filter by status">
        {filters.map(([id, label]) => (
          <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${filter === id ? 'bg-slate-900 text-white' : 'border border-slate-200 bg-white text-slate-600 hover:border-slate-300'}`}>
            {label} ({assignments.filter((a) => id === 'all' || a.my.status === id).length})
          </button>
        ))}
      </div>
      {shown.length === 0 && <EmptyState icon="search" title="Nothing in this view">Try a different filter.</EmptyState>}
      <ul className="space-y-3">
        {shown.map((a, i) => {
          const done = a.my.status === 'acknowledged';
          const due = deadlineInfo(a.deadline, done);
          return (
            <li key={a.id} className="animate-fade-up" style={{ animationDelay: `${i * 60}ms` }}>
              <Link to={`/student/assignments/${a.id}`} className="card-link group flex items-start gap-4">
                <span className={`mt-0.5 hidden rounded-xl p-2.5 text-white sm:block ${STATUS[a.my.status].bar}`}>
                  <Icon name={STATUS[a.my.status].icon} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-slate-900">{a.title}</span>
                    <StatusBadge status={a.my.status} late={a.my.isLate} />
                  </span>
                  <span className="mt-2 flex flex-wrap items-center gap-2">
                    <TypeBadge type={a.submissionType} />
                    <Badge tone={due.tone} icon="clock">{due.text}</Badge>
                  </span>
                  <span className="mt-2 block text-sm text-slate-500">{prompt(a)}</span>
                </span>
                <Icon name="arrow" className="mt-3 hidden h-5 w-5 text-slate-300 transition group-hover:translate-x-1 group-hover:text-brand-600 sm:block" />
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}
