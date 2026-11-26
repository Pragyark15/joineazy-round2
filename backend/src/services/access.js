// Ownership and membership checks shared by the routes.
const { query } = require('../db');
const HttpError = require('../utils/httpError');

// A professor only ever sees their own courses (others look like they don't exist).
async function getOwnedCourse(courseId, professorId) {
  const { rows } = await query('SELECT * FROM courses WHERE id = $1 AND professor_id = $2', [courseId, professorId]);
  if (!rows[0]) throw new HttpError(404, 'Course not found');
  return rows[0];
}

async function getEnrolledCourse(courseId, studentId) {
  const { rows } = await query(
    `SELECT c.*, u.name AS professor_name FROM courses c
     JOIN enrollments e ON e.course_id = c.id AND e.student_id = $2
     JOIN users u ON u.id = c.professor_id
     WHERE c.id = $1`,
    [courseId, studentId]
  );
  if (!rows[0]) throw new HttpError(404, 'Course not found');
  return rows[0];
}

async function getOwnedAssignment(assignmentId, professorId) {
  const { rows } = await query(
    `SELECT a.*, c.code AS course_code, c.title AS course_title FROM assignments a
     JOIN courses c ON c.id = a.course_id
     WHERE a.id = $1 AND c.professor_id = $2`,
    [assignmentId, professorId]
  );
  if (!rows[0]) throw new HttpError(404, 'Assignment not found');
  return rows[0];
}

module.exports = { getOwnedCourse, getEnrolledCourse, getOwnedAssignment };
