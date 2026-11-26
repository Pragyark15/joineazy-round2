// Student group management, mounted at /api. Groups are scoped to a course.
const router = require('express').Router();
const { z } = require('zod');
const { query, transaction } = require('../db');
const validate = require('../middleware/validate');
const { authenticate, requireRole } = require('../middleware/auth');
const asyncHandler = require('../utils/asyncHandler');
const HttpError = require('../utils/httpError');
const { toId } = require('../utils/ids');
const access = require('../services/access');
const groups = require('../services/groups');

const student = [authenticate, requireRole('student')];
const identifier = z.string().trim().min(1, 'Enter an email or roll number');
const newCode = 'upper(substr(md5(random()::text), 1, 6))';

// My group in this course, plus the groups I could join.
router.get(
  '/courses/:courseId/group',
  student,
  asyncHandler(async (req, res) => {
    const course = await access.getEnrolledCourse(toId(req.params.courseId), req.user.id);
    res.json(await groups.overview(course.id, req.user.id));
  })
);

router.post(
  '/courses/:courseId/groups',
  student,
  validate(
    z.object({
      name: z.string().trim().min(2, 'Group name must be at least 2 characters').max(100),
      members: z.array(identifier).max(10).default([]),
    })
  ),
  asyncHandler(async (req, res) => {
    const course = await access.getEnrolledCourse(toId(req.params.courseId), req.user.id);
    await groups.assertNotInGroup(course.id, req.user.id, 'You are already in a group for this course');
    const dup = await query('SELECT 1 FROM groups WHERE course_id = $1 AND lower(name) = lower($2)', [course.id, req.body.name]);
    if (dup.rowCount) throw new HttpError(409, 'A group with that name already exists in this course');

    const ids = new Set([req.user.id]);
    for (const ident of req.body.members) {
      const s = await groups.findEnrolledStudent(course.id, ident);
      if (s.id !== req.user.id) await groups.assertNotInGroup(course.id, s.id, `${s.name} is already in another group`);
      ids.add(s.id);
    }

    await transaction(async (db) => {
      const { rows } = await db.query(
        'INSERT INTO groups (course_id, name, leader_id) VALUES ($1,$2,$3) RETURNING id',
        [course.id, req.body.name, req.user.id]
      );
      for (const id of ids) await groups.addMember(db, rows[0].id, course.id, id);
    });
    res.status(201).json(await groups.overview(course.id, req.user.id));
  })
);

// Join instantly with the code a group leader shared.
router.post(
  '/groups/join',
  student,
  validate(z.object({ code: z.string().trim().min(4, 'Enter the join code').max(8) })),
  asyncHandler(async (req, res) => {
    const { rows } = await query(
      `SELECT g.* FROM groups g JOIN enrollments e ON e.course_id = g.course_id AND e.student_id = $2
       WHERE g.join_code = $1`,
      [req.body.code.toUpperCase(), req.user.id]
    );
    const group = rows[0];
    if (!group) throw new HttpError(404, 'Invalid join code');
    await groups.assertNotInGroup(group.course_id, req.user.id, 'You are already in a group for this course');
    await transaction((db) => groups.addMember(db, group.id, group.course_id, req.user.id));
    res.status(201).json(await groups.overview(group.course_id, req.user.id));
  })
);

router.post(
  '/groups/:id/members',
  student,
  validate(z.object({ identifier })),
  asyncHandler(async (req, res) => {
    const group = await groups.getLedGroup(toId(req.params.id), req.user.id);
    const s = await groups.findEnrolledStudent(group.course_id, req.body.identifier);
    await groups.assertNotInGroup(group.course_id, s.id, `${s.name} is already in a group`);
    await transaction((db) => groups.addMember(db, group.id, group.course_id, s.id));
    res.status(201).json(await groups.overview(group.course_id, req.user.id));
  })
);

