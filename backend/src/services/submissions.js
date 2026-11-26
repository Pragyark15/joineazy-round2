// The submission state machine:  pending -> submitted -> acknowledged
//   individual assignment: the student does both steps
//   group assignment:      any member may submit; only the LEADER acknowledges,
//                          which credits every current member at once
const { transaction } = require('../db');
const HttpError = require('../utils/httpError');

// Loads the assignment as seen by this student and works out the "unit" (student or group).
async function loadContext(db, assignmentId, studentId) {
  const { rows } = await db.query(
    `SELECT a.id, a.submission_type, v.group_id, v.is_leader
     FROM student_assignment_status v JOIN assignments a ON a.id = v.assignment_id
     WHERE v.assignment_id = $1 AND v.student_id = $2`,
    [assignmentId, studentId]
  );
  const ctx = rows[0];
  if (!ctx) throw new HttpError(404, 'Assignment not found');
  const isGroup = ctx.submission_type === 'group';
  if (isGroup && !ctx.group_id) {
    throw new HttpError(400, 'This is a group assignment. Create or join a group first.');
  }
  const credited = await db.query('SELECT 1 FROM acknowledgments WHERE assignment_id = $1 AND student_id = $2', [
    assignmentId,
    studentId,
  ]);
  return {
    isGroup,
    isLeader: ctx.is_leader,
    groupId: ctx.group_id,
    column: isGroup ? 'group_id' : 'student_id',
    unitId: isGroup ? ctx.group_id : studentId,
    credited: credited.rowCount > 0,
  };
}

// FOR UPDATE serialises concurrent acknowledge / submit requests for the same unit.
const lockSubmission = async (db, assignmentId, ctx) =>
  (
    await db.query(`SELECT * FROM submissions WHERE assignment_id = $1 AND ${ctx.column} = $2 FOR UPDATE`, [
      assignmentId,
      ctx.unitId,
    ])
  ).rows[0];

// Marks work as uploaded (or updates the note while it is still unacknowledged).
const submit = (assignmentId, studentId, note) =>
  transaction(async (db) => {
    const ctx = await loadContext(db, assignmentId, studentId);
    const existing = await lockSubmission(db, assignmentId, ctx);
    if (ctx.credited || existing?.acknowledged_at) {
      throw new HttpError(409, 'This submission has already been acknowledged');
    }
    if (existing) {
      await db.query('UPDATE submissions SET note = $1, submitted_by = $2, submitted_at = now() WHERE id = $3', [
        note,
        studentId,
        existing.id,
      ]);
    } else {
      await db.query(
        `INSERT INTO submissions (assignment_id, ${ctx.column}, note, submitted_by) VALUES ($1,$2,$3,$4)`,
        [assignmentId, ctx.unitId, note, studentId]
      );
    }
  });

const acknowledge = (assignmentId, studentId) =>
  transaction(async (db) => {
    const ctx = await loadContext(db, assignmentId, studentId);
    if (ctx.isGroup && !ctx.isLeader) {
      throw new HttpError(403, 'Only the group leader can acknowledge a group submission');
    }
    const submission = await lockSubmission(db, assignmentId, ctx);
    if (!submission) throw new HttpError(409, 'Mark the work as submitted before acknowledging it');

    // Credit every current member. Re-running only adds members who joined afterwards.
    const credit = ctx.isGroup
      ? await db.query(
          `INSERT INTO acknowledgments (assignment_id, student_id, submission_id)
           SELECT $1, gm.student_id, $2 FROM group_members gm WHERE gm.group_id = $3
           ON CONFLICT DO NOTHING`,
          [assignmentId, submission.id, ctx.groupId]
        )
      : await db.query(
          `INSERT INTO acknowledgments (assignment_id, student_id, submission_id)
           VALUES ($1,$2,$3) ON CONFLICT DO NOTHING`,
          [assignmentId, studentId, submission.id]
        );
    if (!credit.rowCount) throw new HttpError(409, 'Already acknowledged');

    if (!submission.acknowledged_at) {
      await db.query('UPDATE submissions SET acknowledged_by = $1, acknowledged_at = now() WHERE id = $2', [
        studentId,
        submission.id,
      ]);
    }
    return { creditedMembers: credit.rowCount };
  });

module.exports = { submit, acknowledge };
