const router = require('express').Router();
const { z } = require('zod');
const { query } = require('../db');
const validate = require('../middleware/validate');
const { authenticate, requireRole } = require('../middleware/auth');
const asyncHandler = require('../utils/asyncHandler');
const HttpError = require('../utils/httpError');
const { toId, percent } = require('../utils/ids');
const access = require('../services/access');
const format = require('../services/format');

router.use(authenticate);

const courseSchema = z.object({
  code: z.string().trim().min(2, 'Course code is required').max(20),
  title: z.string().trim().min(2, 'Title is required').max(150),
  description: z.string().trim().max(2000).default(''),
});

// ---------- list: enrolled courses (student) or taught courses with analytics (professor) ----------
router.get(
  '/',
  asyncHandler(async (req, res) => {
    if (req.user.role === 'student') {
      const { rows } = await query(
        `SELECT c.*, u.name AS professor_name,
           COUNT(v.assignment_id)::int AS total,
           COUNT(*) FILTER (WHERE v.status = 'acknowledged')::int AS acknowledged,
           COUNT(*) FILTER (WHERE v.status = 'submitted')::int AS submitted,
           MIN(a.deadline) FILTER (WHERE v.status <> 'acknowledged' AND a.deadline > now()) AS next_deadline,
           COUNT(*) FILTER (WHERE v.status <> 'acknowledged' AND a.deadline <= now())::int AS overdue
         FROM enrollments e
         JOIN courses c ON c.id = e.course_id
         JOIN users u ON u.id = c.professor_id
         LEFT JOIN student_assignment_status v ON v.course_id = c.id AND v.student_id = e.student_id
         LEFT JOIN assignments a ON a.id = v.assignment_id
         WHERE e.student_id = $1
         GROUP BY c.id, u.name ORDER BY c.code`,
        [req.user.id]
      );
      return res.json({
        courses: rows.map((r) => ({
          ...format.course(r),
          total: r.total,
          acknowledged: r.acknowledged,
          submitted: r.submitted,
          overdue: r.overdue,
          nextDeadline: r.next_deadline,
          progress: percent(r.acknowledged, r.total),
        })),
      });
    }

    const { rows } = await query(
      `SELECT c.*,
         (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id)::int AS students,
         (SELECT COUNT(*) FROM assignments a WHERE a.course_id = c.id)::int AS assignments,
         (SELECT COUNT(*) FROM groups g WHERE g.course_id = c.id)::int AS groups,
         COUNT(v.assignment_id)::int AS expected,
         COUNT(*) FILTER (WHERE v.status = 'acknowledged')::int AS acknowledged,
         COUNT(*) FILTER (WHERE v.status = 'submitted')::int AS submitted
       FROM courses c
       LEFT JOIN student_assignment_status v ON v.course_id = c.id
       WHERE c.professor_id = $1
       GROUP BY c.id ORDER BY c.code`,
      [req.user.id]
    );
    res.json({
      courses: rows.map((r) => ({
        ...format.course(r),
        joinCode: r.join_code,
        students: r.students,
        assignments: r.assignments,
        groups: r.groups,
        expected: r.expected,
        acknowledged: r.acknowledged,
        submitted: r.submitted,
        pending: r.expected - r.acknowledged - r.submitted,
        progress: percent(r.acknowledged, r.expected),
      })),
    });
  })
);

// ---------- create / edit (professor) ----------
router.post(
  '/',
  requireRole('professor'),
  validate(courseSchema),
  asyncHandler(async (req, res) => {
    const { code, title, description } = req.body;
    const dup = await query('SELECT 1 FROM courses WHERE professor_id = $1 AND code = $2', [req.user.id, code]);
    if (dup.rowCount) throw new HttpError(409, 'You already have a course with that code', { code: 'Already used' });
    const { rows } = await query(
      'INSERT INTO courses (code, title, description, professor_id) VALUES ($1,$2,$3,$4) RETURNING *',
      [code, title, description, req.user.id]
    );
    res.status(201).json({ course: { ...format.course(rows[0]), joinCode: rows[0].join_code } });
  })
);

router.put(
  '/:id',
  requireRole('professor'),
  validate(courseSchema),
  asyncHandler(async (req, res) => {
    const course = await access.getOwnedCourse(toId(req.params.id), req.user.id);
    const { code, title, description } = req.body;
    const { rows } = await query(
      'UPDATE courses SET code = $1, title = $2, description = $3 WHERE id = $4 RETURNING *',
      [code, title, description, course.id]
    );
    res.json({ course: format.course(rows[0]) });
  })
);

