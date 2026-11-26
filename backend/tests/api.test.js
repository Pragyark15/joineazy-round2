// End-to-end API tests. Needs a reachable Postgres (DATABASE_URL). Uses unique data per run.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const app = require('../src/app');
const { migrate, waitForDb, pool, query } = require('../src/db');
const config = require('../src/config');

let server;
let base;
const run = Date.now();
const mail = (n) => `${n}.${run}@test.com`;
const PASSWORD = 'secret123';
const future = (days) => new Date(Date.now() + days * 864e5).toISOString();

async function api(path, { method = 'GET', token, body } = {}) {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  return { status: res.status, data: text ? JSON.parse(text) : null };
}
const post = (path, token, body = {}) => api(path, { method: 'POST', token, body });

async function register(name, extra = {}) {
  const r = await post('/api/auth/register', null, { name, email: mail(name.replace(/\s/g, '')), password: PASSWORD, ...extra });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  return r.data;
}

const ctx = {};

before(async () => {
  await waitForDb();
  await migrate();
  server = app.listen(0);
  base = `http://localhost:${server.address().port}`;
});

after(async () => {
  // remove this run's users; courses, groups, assignments and submissions cascade
  await query('DELETE FROM users WHERE email LIKE $1', [`%.${run}@test.com`]);
  server.close();
  await pool.end();
});

test('authentication: validation, professor code, role-based redirect', async () => {
  const weak = await post('/api/auth/register', null, { name: 'A', email: 'bad', password: 'short' });
  assert.equal(weak.status, 400);
  assert.ok(weak.data.fields.email && weak.data.fields.password && weak.data.fields.name);

  const noCode = await post('/api/auth/register', null, { name: 'Fake', email: mail('fake'), password: PASSWORD, role: 'professor', professorCode: 'nope' });
  assert.equal(noCode.status, 403);

  ctx.prof = await register('Prof One', { role: 'professor', professorCode: config.professorSignupCode });
  assert.equal(ctx.prof.redirectTo, '/professor');
  ctx.lead = await register('Lead');
  ctx.mate = await register('Mate');
  ctx.late = await register('Joiner');
  ctx.outsider = await register('Outsider');
  assert.equal(ctx.lead.redirectTo, '/student');

  assert.equal((await post('/api/auth/login', null, { email: mail('Lead'), password: 'wrong' })).status, 401);
  assert.equal((await api('/api/courses')).status, 401);
});

test('courses and enrolment', async () => {
  const p = ctx.prof.token;
  assert.equal((await post('/api/courses', ctx.lead.token, { code: 'X1', title: 'Nope' })).status, 403);
  const created = await post('/api/courses', p, { code: `T-${run % 100000}`, title: 'Testing 101' });
  assert.equal(created.status, 201);
  ctx.course = created.data.course;

  for (const s of [ctx.lead, ctx.mate]) {
    assert.equal((await post('/api/courses/enroll', s.token, { code: ctx.course.joinCode.toLowerCase() })).status, 201);
  }
  assert.equal((await post('/api/courses/enroll', ctx.lead.token, { code: ctx.course.joinCode })).status, 409);
  assert.equal((await post(`/api/courses/${ctx.course.id}/students`, p, { email: ctx.late.user.email })).status, 201);

  const mine = await api('/api/courses', { token: ctx.lead.token });
  assert.equal(mine.data.courses.length, 1);
  assert.equal((await api(`/api/courses/${ctx.course.id}`, { token: ctx.outsider.token })).status, 404);

  const otherProf = await register('Prof Two', { role: 'professor', professorCode: config.professorSignupCode });
  assert.equal((await api(`/api/courses/${ctx.course.id}`, { token: otherProf.token })).status, 404, 'courses are private');
  ctx.otherProf = otherProf;
});

test('groups: leader rules and joining', async () => {
  const created = await post(`/api/courses/${ctx.course.id}/groups`, ctx.lead.token, { name: 'Crew', members: [ctx.mate.user.email] });
  assert.equal(created.status, 201, JSON.stringify(created.data));
  ctx.group = created.data.group;
  assert.equal(ctx.group.isLeader, true);
  assert.equal(ctx.group.members.length, 2);

  assert.equal((await post(`/api/courses/${ctx.course.id}/groups`, ctx.mate.token, { name: 'Other' })).status, 409);
  assert.equal((await post(`/api/groups/${ctx.group.id}/members`, ctx.mate.token, { identifier: ctx.late.user.email })).status, 403);
  assert.equal((await post(`/api/groups/${ctx.group.id}/members`, ctx.lead.token, { identifier: ctx.outsider.user.email })).status, 404, 'must be enrolled');

  const memberView = await api(`/api/courses/${ctx.course.id}/group`, { token: ctx.mate.token });
  assert.equal(memberView.data.group.joinCode, null, 'only the leader sees the join code');
});

test('assignments: professor CRUD and validation', async () => {
  const p = ctx.prof.token;
  const bad = await post('/api/assignments', p, { courseId: ctx.course.id, title: 'x', deadline: 'nope', onedriveLink: 'javascript:alert(1)', submissionType: 'solo' });
  assert.equal(bad.status, 400);

  const make = async (title, submissionType) => {
    const r = await post('/api/assignments', p, { courseId: ctx.course.id, title, deadline: future(2), onedriveLink: 'https://onedrive.live.com/x', submissionType });
    assert.equal(r.status, 201, JSON.stringify(r.data));
    return r.data.assignment.id;
  };
  ctx.groupWork = await make('Group work', 'group');
  ctx.soloWork = await make('Solo work', 'individual');

  const foreign = await post('/api/assignments', ctx.otherProf.token, { courseId: ctx.course.id, title: 'Hack', deadline: future(1), onedriveLink: 'https://a.com', submissionType: 'group' });
  assert.equal(foreign.status, 404);
});

