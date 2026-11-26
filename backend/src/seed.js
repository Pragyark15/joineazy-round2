// Demo data: 2 professors, 6 students, 3 courses, groups and assignments in every status.
const bcrypt = require('bcryptjs');
const { pool, migrate, waitForDb, transaction } = require('./db');

const PASSWORD = 'password123';
const DAY = 86400000;

async function seed(db) {
  await db.query(
    `TRUNCATE acknowledgments, submissions, assignment_groups, assignments, group_requests, group_members,
       groups, enrollments, courses, professors, students, users RESTART IDENTITY CASCADE`
  );
  const hash = await bcrypt.hash(PASSWORD, 10);
  const one = async (sql, params) => (await db.query(sql, params)).rows[0];

  const user = async (name, email, role) =>
    (await one('INSERT INTO users (name,email,password_hash,role) VALUES ($1,$2,$3,$4) RETURNING id', [name, email, hash, role])).id;
  const professor = async (name, email, department) => {
    const id = await user(name, email, 'professor');
    await db.query('INSERT INTO professors (user_id, department) VALUES ($1,$2)', [id, department]);
    return id;
  };

  const meera = await professor('Prof. Meera Rao', 'professor@joineazy.com', 'Computer Science');
  const arjun = await professor('Prof. Arjun Menon', 'arjun@joineazy.com', 'Design');

  const s = {};
  const people = [
    ['aarav', 'Aarav Shah'], ['diya', 'Diya Nair'], ['rohan', 'Rohan Gupta'],
    ['sana', 'Sana Khan'], ['karthik', 'Karthik Iyer'], ['isha', 'Isha Verma'],
  ];
  for (const [i, [key, name]] of people.entries()) {
    s[key] = await user(name, `${key}@student.com`, 'student');
    await db.query('INSERT INTO students (user_id, roll_number) VALUES ($1,$2)', [s[key], `CS26-${String(i + 1).padStart(3, '0')}`]);
  }

  const course = async (code, title, description, prof, students) => {
    const { id } = await one(
      'INSERT INTO courses (code,title,description,professor_id) VALUES ($1,$2,$3,$4) RETURNING id',
      [code, title, description, prof]
    );
    for (const key of students) await db.query('INSERT INTO enrollments (course_id, student_id) VALUES ($1,$2)', [id, s[key]]);
    return id;
  };
  const everyone = Object.keys(s);
  const dbms = await course('CS301', 'Database Systems', 'Relational modelling, SQL, indexing and transactions.', meera, everyone);
  const web = await course('CS305', 'Web Engineering', 'Building secure, accessible full-stack web applications.', meera, everyone);
  const ux = await course('DS210', 'Interaction Design', 'Research, prototyping and usability evaluation.', arjun, ['aarav', 'diya', 'sana', 'isha']);

  const group = async (courseId, name, leader, members) => {
    const { id } = await one('INSERT INTO groups (course_id,name,leader_id) VALUES ($1,$2,$3) RETURNING id', [courseId, name, s[leader]]);
    for (const key of [leader, ...members]) {
      await db.query('INSERT INTO group_members (group_id,course_id,student_id) VALUES ($1,$2,$3)', [id, courseId, s[key]]);
    }
    return id;
  };
  const alpha = await group(dbms, 'Team Alpha', 'aarav', ['diya', 'rohan']);
  const beta = await group(dbms, 'Team Beta', 'sana', ['karthik']);
  const pixel = await group(web, 'Pixel Pushers', 'diya', ['aarav', 'sana']);
  await group(web, 'Stack Smiths', 'rohan', ['karthik']);

  const assignment = async (courseId, title, description, offsetDays, type) =>
    (
      await one(
        `INSERT INTO assignments (course_id,title,description,deadline,onedrive_link,submission_type)
         VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
        [courseId, title, description, new Date(Date.now() + offsetDays * DAY), 'https://onedrive.live.com/', type]
      )
    ).id;

  const er = await assignment(dbms, 'ER Diagram & Normalisation', 'Model the library system and normalise it to 3NF.\nUpload a single PDF.', -2, 'group');
  const sql = await assignment(dbms, 'SQL Query Workbook', 'Solve all 20 queries and explain the plan for the last five.', 4, 'individual');
  await assignment(dbms, 'Indexing Case Study', 'Benchmark three indexing strategies and report your findings.', 12, 'group');
  const api = await assignment(web, 'REST API Project', 'Build a CRUD API with JWT authentication and validation.', 1, 'group');
  const a11y = await assignment(web, 'Accessibility Audit', 'Audit any public website against WCAG 2.2 AA.', 8, 'individual');
  await assignment(ux, 'User Interview Notes', 'Interview three users and synthesise your insights.', 6, 'individual');

  // Submissions: ack = acknowledged and credited to the whole unit
  const submit = async (assignmentId, { student, groupId }, by, ack, ageDays = 1) => {
    const when = new Date(Date.now() - ageDays * DAY);
    const { id } = await one(
      `INSERT INTO submissions (assignment_id,student_id,group_id,submitted_by,submitted_at,acknowledged_by,acknowledged_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
      [assignmentId, student ? s[student] : null, groupId || null, s[by], when, ack ? s[by] : null, ack ? when : null]
    );
    if (!ack) return;
    if (groupId) {
      await db.query(
        `INSERT INTO acknowledgments (assignment_id,student_id,submission_id,acknowledged_at)
         SELECT $1, student_id, $2, $3 FROM group_members WHERE group_id = $4`,
        [assignmentId, id, when, groupId]
      );
    } else {
      await db.query('INSERT INTO acknowledgments (assignment_id,student_id,submission_id,acknowledged_at) VALUES ($1,$2,$3,$4)', [assignmentId, s[student], id, when]);
    }
  };

  await submit(er, { groupId: alpha }, 'aarav', true, 3);
  await submit(er, { groupId: beta }, 'sana', true, 1); // after the deadline -> late
  await submit(sql, { student: 'diya' }, 'diya', true);
  await submit(sql, { student: 'rohan' }, 'rohan', false);
  await submit(api, { groupId: pixel }, 'aarav', false); // waiting for leader Diya
  await submit(a11y, { student: 'aarav' }, 'aarav', true);
  await submit(a11y, { student: 'sana' }, 'sana', true);
}

(async () => {
  await waitForDb();
  await migrate();
  // --if-empty: only seed a fresh database (used on deploy so restarts never wipe real data)
  if (process.argv.includes('--if-empty')) {
    const { rows } = await pool.query('SELECT COUNT(*)::int AS n FROM users');
    if (rows[0].n > 0) {
      console.log('Database already has users; skipping seed.');
      await pool.end();
      return;
    }
  }
  await transaction(seed);
  console.log(`Seeded. professor@joineazy.com | aarav@student.com | password: ${PASSWORD}`);
  await pool.end();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
