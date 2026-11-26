import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client.js';
import { useToast } from '../../context/ToastContext.jsx';
import { AnimatedCheck, Alert, Button, Field, Modal } from '../ui/index.jsx';

// Two-step verification before the (irreversible) acknowledgment.
function AcknowledgeModal({ title, isGroup, memberCount, busy, error, onClose, onConfirm }) {
  const [sure, setSure] = useState(false);
  return (
    <Modal title={sure ? 'Confirm acknowledgment' : 'Have you submitted?'} onClose={onClose}>
      <p className="mb-4 text-sm text-slate-600">
        {!sure
          ? <>Is the final version of <b>{title}</b> uploaded to the OneDrive folder?</>
          : isGroup
            ? <>You are acknowledging for <b>all {memberCount} members</b> of your group. This cannot be undone.</>
            : <>You are acknowledging your submission of <b>{title}</b>. This cannot be undone.</>}
      </p>
      <Alert>{error}</Alert>
      <div className="mt-4 flex justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onClose} disabled={busy}>{sure ? 'Cancel' : 'Not yet'}</Button>
        {sure
          ? <Button key="confirm" variant="success" loading={busy} onClick={onConfirm}>Confirm acknowledgment</Button>
          : <Button key="yes" onClick={() => setSure(true)}>Yes, I have submitted</Button>}
      </div>
    </Modal>
  );
}

// The student's actions for one assignment; which controls appear depends on status and role.
export default function SubmissionPanel({ assignment, my, members, courseId, onUpdate }) {
  const toast = useToast();
  const [note, setNote] = useState(my.note);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [celebrate, setCelebrate] = useState(false);
  const isGroup = assignment.submissionType === 'group';
  const leader = members.find((m) => m.isLeader);
  const uncovered = members.filter((m) => m.status !== 'acknowledged');

  const run = async (kind, action, message) => {
    setBusy(kind);
    setError('');
    try {
      onUpdate(await action());
      toast.success(message);
      setConfirming(false);
      if (kind === 'ack') setCelebrate(true);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy('');
    }
  };
  const acknowledge = () => run('ack', () => api.acknowledge(assignment.id), isGroup ? 'Acknowledged for your group' : 'Submission acknowledged');

  if (isGroup && !my.groupId && my.status !== 'acknowledged') {
    return (
      <Alert tone="amber">
        This is a group assignment and you are not in a group yet.{' '}
        <Link to={`/student/courses/${courseId}?tab=group`} className="font-bold underline">Create or join a group</Link>
      </Alert>
    );
  }

  if (my.status === 'acknowledged') {
    return (
      <div className="flex animate-pop flex-col items-center rounded-2xl bg-emerald-50 p-6 text-center">
        <AnimatedCheck />
        <h3 className="mt-3 text-lg font-bold text-emerald-900">{celebrate ? 'Nice work, all done!' : 'Submission acknowledged'}</h3>
        <p className="mt-1 text-sm text-emerald-800">
          {isGroup ? `${my.acknowledgedBy} acknowledged this for your group.` : 'There is nothing else you need to do.'}
          {my.isLate && ' It was recorded after the deadline.'}
        </p>
        {isGroup && my.isLeader && uncovered.length > 0 && (
          <div className="mt-4">
            <p className="mb-2 text-sm text-amber-800">{uncovered.map((m) => m.name).join(', ')} joined after the acknowledgment.</p>
            <Button loading={busy === 'ack'} onClick={acknowledge}>Include new members</Button>
          </div>
        )}
        <div className="mt-3"><Alert>{error}</Alert></div>
      </div>
    );
  }

  if (my.awaitingInclusion) {
    return <Alert tone="amber">Your group acknowledged this before you joined. Ask {leader?.name} (group leader) to include you.</Alert>;
  }

  const submitted = my.status === 'submitted';
  const canAck = !isGroup || my.isLeader;

  return (
    <div className="space-y-4">
      <Alert tone={submitted ? 'blue' : 'amber'}>
        {!submitted
          ? <><b>Step 1:</b> upload your work using the OneDrive link, then mark it as submitted{isGroup ? ' (any member can do this)' : ''}.</>
          : canAck
            ? <><b>Step 2:</b> acknowledge the submission{isGroup ? ' on behalf of your group' : ''} to finish.</>
            : <>Submitted. <b>Waiting for {leader?.name}</b>, your group leader, to acknowledge. You will see the update here.</>}
      </Alert>

      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); run('submit', () => api.submit(assignment.id, note), submitted ? 'Note updated' : 'Marked as submitted'); }}>
        <Field label="Note for your professor (optional)" as="textarea" rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. File name, or anything to know" hint={`${note.length}/500`} />
        <Button variant={submitted ? 'secondary' : 'primary'} icon="upload" loading={busy === 'submit'} disabled={!!busy}>
          {submitted ? 'Update submission' : 'Mark as submitted'}
        </Button>
      </form>

      {!confirming && <Alert>{error}</Alert>}

      {submitted && canAck && (
        <Button variant="success" icon="check" className="w-full" onClick={() => { setError(''); setConfirming(true); }}>
          Acknowledge submission
        </Button>
      )}
      {submitted && !canAck && (
        <Button variant="secondary" className="w-full" disabled>Only the group leader can acknowledge</Button>
      )}

      {confirming && (
        <AcknowledgeModal title={assignment.title} isGroup={isGroup} memberCount={members.length}
          busy={busy === 'ack'} error={error} onClose={() => setConfirming(false)} onConfirm={acknowledge} />
      )}
    </div>
  );
}
