import { useState } from 'react';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { useForm } from '../../hooks/useForm.js';
import { useResource } from '../../hooks/useResource.js';
import { rules } from '../../lib/validation.js';
import { plural } from '../../lib/format.js';
import { Alert, Avatar, Badge, Button, Field, Modal, Resource } from '../ui/index.jsx';
import CopyCode from '../ui/CopyCode.jsx';

function NoGroup({ courseId, available, act, busy, done }) {
  const join = useForm({ code: '' }, { code: rules.required('Enter a join code') }, async ({ code }) => {
    await api.joinGroup(code);
    done('You joined the group');
  });
  const create = useForm({ name: '', members: '' }, { name: (v) => (v.trim().length < 2 ? 'Give your group a name' : '') }, async (v) => {
    await api.createGroup(courseId, { name: v.name, members: v.members.split(/[\s,;]+/).filter(Boolean) });
    done('Group created. You are the leader.');
  });

  return (
    <div className="grid items-start gap-5 lg:grid-cols-2">
      <div className="space-y-5">
        <form onSubmit={join.submit} noValidate className="card space-y-3">
          <h2 className="font-bold">Join with a code</h2>
          <p className="text-sm text-slate-500">A group leader can share their code. You join instantly.</p>
          <Alert>{join.formError}</Alert>
          <Field label="Group join code" maxLength={8} autoComplete="off" placeholder="e.g. 4F9A2C" {...join.field('code')} />
          <Button loading={join.busy}>Join group</Button>
        </form>
        <form onSubmit={create.submit} noValidate className="card space-y-3">
          <h2 className="font-bold">Create a group</h2>
          <p className="text-sm text-slate-500">You become the leader and acknowledge submissions for the group.</p>
          <Alert>{create.formError}</Alert>
          <Field label="Group name" {...create.field('name')} />
          <Field label="Add classmates (optional)" as="textarea" rows={2} placeholder="email or roll number, separated by commas" {...create.field('members')} />
          <Button loading={create.busy}>Create group</Button>
        </form>
      </div>
      <section className="card">
        <h2 className="font-bold">Request to join</h2>
        <p className="mb-2 text-sm text-slate-500">The group leader approves or rejects your request.</p>
        {available.length === 0 && <p className="py-4 text-sm text-slate-500">No groups in this course yet.</p>}
        <ul className="divide-y divide-slate-100">
          {available.map((g) => (
            <li key={g.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
              <div>
                <p className="text-sm font-semibold">{g.name}</p>
                <p className="text-xs text-slate-500">Leader: {g.leaderName} · {plural(g.memberCount, 'member')}</p>
              </div>
              {g.requested ? (
                <span className="flex items-center gap-2">
                  <Badge tone="amber" icon="clock">Waiting for leader</Badge>
                  <Button variant="secondary" className="btn-sm" disabled={busy} onClick={() => act(() => api.cancelRequest(g.id), 'Request cancelled')}>Cancel</Button>
                </span>
              ) : (
                <Button variant="secondary" className="btn-sm" disabled={busy} onClick={() => act(() => api.requestJoin(g.id), `Request sent to ${g.leaderName}`)}>Request to join</Button>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function MyGroup({ group, requests, act, busy, done }) {
  const { user } = useAuth();
  const [confirm, setConfirm] = useState(null);
  const add = useForm({ identifier: '' }, { identifier: rules.required('Enter an email or roll number') }, async ({ identifier }) => {
    await api.addMember(group.id, identifier);
    add.setValues({ identifier: '' });
    done('Member added');
  });
  const ask = (title, body, label, action, message) => setConfirm({ title, body, label, action, message });

  return (
    <div className="grid items-start gap-5 lg:grid-cols-5">
      <section className="card lg:col-span-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold">{group.name}</h2>
            <p className="text-sm text-slate-500">{plural(group.members.length, 'member')}</p>
          </div>
          {group.isLeader ? <Badge tone="brand" icon="crown">You are the leader</Badge> : <Badge>Member</Badge>}
        </div>
        <ul className="divide-y divide-slate-100">
          {group.members.map((m) => (
            <li key={m.id} className="flex flex-wrap items-center gap-3 py-3">
              <Avatar name={m.name} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{m.name}{m.id === user.id && <span className="font-normal text-slate-400"> (you)</span>}</p>
                <p className="truncate text-xs text-slate-500">{m.email}{m.rollNumber && ` · ${m.rollNumber}`}</p>
              </div>
              {m.isLeader && <Badge tone="brand" icon="crown">Leader</Badge>}
              {group.isLeader && !m.isLeader && (
                <span className="flex gap-1.5">
                  <Button variant="secondary" className="btn-sm" disabled={busy}
                    onClick={() => ask('Transfer leadership', `${m.name} will be able to acknowledge submissions and manage the group. You will become a member.`, 'Make leader', () => api.makeLeader(group.id, m.id), `${m.name} is now the leader`)}>Make leader</Button>
                  <Button variant="secondary" className="btn-sm !text-red-600" disabled={busy}
                    onClick={() => ask('Remove member', `Remove ${m.name} from ${group.name}?`, 'Remove', () => api.removeMember(group.id, m.id), 'Member removed')}>Remove</Button>
                </span>
              )}
            </li>
          ))}
        </ul>
        <div className="mt-4 border-t border-slate-100 pt-4">
          {group.isLeader ? (
            <Button variant="secondary" icon="trash" className="btn-sm !text-red-600" disabled={busy}
              onClick={() => ask('Delete group', 'The group will be removed for every member. Groups with acknowledged work cannot be deleted.', 'Delete group', () => api.deleteGroup(group.id), 'Group deleted')}>Delete group</Button>
          ) : (
            <Button variant="secondary" icon="logout" className="btn-sm" disabled={busy}
              onClick={() => ask('Leave group', 'Work already acknowledged for you stays on your record.', 'Leave group', () => api.removeMember(group.id, user.id), 'You left the group')}>Leave group</Button>
          )}
        </div>
      </section>

      <div className="space-y-5 lg:col-span-2">
        {group.isLeader ? (
          <>
            {requests.length > 0 && (
              <section className="card animate-pop !border-amber-300">
                <h2 className="mb-1 flex items-center gap-2 font-bold">Join requests <Badge tone="amber">{requests.length}</Badge></h2>
                <ul className="divide-y divide-slate-100">
                  {requests.map((r) => (
                    <li key={r.id} className="py-3">
                      <p className="text-sm font-semibold">{r.name}</p>
                      <p className="mb-2 text-xs text-slate-500">{r.email}</p>
                      <div className="flex gap-2">
                        <Button className="btn-sm" disabled={busy} onClick={() => act(() => api.approveRequest(group.id, r.id), `${r.name} joined`)}>Approve</Button>
                        <Button variant="secondary" className="btn-sm" disabled={busy} onClick={() => act(() => api.rejectRequest(group.id, r.id), 'Request rejected')}>Reject</Button>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            <form onSubmit={add.submit} noValidate className="card space-y-3">
              <h2 className="font-bold">Add a member</h2>
              <Alert>{add.formError}</Alert>
              <Field label="Email or roll number" placeholder="isha@student.com" {...add.field('identifier')} />
              <Button loading={add.busy}>Add to group</Button>
            </form>
            <section className="card">
              <h2 className="font-bold">Invite with a code</h2>
              <p className="mb-3 text-sm text-slate-500">Anyone in this course without a group can join with it.</p>
              <div className="flex flex-wrap items-center gap-2">
                <CopyCode code={group.joinCode} label="Join code" />
                <Button variant="secondary" className="btn-sm" disabled={busy} onClick={() => act(() => api.newJoinCode(group.id), 'New code generated')}>New code</Button>
              </div>
            </section>
          </>
        ) : (
          <Alert tone="blue">Only your group leader can acknowledge group submissions, add members or approve join requests.</Alert>
        )}
      </div>

      {confirm && (
        <Modal title={confirm.title} onClose={() => setConfirm(null)}>
          <p className="text-sm text-slate-600">{confirm.body}</p>
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setConfirm(null)}>Cancel</Button>
            <Button variant="danger" loading={busy} onClick={async () => { await act(confirm.action, confirm.message); setConfirm(null); }}>{confirm.label}</Button>
          </div>
        </Modal>
      )}
    </div>
  );
}

export default function GroupPanel({ courseId, onChange }) {
  const toast = useToast();
  const resource = useResource(() => api.group(courseId), [courseId]);
  const [busy, setBusy] = useState(false);

  const done = (message) => {
    toast.success(message);
    resource.reload();
    onChange();
  };
  const act = async (action, message) => {
    setBusy(true);
    try {
      await action();
      done(message);
    } catch (e) {
      toast.error(e.message);
      resource.reload();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Resource resource={resource}>
      {({ group, requests, available }) =>
        group
          ? <MyGroup group={group} requests={requests} act={act} busy={busy} done={done} />
          : <NoGroup courseId={courseId} available={available} act={act} busy={busy} done={done} />
      }
    </Resource>
  );
}