test('individual flow: pending -> submitted -> acknowledged', async () => {
  const t = ctx.lead.token;
  const path = `/api/assignments/${ctx.soloWork}`;
  assert.equal((await post(`${path}/acknowledge`, t, { confirmed: true })).status, 409, 'submit first');
  const sub = await post(`${path}/submit`, t, { note: 'v1' });
  assert.equal(sub.data.my.status, 'submitted');
  assert.equal((await post(`${path}/acknowledge`, t, {})).status, 400, 'explicit confirmation required');
  const ack = await post(`${path}/acknowledge`, t, { confirmed: true });
  assert.equal(ack.data.my.status, 'acknowledged');
  assert.equal((await post(`${path}/submit`, t)).status, 409);
  assert.equal((await api(path, { token: ctx.mate.token })).data.my.status, 'pending', 'individual work is per student');
});

test('group flow: only the leader acknowledges, reflected across members', async () => {
  const path = `/api/assignments/${ctx.groupWork}`;
  const noGroup = await post(`${path}/submit`, ctx.late.token);
  assert.equal(noGroup.status, 400);

  assert.equal((await post(`${path}/submit`, ctx.mate.token, { note: 'uploaded' })).status, 201, 'any member may submit');
  assert.equal((await api(path, { token: ctx.lead.token })).data.my.status, 'submitted');
  assert.equal((await post(`${path}/acknowledge`, ctx.mate.token, { confirmed: true })).status, 403);

  // two simultaneous clicks: exactly one wins
  const both = await Promise.all([1, 2].map(() => post(`${path}/acknowledge`, ctx.lead.token, { confirmed: true })));
  assert.deepEqual(both.map((r) => r.status).sort(), [201, 409]);

  const mate = await api(path, { token: ctx.mate.token });
  assert.equal(mate.data.my.status, 'acknowledged');
  assert.equal(mate.data.my.acknowledgedBy, 'Lead');

  const del = await api(`/api/groups/${ctx.group.id}`, { method: 'DELETE', token: ctx.lead.token });
  assert.equal(del.status, 409, 'history is protected');
});

test('membership changes: late joiner, leaving, leadership transfer', async () => {
  const path = `/api/assignments/${ctx.groupWork}`;
  assert.equal((await post(`/api/groups/${ctx.group.id}/requests`, ctx.late.token)).status, 201);
  assert.equal((await post(`/api/groups/${ctx.group.id}/requests/${ctx.late.user.id}/approve`, ctx.lead.token)).status, 204);

  const joined = await api(path, { token: ctx.late.token });
  assert.equal(joined.data.my.status, 'pending');
  assert.equal(joined.data.my.awaitingInclusion, true);

  const include = await post(`${path}/acknowledge`, ctx.lead.token, { confirmed: true });
  assert.equal(include.data.creditedMembers, 1);
  assert.equal((await api(path, { token: ctx.late.token })).data.my.status, 'acknowledged');

  assert.equal((await api(`/api/groups/${ctx.group.id}/members/${ctx.mate.user.id}`, { method: 'DELETE', token: ctx.mate.token })).status, 204);
  assert.equal((await api(path, { token: ctx.mate.token })).data.my.status, 'acknowledged', 'credit survives leaving');

  const transfer = await api(`/api/groups/${ctx.group.id}/leader`, { method: 'PUT', token: ctx.lead.token, body: { studentId: ctx.late.user.id } });
  assert.equal(transfer.status, 204);
  assert.equal((await post(`/api/groups/${ctx.group.id}/join-code`, ctx.lead.token)).status, 403);

  const code = (await post(`/api/groups/${ctx.group.id}/join-code`, ctx.late.token)).data.joinCode;
  assert.equal((await post('/api/groups/join', ctx.mate.token, { code })).status, 201);
});

test('professor monitoring: counts, filters, analytics, edit and delete', async () => {
  const p = ctx.prof.token;
  const all = await api(`/api/assignments/${ctx.soloWork}`, { token: p });
  assert.deepEqual(
    { all: all.data.counts.all, ack: all.data.counts.acknowledged, pending: all.data.counts.pending },
    { all: 3, ack: 1, pending: 2 }
  );
  const filtered = await api(`/api/assignments/${ctx.soloWork}?status=acknowledged`, { token: p });
  assert.equal(filtered.data.submissions.length, 1);
  const searched = await api(`/api/assignments/${ctx.soloWork}?q=mate`, { token: p });
  assert.equal(searched.data.submissions.length, 1);
  assert.equal((await api(`/api/assignments/${ctx.soloWork}?status=bogus`, { token: p })).status, 400);
  assert.equal((await api('/api/assignments/abc', { token: p })).status, 404);

  const courses = await api('/api/courses', { token: p });
  assert.equal(courses.data.courses[0].students, 3);
  assert.equal(courses.data.courses[0].expected, 6);
  assert.equal(courses.data.courses[0].acknowledged, 4);

  const edit = {
    title: 'Solo work v2', description: '', deadline: future(3), onedriveLink: 'https://onedrive.live.com/y', submissionType: 'individual',
  };
  assert.equal((await api(`/api/assignments/${ctx.soloWork}`, { method: 'PUT', token: p, body: edit })).status, 200);
  const retype = await api(`/api/assignments/${ctx.soloWork}`, { method: 'PUT', token: p, body: { ...edit, submissionType: 'group' } });
  assert.equal(retype.status, 409, 'type locked once submissions exist');
  assert.equal((await api(`/api/assignments/${ctx.soloWork}`, { method: 'DELETE', token: p })).status, 204);
});
