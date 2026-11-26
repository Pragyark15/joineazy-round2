import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../../api/client.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useForm } from '../../hooks/useForm.js';
import { useResource } from '../../hooks/useResource.js';
import { toLocalInput } from '../../lib/format.js';
import { rules } from '../../lib/validation.js';
import { Alert, Button, Field, Icon, PageHeader, Resource } from '../../components/ui/index.jsx';

const Choice = ({ checked, onSelect, icon, title, text }) => (
  <button type="button" role="radio" aria-checked={checked} onClick={onSelect}
    className={`flex items-start gap-3 rounded-xl border-2 p-4 text-left transition ${checked ? 'border-brand-600 bg-brand-50' : 'border-slate-200 hover:border-slate-300'}`}>
    <span className={checked ? 'text-brand-600' : 'text-slate-400'}><Icon name={icon} /></span>
    <span><span className="block text-sm font-bold">{title}</span><span className="text-xs text-slate-500">{text}</span></span>
  </button>
);

function Editor({ courseId, existing, groups }) {
  const navigate = useNavigate();
  const toast = useToast();
  const back = existing ? `/professor/assignments/${existing.id}` : `/professor/courses/${courseId}`;
  const form = useForm(
    existing
      ? { ...existing, deadline: toLocalInput(existing.deadline) }
      : { title: '', description: '', deadline: '', onedriveLink: '', submissionType: 'individual', assignToAll: true, groupIds: [] },
    {
      title: (v) => (v.trim().length < 2 ? 'Enter a title' : ''),
      deadline: rules.required('Choose a deadline'),
      onedriveLink: (v) => (/^https?:\/\/\S+\.\S+/i.test(v.trim()) ? '' : 'Enter a full link, starting with https://'),
    },
    async (v) => {
      const body = {
        title: v.title, description: v.description, deadline: new Date(v.deadline).toISOString(), onedriveLink: v.onedriveLink,
        submissionType: v.submissionType, assignToAll: v.assignToAll, groupIds: v.groupIds,
      };
      const { assignment } = existing
        ? await api.updateAssignment(existing.id, body)
        : await api.createAssignment({ ...body, courseId: Number(courseId) });
      toast.success(existing ? 'Assignment updated' : 'Assignment published');
      navigate(`/professor/assignments/${assignment.id}`);
    }
  );
  const v = form.values;
  const toggle = (gid) => form.setValue('groupIds', v.groupIds.includes(gid) ? v.groupIds.filter((x) => x !== gid) : [...v.groupIds, gid]);

  return (
    <>
      <PageHeader back={{ to: back, label: 'Back' }} title={existing ? 'Edit assignment' : 'New assignment'} />
      <form onSubmit={form.submit} noValidate className="card max-w-2xl space-y-5">
        <Alert>{form.formError}</Alert>
        <Field label="Title" {...form.field('title')} />
        <Field label="Description" as="textarea" rows={4} {...form.field('description')} />
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Deadline" type="datetime-local" {...form.field('deadline')} />
          <Field label="OneDrive submission link" type="url" placeholder="https://onedrive.live.com/…" {...form.field('onedriveLink')} />
        </div>
        <fieldset>
          <legend className="label">Submission type</legend>
          <div className="grid gap-3 sm:grid-cols-2" role="radiogroup">
            <Choice icon="user" title="Individual" text="Each student submits and acknowledges." checked={v.submissionType === 'individual'} onSelect={() => form.setValue('submissionType', 'individual')} />
            <Choice icon="users" title="Group" text="The group leader acknowledges for everyone." checked={v.submissionType === 'group'} onSelect={() => form.setValue('submissionType', 'group')} />
          </div>
        </fieldset>
        {v.submissionType === 'group' && (
          <fieldset className="animate-fade-up">
            <legend className="label">Assign to</legend>
            <div className="flex flex-wrap gap-5 text-sm">
              <label className="flex items-center gap-2"><input type="radio" name="target" checked={v.assignToAll} onChange={() => form.setValue('assignToAll', true)} /> All students</label>
              <label className="flex items-center gap-2"><input type="radio" name="target" checked={!v.assignToAll} onChange={() => form.setValue('assignToAll', false)} /> Specific groups</label>
            </div>
            {!v.assignToAll && (
              <div className="mt-3 max-h-48 space-y-2 overflow-y-auto rounded-xl border border-slate-200 p-3">
                {groups.length === 0 && <p className="text-sm text-slate-500">No groups exist in this course yet.</p>}
                {groups.map((g) => (
                  <label key={g.id} className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={v.groupIds.includes(g.id)} onChange={() => toggle(g.id)} />
                    {g.name} <span className="text-xs text-slate-400">({g.members.length})</span>
                  </label>
                ))}
              </div>
            )}
          </fieldset>
        )}
        <div className="flex gap-2">
          <Button loading={form.busy}>{existing ? 'Save changes' : 'Publish assignment'}</Button>
          <Link to={back} className="btn-secondary">Cancel</Link>
        </div>
      </form>
    </>
  );
}

export default function AssignmentForm() {
  const { id, courseId } = useParams();
  const resource = useResource(async () => {
    const existing = id ? (await api.assignment(id)).assignment : null;
    const course = await api.course(existing ? existing.courseId : courseId);
    return { existing, courseId: course.course.id, groups: course.groups };
  }, [id, courseId]);

  // The editor mounts once with loaded data; background refreshes must not reset typed input.
  return <Resource resource={resource}>{(data) => <Editor key={id || 'new'} {...data} />}</Resource>;
}
