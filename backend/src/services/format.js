// Database rows (snake_case) -> API objects (camelCase).
const course = (c) => ({
  id: c.id,
  code: c.code,
  title: c.title,
  description: c.description,
  professorName: c.professor_name,
});

const assignment = (a) => ({
  id: a.id,
  courseId: a.course_id,
  title: a.title,
  description: a.description,
  deadline: a.deadline,
  onedriveLink: a.onedrive_link,
  submissionType: a.submission_type,
  assignToAll: a.assign_to_all,
});

const status = (s) => ({
  status: s.status,
  note: s.note || '',
  submittedAt: s.submitted_at,
  submittedBy: s.submitted_by_name,
  acknowledgedAt: s.acknowledged_at,
  acknowledgedBy: s.acknowledged_by_name,
  isLate: s.is_late,
  awaitingInclusion: s.awaiting_inclusion,
  groupId: s.group_id,
  groupName: s.group_name,
  isLeader: s.is_leader,
});

module.exports = { course, assignment, status };
