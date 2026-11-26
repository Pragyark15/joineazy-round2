// Same-origin "/api" by default; set VITE_API_URL when the frontend is hosted separately (Vercel / Netlify).
const BASE = `${(import.meta.env.VITE_API_URL || '').replace(/\/$/, '')}/api`;
const TOKEN_KEY = 'joineazy_token';

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

let onUnauthorized = () => {};
export const setUnauthorizedHandler = (fn) => (onUnauthorized = fn);

// Thin fetch wrapper: attaches the JWT, parses JSON and throws a readable Error on failure.
async function request(path, { method = 'GET', body } = {}) {
  const token = tokenStore.get();
  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error('Cannot reach the server. Check your connection and try again.');
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    // An expired token anywhere in the app signs the user out.
    if (res.status === 401 && token && !path.startsWith('/auth/login')) onUnauthorized();
    const err = new Error(data?.error || `The server returned an error (${res.status})`);
    err.status = res.status;
    err.fields = data?.fields;
    throw err;
  }
  return data;
}

const post = (path, body = {}) => request(path, { method: 'POST', body });
const put = (path, body) => request(path, { method: 'PUT', body });
const del = (path) => request(path, { method: 'DELETE' });

export const api = {
  register: (b) => post('/auth/register', b),
  login: (b) => post('/auth/login', b),
  me: () => request('/auth/me'),

  courses: () => request('/courses'),
  course: (id) => request(`/courses/${id}`),
  createCourse: (b) => post('/courses', b),
  updateCourse: (id, b) => put(`/courses/${id}`, b),
  enroll: (code) => post('/courses/enroll', { code }),
  addStudent: (courseId, email) => post(`/courses/${courseId}/students`, { email }),

  group: (courseId) => request(`/courses/${courseId}/group`),
  createGroup: (courseId, b) => post(`/courses/${courseId}/groups`, b),
  joinGroup: (code) => post('/groups/join', { code }),
  addMember: (gid, identifier) => post(`/groups/${gid}/members`, { identifier }),
  removeMember: (gid, sid) => del(`/groups/${gid}/members/${sid}`),
  makeLeader: (gid, studentId) => put(`/groups/${gid}/leader`, { studentId }),
  newJoinCode: (gid) => post(`/groups/${gid}/join-code`),
  deleteGroup: (gid) => del(`/groups/${gid}`),
  requestJoin: (gid) => post(`/groups/${gid}/requests`),
  cancelRequest: (gid) => del(`/groups/${gid}/requests`),
  approveRequest: (gid, sid) => post(`/groups/${gid}/requests/${sid}/approve`),
  rejectRequest: (gid, sid) => del(`/groups/${gid}/requests/${sid}`),

  assignment: (id, params) => request(`/assignments/${id}${params ? `?${new URLSearchParams(params)}` : ''}`),
  createAssignment: (b) => post('/assignments', b),
  updateAssignment: (id, b) => put(`/assignments/${id}`, b),
  deleteAssignment: (id) => del(`/assignments/${id}`),
  submit: (id, note) => post(`/assignments/${id}/submit`, { note }),
  acknowledge: (id) => post(`/assignments/${id}/acknowledge`, { confirmed: true }),
};
