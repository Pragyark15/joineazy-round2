-- Idempotent schema, applied on every API start.

-- One identity table for authentication; role-specific data lives in students / professors.
CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  name          VARCHAR(100) NOT NULL,
  email         VARCHAR(255) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role          VARCHAR(10) NOT NULL CHECK (role IN ('student', 'professor')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS students (
  user_id     INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  roll_number VARCHAR(30) UNIQUE
);

CREATE TABLE IF NOT EXISTS professors (
  user_id    INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  department VARCHAR(100)
);

CREATE TABLE IF NOT EXISTS courses (
  id           SERIAL PRIMARY KEY,
  code         VARCHAR(20)  NOT NULL,
  title        VARCHAR(150) NOT NULL,
  description  TEXT NOT NULL DEFAULT '',
  professor_id INTEGER NOT NULL REFERENCES professors(user_id) ON DELETE CASCADE,
  join_code    VARCHAR(8) NOT NULL UNIQUE DEFAULT upper(substr(md5(random()::text), 1, 6)),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (professor_id, code)
);

CREATE TABLE IF NOT EXISTS enrollments (
  course_id   INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  student_id  INTEGER NOT NULL REFERENCES students(user_id) ON DELETE CASCADE,
  enrolled_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (course_id, student_id)
);

-- Groups are scoped to a course and have exactly one leader.
CREATE TABLE IF NOT EXISTS groups (
  id         SERIAL PRIMARY KEY,
  course_id  INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  name       VARCHAR(100) NOT NULL,
  leader_id  INTEGER NOT NULL REFERENCES students(user_id) ON DELETE CASCADE,
  join_code  VARCHAR(8) NOT NULL UNIQUE DEFAULT upper(substr(md5(random()::text), 1, 6)),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (course_id, name),
  UNIQUE (id, course_id)
);

-- The composite foreign keys guarantee that members are enrolled in the group's course,
-- and UNIQUE(course_id, student_id) allows one group per student per course.
CREATE TABLE IF NOT EXISTS group_members (
  group_id   INTEGER NOT NULL,
  course_id  INTEGER NOT NULL,
  student_id INTEGER NOT NULL,
  joined_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (group_id, student_id),
  UNIQUE (course_id, student_id),
  FOREIGN KEY (group_id, course_id) REFERENCES groups(id, course_id) ON DELETE CASCADE,
  FOREIGN KEY (course_id, student_id) REFERENCES enrollments(course_id, student_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS group_requests (
  group_id   INTEGER NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  student_id INTEGER NOT NULL REFERENCES students(user_id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (group_id, student_id)
);

CREATE TABLE IF NOT EXISTS assignments (
  id              SERIAL PRIMARY KEY,
  course_id       INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  title           VARCHAR(200) NOT NULL,
  description     TEXT NOT NULL DEFAULT '',
  deadline        TIMESTAMPTZ NOT NULL,
  onedrive_link   TEXT NOT NULL,
  submission_type VARCHAR(10) NOT NULL CHECK (submission_type IN ('individual', 'group')),
  assign_to_all   BOOLEAN NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Only used for group assignments targeted at specific groups.
CREATE TABLE IF NOT EXISTS assignment_groups (
  assignment_id INTEGER NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
  group_id      INTEGER NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  PRIMARY KEY (assignment_id, group_id)
);

-- A submission belongs to ONE unit of work: a student (individual) or a group.
CREATE TABLE IF NOT EXISTS submissions (
  id              SERIAL PRIMARY KEY,
  assignment_id   INTEGER NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
  student_id      INTEGER REFERENCES students(user_id) ON DELETE CASCADE,
  group_id        INTEGER REFERENCES groups(id) ON DELETE CASCADE,
  note            VARCHAR(500) NOT NULL DEFAULT '',
  submitted_by    INTEGER REFERENCES users(id) ON DELETE SET NULL,
  submitted_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  acknowledged_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  acknowledged_at TIMESTAMPTZ,
  CHECK (num_nonnulls(student_id, group_id) = 1)
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_submission_student ON submissions(assignment_id, student_id) WHERE student_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_submission_group   ON submissions(assignment_id, group_id)   WHERE group_id IS NOT NULL;

-- Who has been credited. A group acknowledgment writes one row per member at that moment,
-- so the credit stays with the student even if group membership changes later.
CREATE TABLE IF NOT EXISTS acknowledgments (
  assignment_id   INTEGER NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
  student_id      INTEGER NOT NULL REFERENCES students(user_id) ON DELETE CASCADE,
  submission_id   INTEGER NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
  acknowledged_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (assignment_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_courses_professor ON courses(professor_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_student ON enrollments(student_id);
CREATE INDEX IF NOT EXISTS idx_assignments_course ON assignments(course_id);
CREATE INDEX IF NOT EXISTS idx_ack_student ON acknowledgments(student_id);

-- Single source of truth for "where does each student stand on each assignment".
-- Used by both the student and professor APIs, so the two views can never disagree.
CREATE OR REPLACE VIEW student_assignment_status AS
SELECT
  a.id            AS assignment_id,
  a.course_id,
  e.student_id,
  g.id            AS group_id,
  g.name          AS group_name,
  COALESCE(g.leader_id = e.student_id, FALSE) AS is_leader,
  CASE
    WHEN ack.student_id IS NOT NULL THEN 'acknowledged'
    WHEN unit.id IS NOT NULL AND unit.acknowledged_at IS NULL THEN 'submitted'
    ELSE 'pending'
  END             AS status,
  sub.id          AS submission_id,
  sub.note,
  sub.submitted_at,
  submitter.name  AS submitted_by_name,
  ack.acknowledged_at,
  CASE WHEN ack.student_id IS NOT NULL THEN acker.name END AS acknowledged_by_name,
  COALESCE(ack.acknowledged_at > a.deadline, FALSE) AS is_late,
  -- group already acknowledged, but this member joined afterwards
  (ack.student_id IS NULL AND unit.acknowledged_at IS NOT NULL) AS awaiting_inclusion
FROM assignments a
JOIN enrollments e ON e.course_id = a.course_id
LEFT JOIN group_members gm
  ON a.submission_type = 'group' AND gm.course_id = a.course_id AND gm.student_id = e.student_id
LEFT JOIN groups g ON g.id = gm.group_id
LEFT JOIN acknowledgments ack ON ack.assignment_id = a.id AND ack.student_id = e.student_id
LEFT JOIN submissions unit
  ON unit.assignment_id = a.id
 AND ((a.submission_type = 'individual' AND unit.student_id = e.student_id)
   OR (a.submission_type = 'group' AND unit.group_id = g.id))
LEFT JOIN submissions sub ON sub.id = COALESCE(ack.submission_id, unit.id)
LEFT JOIN users submitter ON submitter.id = sub.submitted_by
LEFT JOIN users acker ON acker.id = sub.acknowledged_by
WHERE a.assign_to_all
   OR ack.student_id IS NOT NULL
   OR EXISTS (SELECT 1 FROM assignment_groups ag WHERE ag.assignment_id = a.id AND ag.group_id = g.id);