// ---------- enrolment ----------
router.post(
  '/enroll',
  requireRole('student'),
  validate(z.object({ code: z.string().trim().min(4, 'Enter the course code').max(8) })),
  asyncHandler(async (req, res) => {
    const { rows } = await query('SELECT id FROM courses WHERE join_code = $1', [req.body.code.toUpperCase()]);
    if (!rows[0]) throw new HttpError(404, 'No course matches that enrolment code');
    const ins = await query(
      'INSERT INTO enrollments (course_id, student_id) VALUES ($1,$2) ON CONFLICT DO NOTHING',
      [rows[0].id, req.user.id]
    );
    if (!ins.rowCount) throw new HttpError(409, 'You are already enrolled in this course');
    res.status(201).json({ courseId: rows[0].id });
  })
);

router.post(
  '/:id/students',
  requireRole('professor'),
  validate(z.object({ email: z.string().trim().toLowerCase().email('Enter a valid email') })),
  asyncHandler(async (req, res) => {
    const course = await access.getOwnedCourse(toId(req.params.id), req.user.id);
    const { rows } = await query(
      'SELECT u.id, u.name FROM users u JOIN students s ON s.user_id = u.id WHERE u.email = $1',
      [req.body.email]
    );
    if (!rows[0]) throw new HttpError(404, 'No student is registered with that email');
    const ins = await query(
      'INSERT INTO enrollments (course_id, student_id) VALUES ($1,$2) ON CONFLICT DO NOTHING',
      [course.id, rows[0].id]
    );
    if (!ins.rowCount) throw new HttpError(409, `${rows[0].name} is already enrolled`);
    res.status(201).json({ student: rows[0] });
  })
);

// ---------- course page ----------
router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = toId(req.params.id);

    if (req.user.role === 'student') {
      const course = await access.getEnrolledCourse(id, req.user.id);
      const { rows } = await query(
        `SELECT a.*, v.* FROM student_assignment_status v
         JOIN assignments a ON a.id = v.assignment_id
         WHERE v.course_id = $1 AND v.student_id = $2 ORDER BY a.deadline`,
        [id, req.user.id]
      );
      const assignments = rows.map((r) => ({
        ...format.assignment({ ...r, id: r.assignment_id }),
        my: format.status(r),
      }));
      const acknowledged = assignments.filter((a) => a.my.status === 'acknowledged').length;
      return res.json({
        course: format.course(course),
        assignments,
        progress: { total: assignments.length, acknowledged, percent: percent(acknowledged, assignments.length) },
      });
    }

    const course = await access.getOwnedCourse(id, req.user.id);
    const [assignments, students, groups] = await Promise.all([
      query(
        `SELECT a.*,
           COUNT(v.student_id)::int AS expected,
           COUNT(*) FILTER (WHERE v.status = 'acknowledged')::int AS acknowledged,
           COUNT(*) FILTER (WHERE v.status = 'submitted')::int AS submitted
         FROM assignments a LEFT JOIN student_assignment_status v ON v.assignment_id = a.id
         WHERE a.course_id = $1 GROUP BY a.id ORDER BY a.deadline`,
        [id]
      ),
      query(
        `SELECT u.id, u.name, u.email, s.roll_number, g.name AS group_name,
           COUNT(v.assignment_id)::int AS total,
           COUNT(*) FILTER (WHERE v.status = 'acknowledged')::int AS acknowledged
         FROM enrollments e
         JOIN students s ON s.user_id = e.student_id
         JOIN users u ON u.id = e.student_id
         LEFT JOIN group_members gm ON gm.course_id = e.course_id AND gm.student_id = e.student_id
         LEFT JOIN groups g ON g.id = gm.group_id
         LEFT JOIN student_assignment_status v ON v.course_id = e.course_id AND v.student_id = e.student_id
         WHERE e.course_id = $1
         GROUP BY u.id, s.roll_number, g.name ORDER BY u.name`,
        [id]
      ),
      query(
        `SELECT g.id, g.name, g.leader_id, u.id AS member_id, u.name AS member_name
         FROM groups g
         JOIN group_members gm ON gm.group_id = g.id
         JOIN users u ON u.id = gm.student_id
         WHERE g.course_id = $1 ORDER BY g.name, gm.joined_at`,
        [id]
      ),
    ]);

    const byGroup = new Map();
    for (const r of groups.rows) {
      if (!byGroup.has(r.id)) byGroup.set(r.id, { id: r.id, name: r.name, members: [] });
      byGroup.get(r.id).members.push({ id: r.member_id, name: r.member_name, isLeader: r.member_id === r.leader_id });
    }

    res.json({
      course: { ...format.course(course), joinCode: course.join_code },
      assignments: assignments.rows.map((r) => ({
        ...format.assignment(r),
        expected: r.expected,
        acknowledged: r.acknowledged,
        submitted: r.submitted,
        pending: r.expected - r.acknowledged - r.submitted,
        progress: percent(r.acknowledged, r.expected),
      })),
      students: students.rows.map((r) => ({
        id: r.id,
        name: r.name,
        email: r.email,
        rollNumber: r.roll_number,
        groupName: r.group_name,
        total: r.total,
        acknowledged: r.acknowledged,
        progress: percent(r.acknowledged, r.total),
      })),
      groups: [...byGroup.values()],
    });
  })
);

module.exports = router;
