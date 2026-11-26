const { query } = require('../db');
const HttpError = require('../utils/httpError');

async function getGroup(groupId) {
  const { rows } = await query('SELECT * FROM groups WHERE id = $1', [groupId]);
  if (!rows[0]) throw new HttpError(404, 'Group not found');
  return rows[0];
}

async function getLedGroup(groupId, studentId) {
  const group = await getGroup(groupId);
  if (group.leader_id !== studentId) throw new HttpError(403, 'Only the group leader can do this');
  return group;
}

// Looks a classmate up by email or roll number; they must be enrolled in the course.
async function findEnrolledStudent(courseId, identifier) {
  const value = identifier.trim();
  const { rows } = await query(
    `SELECT u.id, u.name FROM users u
     JOIN students s ON s.user_id = u.id
     JOIN enrollments e ON e.student_id = u.id AND e.course_id = $1
     WHERE u.email = lower($2) OR lower(s.roll_number) = lower($2)`,
    [courseId, value]
  );
  if (!rows[0]) throw new HttpError(404, `No student enrolled in this course matches "${value}"`);
  return rows[0];
}

async function assertNotInGroup(courseId, studentId, message) {
  const r = await query('SELECT 1 FROM group_members WHERE course_id = $1 AND student_id = $2', [courseId, studentId]);
  if (r.rowCount) throw new HttpError(409, message);
}

// Adds a member and clears their other pending requests in the same course.
async function addMember(db, groupId, courseId, studentId) {
  await db.query('INSERT INTO group_members (group_id, course_id, student_id) VALUES ($1,$2,$3)', [groupId, courseId, studentId]);
  await db.query(
    'DELETE FROM group_requests WHERE student_id = $1 AND group_id IN (SELECT id FROM groups WHERE course_id = $2)',
    [studentId, courseId]
  );
}

// Everything the student's "Group" tab needs.
async function overview(courseId, studentId) {
  const mine = await query(
    `SELECT g.* FROM groups g JOIN group_members gm ON gm.group_id = g.id
     WHERE g.course_id = $1 AND gm.student_id = $2`,
    [courseId, studentId]
  );
  const g = mine.rows[0];

  if (!g) {
    const { rows } = await query(
      `SELECT g.id, g.name, u.name AS leader_name,
         (SELECT COUNT(*) FROM group_members m WHERE m.group_id = g.id)::int AS member_count,
         EXISTS (SELECT 1 FROM group_requests r WHERE r.group_id = g.id AND r.student_id = $2) AS requested
       FROM groups g JOIN users u ON u.id = g.leader_id
       WHERE g.course_id = $1 ORDER BY g.name`,
      [courseId, studentId]
    );
    return {
      group: null,
      available: rows.map((r) => ({
        id: r.id,
        name: r.name,
        leaderName: r.leader_name,
        memberCount: r.member_count,
        requested: r.requested,
      })),
    };
  }

  const isLeader = g.leader_id === studentId;
  const [members, requests] = await Promise.all([
    query(
      `SELECT u.id, u.name, u.email, s.roll_number FROM group_members gm
       JOIN users u ON u.id = gm.student_id JOIN students s ON s.user_id = u.id
       WHERE gm.group_id = $1 ORDER BY (u.id = $2) DESC, gm.joined_at`,
      [g.id, g.leader_id]
    ),
    isLeader
      ? query(
          `SELECT u.id, u.name, u.email FROM group_requests r JOIN users u ON u.id = r.student_id
           WHERE r.group_id = $1 ORDER BY r.created_at`,
          [g.id]
        )
      : { rows: [] },
  ]);

  return {
    group: {
      id: g.id,
      name: g.name,
      leaderId: g.leader_id,
      isLeader,
      joinCode: isLeader ? g.join_code : null,
      members: members.rows.map((m) => ({
        id: m.id,
        name: m.name,
        email: m.email,
        rollNumber: m.roll_number,
        isLeader: m.id === g.leader_id,
      })),
    },
    requests: requests.rows,
    available: [],
  };
}

module.exports = { getGroup, getLedGroup, findEnrolledStudent, assertNotInGroup, addMember, overview };