// The leader removes a member, or a member leaves.
router.delete(
  '/groups/:id/members/:studentId',
  student,
  asyncHandler(async (req, res) => {
    const group = await groups.getGroup(toId(req.params.id));
    const target = toId(req.params.studentId);
    if (target === group.leader_id) {
      throw new HttpError(400, 'The leader cannot leave. Transfer leadership or delete the group.');
    }
    if (req.user.id !== group.leader_id && req.user.id !== target) throw new HttpError(403, 'Not allowed');
    const del = await query('DELETE FROM group_members WHERE group_id = $1 AND student_id = $2', [group.id, target]);
    if (!del.rowCount) throw new HttpError(404, 'That student is not in this group');
    res.status(204).end();
  })
);

router.put(
  '/groups/:id/leader',
  student,
  validate(z.object({ studentId: z.number().int().positive() })),
  asyncHandler(async (req, res) => {
    const group = await groups.getLedGroup(toId(req.params.id), req.user.id);
    const member = await query('SELECT 1 FROM group_members WHERE group_id = $1 AND student_id = $2', [group.id, req.body.studentId]);
    if (!member.rowCount) throw new HttpError(404, 'Choose a member of this group');
    await query('UPDATE groups SET leader_id = $1 WHERE id = $2', [req.body.studentId, group.id]);
    res.status(204).end();
  })
);

router.post(
  '/groups/:id/join-code',
  student,
  asyncHandler(async (req, res) => {
    const group = await groups.getLedGroup(toId(req.params.id), req.user.id);
    const { rows } = await query(`UPDATE groups SET join_code = ${newCode} WHERE id = $1 RETURNING join_code`, [group.id]);
    res.json({ joinCode: rows[0].join_code });
  })
);

router.delete(
  '/groups/:id',
  student,
  asyncHandler(async (req, res) => {
    const group = await groups.getLedGroup(toId(req.params.id), req.user.id);
    const acked = await query(
      'SELECT 1 FROM submissions WHERE group_id = $1 AND acknowledged_at IS NOT NULL LIMIT 1',
      [group.id]
    );
    if (acked.rowCount) {
      throw new HttpError(409, 'This group has acknowledged submissions, so it cannot be deleted');
    }
    await query('DELETE FROM groups WHERE id = $1', [group.id]);
    res.status(204).end();
  })
);

// ---------- join requests ----------
router.post(
  '/groups/:id/requests',
  student,
  asyncHandler(async (req, res) => {
    const group = await groups.getGroup(toId(req.params.id));
    await access.getEnrolledCourse(group.course_id, req.user.id);
    await groups.assertNotInGroup(group.course_id, req.user.id, 'You are already in a group for this course');
    await query('INSERT INTO group_requests (group_id, student_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [group.id, req.user.id]);
    res.status(201).json({ requested: true });
  })
);

router.delete(
  '/groups/:id/requests',
  student,
  asyncHandler(async (req, res) => {
    await query('DELETE FROM group_requests WHERE group_id = $1 AND student_id = $2', [toId(req.params.id), req.user.id]);
    res.status(204).end();
  })
);

router.post(
  '/groups/:id/requests/:studentId/approve',
  student,
  asyncHandler(async (req, res) => {
    const group = await groups.getLedGroup(toId(req.params.id), req.user.id);
    const target = toId(req.params.studentId);
    const pending = await query('SELECT 1 FROM group_requests WHERE group_id = $1 AND student_id = $2', [group.id, target]);
    if (!pending.rowCount) throw new HttpError(404, 'No such request');
    await groups.assertNotInGroup(group.course_id, target, 'That student has already joined another group');
    await transaction((db) => groups.addMember(db, group.id, group.course_id, target));
    res.status(204).end();
  })
);

router.delete(
  '/groups/:id/requests/:studentId',
  student,
  asyncHandler(async (req, res) => {
    const group = await groups.getLedGroup(toId(req.params.id), req.user.id);
    await query('DELETE FROM group_requests WHERE group_id = $1 AND student_id = $2', [group.id, toId(req.params.studentId)]);
    res.status(204).end();
  })
);

module.exports = router;
