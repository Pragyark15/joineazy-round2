const router = require('express').Router();
const { z } = require('zod');
const { query, transaction } = require('../db');
const validate = require('../middleware/validate');
const { authenticate, requireRole } = require('../middleware/auth');
const asyncHandler = require('../utils/asyncHandler');
const HttpError = require('../utils/httpError');
const { toId, percent } = require('../utils/ids');
const access = require('../services/access');
const format = require('../services/format');
const submissions = require('../services/submissions');

router.use(authenticate);

const fields = {
  title: z.string().trim().min(2, 'Title must be at least 2 characters').max(200),
  description: z.string().trim().max(5000).default(''),
  deadline: z.string().refine((s) => !Number.isNaN(Date.parse(s)), 'Choose a valid deadline'),
  onedriveLink: z
    .string()
    .trim()
    .url('Enter a full link, starting with https://')
    .max(2000)
    .refine((u) => /^https?:\/\//i.test(u), 'Link must start with http:// or https://'),
  submissionType: z.enum(['individual', 'group']),
  assignToAll: z.boolean().default(true),
  groupIds: z.array(z.number().int()).default([]),
};
const needsTargets = [
  (d) => d.submissionType === 'individual' || d.assignToAll || d.groupIds.length > 0,
  { message: 'Select at least one group', path: ['groupIds'] },
];
const createSchema = z.object({ ...fields, courseId: z.number().int().positive() }).refine(...needsTargets);
const updateSchema = z.object(fields).refine(...needsTargets);

// Targeting specific groups only makes sense for group assignments.
const targetsAll = (d) => d.submissionType === 'individual' || d.assignToAll;

async function saveTargets(db, assignmentId, courseId, data) {
  await db.query('DELETE FROM assignment_groups WHERE assignment_id = $1', [assignmentId]);
  if (targetsAll(data)) return;
  const inserted = await db.query(
    `INSERT INTO assignment_groups (assignment_id, group_id)
     SELECT $1, id FROM groups WHERE course_id = $2 AND id = ANY($3::int[])`,
    [assignmentId, courseId, data.groupIds]
  );
  if (!inserted.rowCount) throw new HttpError(400, 'Select at least one group from this course');
}

// ---------- professor CRUD ----------
router.post(
  '/',
  requireRole('professor'),
  validate(createSchema),
  asyncHandler(async (req, res) => {
    const d = req.body;
    const course = await access.getOwnedCourse(d.courseId, req.user.id);
    const row = await transaction(async (db) => {
      const { rows } = await db.query(
        `INSERT INTO assignments (course_id, title, description, deadline, onedrive_link, submission_type, assign_to_all)
         VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
        [course.id, d.title, d.description, d.deadline, d.onedriveLink, d.submissionType, targetsAll(d)]
      );
      await saveTargets(db, rows[0].id, course.id, d);
      return rows[0];
    });
    res.status(201).json({ assignment: format.assignment(row) });
  })
);

router.put(
  '/:id',
  requireRole('professor'),
  validate(updateSchema),
  asyncHandler(async (req, res) => {
    const d = req.body;
    const current = await access.getOwnedAssignment(toId(req.params.id), req.user.id);
    if (d.submissionType !== current.submission_type) {
      const used = await query('SELECT 1 FROM submissions WHERE assignment_id = $1 LIMIT 1', [current.id]);
      if (used.rowCount) {
        throw new HttpError(409, 'Submission type cannot change after students have submitted', {
          submissionType: 'Locked: submissions exist',
        });
      }
    }
    const row = await transaction(async (db) => {
      const { rows } = await db.query(
        `UPDATE assignments SET title=$1, description=$2, deadline=$3, onedrive_link=$4,
           submission_type=$5, assign_to_all=$6, updated_at=now() WHERE id=$7 RETURNING *`,
        [d.title, d.description, d.deadline, d.onedriveLink, d.submissionType, targetsAll(d), current.id]
      );
      await saveTargets(db, current.id, current.course_id, d);
      return rows[0];
    });
    res.json({ assignment: format.assignment(row) });
  })
);

router.delete(
  '/:id',
  requireRole('professor'),
  asyncHandler(async (req, res) => {
    const current = await access.getOwnedAssignment(toId(req.params.id), req.user.id);
    await query('DELETE FROM assignments WHERE id = $1', [current.id]);
    res.status(204).end();
  })
);

// ---------- assignment page ----------
async function studentView(id, studentId) {
  const { rows } = await query(
    `SELECT a.*, c.code AS course_code, c.title AS course_title, v.*
     FROM student_assignment_status v
     JOIN assignments a ON a.id = v.assignment_id
     JOIN courses c ON c.id = a.course_id
     WHERE v.assignment_id = $1 AND v.student_id = $2`,
    [id, studentId]
  );
  const r = rows[0];
  if (!r) throw new HttpError(404, 'Assignment not found');
  const members = r.group_id
    ? (
        await query(
          `SELECT u.id, u.name, v.status, v.is_leader FROM student_assignment_status v
           JOIN users u ON u.id = v.student_id
           WHERE v.assignment_id = $1 AND v.group_id = $2
           ORDER BY v.is_leader DESC, u.name`,
          [id, r.group_id]
        )
      ).rows.map((m) => ({ id: m.id, name: m.name, status: m.status, isLeader: m.is_leader }))
    : [];
  return {
    assignment: format.assignment({ ...r, id: r.assignment_id }),
    course: { id: r.course_id, code: r.course_code, title: r.course_title },
    my: format.status(r),
    members,
  };
}

const filterSchema = z.object({
  status: z.enum(['all', 'pending', 'submitted', 'acknowledged', 'late']).default('all'),
  q: z.string().trim().max(100).default(''),
});

async function professorView(id, professorId, rawFilter) {
  const filter = filterSchema.safeParse(rawFilter);
  if (!filter.success) throw new HttpError(400, 'Unknown status filter');
  const { status, q } = filter.data;
  const a = await access.getOwnedAssignment(id, professorId);

  const [all, targets] = await Promise.all([
    query(
      `SELECT v.*, u.name, u.email, s.roll_number FROM student_assignment_status v
       JOIN users u ON u.id = v.student_id
       JOIN students s ON s.user_id = v.student_id
       WHERE v.assignment_id = $1 ORDER BY v.group_name NULLS LAST, u.name`,
      [id]
    ),
    query('SELECT group_id FROM assignment_groups WHERE assignment_id = $1', [id]),
  ]);

  const rows = all.rows.map((r) => ({
    studentId: r.student_id,
    name: r.name,
    email: r.email,
    rollNumber: r.roll_number,
    ...format.status(r),
  }));
  const count = (fn) => rows.filter(fn).length;
  const counts = {
    all: rows.length,
    pending: count((r) => r.status === 'pending'),
    submitted: count((r) => r.status === 'submitted'),
    acknowledged: count((r) => r.status === 'acknowledged'),
    late: count((r) => r.isLate),
  };
  const needle = q.toLowerCase();
  const filtered = rows.filter(
    (r) =>
      (status === 'all' || (status === 'late' ? r.isLate : r.status === status)) &&
      (!needle || [r.name, r.email, r.rollNumber, r.groupName].some((v) => v?.toLowerCase().includes(needle)))
  );

  return {
    assignment: { ...format.assignment(a), groupIds: targets.rows.map((t) => t.group_id) },
    course: { id: a.course_id, code: a.course_code, title: a.course_title },
    counts,
    progress: percent(counts.acknowledged, counts.all),
    submissions: filtered,
  };
}

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = toId(req.params.id);
    res.json(
      req.user.role === 'professor'
        ? await professorView(id, req.user.id, req.query)
        : await studentView(id, req.user.id)
    );
  })
);

// ---------- student actions ----------
router.post(
  '/:id/submit',
  requireRole('student'),
  validate(z.object({ note: z.string().trim().max(500, 'Keep the note under 500 characters').default('') })),
  asyncHandler(async (req, res) => {
    const id = toId(req.params.id);
    await submissions.submit(id, req.user.id, req.body.note);
    res.status(201).json(await studentView(id, req.user.id));
  })
);

router.post(
  '/:id/acknowledge',
  requireRole('student'),
  validate(z.object({ confirmed: z.literal(true, { errorMap: () => ({ message: 'Confirmation required' }) }) })),
  asyncHandler(async (req, res) => {
    const id = toId(req.params.id);
    const result = await submissions.acknowledge(id, req.user.id);
    res.status(201).json({ ...result, ...(await studentView(id, req.user.id)) });
  })
);

module.exports = router;
