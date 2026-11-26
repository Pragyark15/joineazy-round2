import { useCallback } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { api } from '../../api/client.js';
import { useResource } from '../../hooks/useResource.js';
import { PageHeader, ProgressBar, Resource, Tabs, AnimatedCheck } from '../../components/ui/index.jsx';
import AssignmentList from '../../components/assignment/AssignmentList.jsx';
import GroupPanel from '../../components/group/GroupPanel.jsx';

export default function Course() {
  const { id } = useParams();
  const resource = useResource(() => api.course(id), [id]);
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'group' ? 'group' : 'assignments';
  const { reload } = resource;
  const changed = useCallback(() => reload(), [reload]);

  return (
    <Resource resource={resource}>
      {({ course, assignments, progress }) => (
        <>
          <PageHeader back={{ to: '/student', label: 'My courses' }} title={course.title}
            subtitle={`${course.code} · ${course.professorName}`} />
          {course.description && <p className="-mt-2 mb-5 max-w-2xl text-sm text-slate-600">{course.description}</p>}

          <div className="card mb-6 flex items-center gap-4">
            <div className="flex-1">
              <ProgressBar percent={progress.percent} size="h-3" label={`Course progress: ${progress.acknowledged} of ${progress.total} acknowledged`} />
            </div>
            {progress.total > 0 && progress.acknowledged === progress.total && <AnimatedCheck className="h-10 w-10" />}
          </div>

          <Tabs label="Course sections" active={tab}
            onChange={(t) => setParams(t === 'group' ? { tab: t } : {}, { replace: true })}
            tabs={[{ id: 'assignments', label: 'Assignments', count: assignments.length }, { id: 'group', label: 'My group' }]} />

          {tab === 'group' ? <GroupPanel courseId={course.id} onChange={changed} /> : <AssignmentList assignments={assignments} />}
        </>
      )}
    </Resource>
  );
}
