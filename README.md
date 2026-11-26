# Joineazy – Courses, Group Assignments & Acknowledgments (Round 2)

A role-based web app where **students** work through their courses, submit individual or group assignments and acknowledge them, and **professors** manage courses and assignments and monitor progress live.

**Live demo:** https://joineazy-round2-gray.vercel.app (frontend on Vercel) · API: https://joineazy-round2-api.onrender.com (Render, free tier: the first request can take ~50s to wake it up)
Demo logins, password `password123`: professor `professor@joineazy.com` · group leader `aarav@student.com` · group member `diya@student.com` · student with no group `isha@student.com`

| Layer | Tech |
|---|---|
| Frontend | React 18, Vite, Tailwind CSS, React Router, Recharts |
| Backend | Node.js, Express, `pg`, JWT, bcrypt, zod, helmet, express-rate-limit |
| Database | PostgreSQL 16 |
| Deployment | Vercel / Netlify (frontend), any Docker host such as Render (API) |

**Demo logins** after seeding (password `password123`):

| Role | Email | Good for showing |
|---|---|---|
| Professor | `professor@joineazy.com` | Dashboard, CRUD, submission filters |
| Student, leader of Team Alpha (CS301) | `aarav@student.com` | Group management; member view in CS305 |
| Student, leader of Pixel Pushers (CS305) | `diya@student.com` | Acknowledging *REST API Project* for the group |
| Student with no group | `isha@student.com` | Joining a group |

Professor signup code for new accounts: `PROF-2026` (configurable).

---

## 1. Screenshots – the UI flow

### Authentication
| Login | Registration with inline validation |
|---|---|
| ![Login](docs/screenshots/01-login.png) | ![Registration](docs/screenshots/02-register-validation.png) |

### Student
| Dashboard: enrolled courses | Course: assignments |
|---|---|
| ![Student dashboard](docs/screenshots/03-student-dashboard.png) | ![Course page](docs/screenshots/04-student-course.png) |

| Group assignment (leader's view) | Two-step acknowledgment |
|---|---|
| ![Assignment page](docs/screenshots/05-member-waiting.png) | ![Confirm](docs/screenshots/06-two-step-confirm.png) |

| Acknowledged, credited to all members | Group management |
|---|---|
| ![Acknowledged](docs/screenshots/07-acknowledged.png) | ![Group](docs/screenshots/08-group-leader.png) |

### Professor
| Dashboard: courses and analytics | Course management |
|---|---|
| ![Professor dashboard](docs/screenshots/09-professor-dashboard.png) | ![Professor course](docs/screenshots/10-professor-course.png) |

| Submissions with status filters | Assignment form |
|---|---|
| ![Submissions](docs/screenshots/11-professor-submissions.png) | ![Form](docs/screenshots/12-assignment-form.png) |

### Mobile
<p>
  <img src="docs/screenshots/13-mobile-dashboard.png" width="260" alt="Mobile dashboard" />
  <img src="docs/screenshots/14-mobile-assignment.png" width="260" alt="Mobile assignment page" />
</p>

---

## 2. UI/UX design choices and why

| Choice | Reason |
|---|---|
| **Course-first navigation** (dashboard → course → assignment) | Matches how students think about their work; every level has one obvious next click and a back link. |
| **One status language everywhere**: Not submitted → Awaiting acknowledgment → Acknowledged | The same colour, icon and wording on student and professor screens, so nobody has to translate. |
| **Colour is never the only signal** | Every badge has an icon and text; progress bars have labels and ARIA values. |
| **Three-step stepper** on the assignment page | Shows where you are, what happened, who did it, and what is next. |
| **Plain-language prompts** | Each card says exactly what to do ("Waiting for your group leader to acknowledge"). |
| **Two-step confirmation** before acknowledging | The action is irreversible and, for groups, affects other people. The dialog states how many members it covers. |
| **Feedback for every action** | Button spinners, toasts, self-drawing checkmark, animated progress bars, skeleton loaders, empty states, retry on errors. |
| **Forms**: inline errors on blur and submit, server errors shown on the matching field, password strength and show/hide | Users fix problems where they occur. |
| **Responsive grid** (1 → 2 → 3 columns), bottom-sheet dialogs and stacked tables on phones | Checked at 375px with no horizontal scrolling. |
| **Accessibility** | Labelled inputs, focus rings, skip link, Escape closes dialogs, `prefers-reduced-motion` disables animation. |
| **Live updates** | A member waiting on a group assignment sees the leader's acknowledgment within about 10 seconds; pages also refresh when the tab regains focus. |

---

## 3. Setup

### Option A – Docker
```bash
docker compose up --build
docker compose exec backend node src/seed.js   # demo data
```
App: http://localhost:3000 · API health: http://localhost:5000/api/health

### Option B – Local development
Prerequisites: Node 20+, PostgreSQL 14+.

```bash
# database
psql -U postgres -c "CREATE DATABASE joineazy_r2"

# backend (terminal 1)
cd backend
cp .env.example .env      # adjust DATABASE_URL if needed
npm install
npm run seed              # demo data (the schema is also created on startup)
npm run dev               # http://localhost:5000

# frontend (terminal 2)
cd frontend
npm install
npm run dev               # http://localhost:5173, proxies /api to :5000
```

### Tests
```bash
cd backend && npm test    # API tests against the Postgres in DATABASE_URL
```
They cover validation and roles, course privacy, group leader rules, the individual and group submission flows, simultaneous acknowledgment, membership changes and the professor filters.

### Environment variables
| Variable | Where | Purpose |
|---|---|---|
| `DATABASE_URL` | backend | Postgres connection string |
| `DB_SCHEMA` | backend | Optional schema name, to share one database between apps |
| `JWT_SECRET` | backend | Token signing key (**required** in production) |
| `JWT_EXPIRES_IN` | backend | Token lifetime (default `7d`) |
| `PROFESSOR_SIGNUP_CODE` | backend | Code needed to register as a professor |
| `CORS_ORIGIN` | backend | Comma-separated frontend origins |
| `AUTH_RATE_LIMIT` | backend | Login/register attempts per IP per 15 min (default 100) |
| `VITE_API_URL` | frontend (build time) | Backend URL when hosted separately; empty for same-origin |

---

## 4. Deployment

**1. API (Render or any Docker host).** Create a Postgres database, then a web service from this repo's `Dockerfile` (or use `render.yaml`). Set `DATABASE_URL`, `JWT_SECRET`, `PROFESSOR_SIGNUP_CODE`, `CORS_ORIGIN` and optionally `DB_SCHEMA`. The container seeds demo data only if the database is empty.

**2. Frontend.** The live frontend proxies `/api` to the Render API (`rewrites` in `frontend/vercel.json`, redirects in `netlify.toml`), so the browser stays same-origin. To use your own API, change that URL, or remove the rewrite and set `VITE_API_URL`.
- *Vercel:* import the repo, set **Root Directory** to `frontend`, add `VITE_API_URL=https://<your-api-host>`, deploy. `frontend/vercel.json` handles client-side routes.
- *Netlify:* import the repo (`netlify.toml` is picked up automatically), add `VITE_API_URL`, deploy.

**3.** Set the API's `CORS_ORIGIN` to the frontend URL and redeploy it.

---

## 5. Database design

The brief describes "collections"; in PostgreSQL these are tables, and lists such as *enrolled courses* or *submission status per student* are modelled as relations instead of arrays, so they stay consistent and queryable.

```mermaid
erDiagram
    USERS ||--o| STUDENTS : "profile"
    USERS ||--o| PROFESSORS : "profile"
    PROFESSORS ||--o{ COURSES : teaches
    COURSES ||--o{ ENROLLMENTS : has
    STUDENTS ||--o{ ENROLLMENTS : "enrolled in"
    COURSES ||--o{ ASSIGNMENTS : contains
    COURSES ||--o{ GROUPS : contains
    STUDENTS ||--o{ GROUPS : leads
    GROUPS ||--|{ GROUP_MEMBERS : has
    ENROLLMENTS ||--o| GROUP_MEMBERS : "at most one group per course"
    GROUPS ||--o{ GROUP_REQUESTS : receives
    ASSIGNMENTS ||--o{ ASSIGNMENT_GROUPS : "may target"
    GROUPS ||--o{ ASSIGNMENT_GROUPS : "targeted by"
    ASSIGNMENTS ||--o{ SUBMISSIONS : receives
    SUBMISSIONS ||--o{ ACKNOWLEDGMENTS : credits
    STUDENTS ||--o{ ACKNOWLEDGMENTS : earns

    USERS { int id PK
            varchar email UK
            text password_hash
            varchar role "student or professor" }
    STUDENTS { int user_id PK
               varchar roll_number UK }
    PROFESSORS { int user_id PK
                 varchar department }
    COURSES { int id PK
              varchar code
              varchar title
              int professor_id FK
              varchar join_code UK }
    ENROLLMENTS { int course_id PK
                  int student_id PK }
    GROUPS { int id PK
             int course_id FK
             varchar name
             int leader_id FK
             varchar join_code UK }
    GROUP_MEMBERS { int group_id PK
                    int course_id FK
                    int student_id PK }
    GROUP_REQUESTS { int group_id PK
                     int student_id PK }
    ASSIGNMENTS { int id PK
                  int course_id FK
                  timestamptz deadline
                  text onedrive_link
                  varchar submission_type "individual or group"
                  bool assign_to_all }
    ASSIGNMENT_GROUPS { int assignment_id PK
                        int group_id PK }
    SUBMISSIONS { int id PK
                  int assignment_id FK
                  int student_id FK "individual"
                  int group_id FK "group"
                  timestamptz submitted_at
                  timestamptz acknowledged_at }
    ACKNOWLEDGMENTS { int assignment_id PK
                      int student_id PK
                      int submission_id FK
                      timestamptz acknowledged_at }
```

**`student_assignment_status` (view)** gives one row per student per visible assignment, with `pending`, `submitted` or `acknowledged`, lateness, and who acted. Both the student and professor APIs read it, so their numbers cannot disagree.

**Rules enforced by the database**
- One group per student per course: `UNIQUE (course_id, student_id)` on `group_members`.
- Group members must be enrolled in the group's course: composite foreign keys.
- A submission belongs to exactly one student *or* one group: `CHECK (num_nonnulls(...) = 1)` plus partial unique indexes.
- A student is credited once per assignment: primary key on `acknowledgments`.

---

## 6. Submission logic

```
pending ──(submit)──▶ submitted ──(acknowledge: two-step)──▶ acknowledged
```

| | Individual | Group |
|---|---|---|
| Who can submit | The student | Any member |
| Who can acknowledge | The student | **Only the group leader** (403 for others) |
| Who is credited | The student | Every member at that moment |

**When membership changes**
- A member who **leaves** after acknowledgment keeps the credit.
- A member who **joins** after acknowledgment shows as pending with an explanation; the leader can *Include new members*.
- A group with acknowledged work **cannot be deleted**, to protect history.
- The leader can **transfer leadership**, and must do so before leaving.
- The submission type of an assignment is **locked** once submissions exist.

Submit and acknowledge run in transactions with row locks, so two simultaneous clicks cannot double-credit. Late acknowledgments are accepted and flagged.

---

## 7. API reference

Base path `/api`. All routes except register, login and health need `Authorization: Bearer <token>`. Errors: `{ "error": "message", "fields": { "email": "…" } }`.

| Method & path | Role | Description |
|---|---|---|
| `POST /auth/register` | public | `{name,email,password,role,rollNumber?,department?,professorCode?}` → `{token,user,redirectTo}` |
| `POST /auth/login` | public | → `{token,user,redirectTo}` |
| `GET /auth/me` | any | Current session |
| `GET /courses` | any | Enrolled courses with progress / taught courses with analytics |
| `POST /courses`, `PUT /courses/:id` | professor | Create / edit course |
| `GET /courses/:id` | any | Assignments with my status / assignments, students and groups with stats |
| `POST /courses/enroll` | student | `{code}` |
| `POST /courses/:id/students` | professor | Enrol a student by `{email}` |
| `GET /courses/:id/group` | student | My group (join code and requests for the leader) or joinable groups |
| `POST /courses/:id/groups` | student | `{name, members?}`; creator becomes leader |
| `POST /groups/join` | student | `{code}` |
| `POST /groups/:id/members` | leader | `{identifier}` (email or roll number) |
| `DELETE /groups/:id/members/:studentId` | leader / self | Remove or leave |
| `PUT /groups/:id/leader` | leader | `{studentId}` |
| `POST /groups/:id/join-code` | leader | New join code |
| `DELETE /groups/:id` | leader | Delete (blocked after acknowledgments) |
| `POST`, `DELETE /groups/:id/requests` | student | Request to join / cancel |
| `POST /groups/:id/requests/:studentId/approve` | leader | Approve |
| `DELETE /groups/:id/requests/:studentId` | leader | Reject |
| `POST /assignments` | professor | `{courseId,title,description,deadline,onedriveLink,submissionType,assignToAll,groupIds}` |
| `PUT`, `DELETE /assignments/:id` | professor | Edit / delete |
| `GET /assignments/:id?status=&q=` | any | Student: my status and group. Professor: submissions filtered by `all/pending/submitted/acknowledged/late` and search |
| `POST /assignments/:id/submit` | student | `{note?}` |
| `POST /assignments/:id/acknowledge` | student / leader | `{confirmed: true}` |

---

## 8. Architecture

```
React SPA (Vercel/Netlify) ──HTTPS, JWT──▶ Express API (Docker) ──SQL──▶ PostgreSQL
                                           middleware → routes → services → db
```

### Component structure
```mermaid
graph TD
  App --> AuthShell --> Login & Register
  App --> Layout
  Layout --> SD[student/Dashboard] --> CourseCard
  Layout --> SC[student/Course] --> AssignmentList & GroupPanel
  Layout --> SA[student/Assignment] --> StatusStepper & SubmissionPanel
  Layout --> PD[professor/Dashboard] --> CourseCard & CourseFormModal
  Layout --> PC[professor/Course]
  Layout --> PA[professor/Assignment]
  Layout --> PF[professor/AssignmentForm]
```

```
frontend/src
├── api/          fetch client (JWT, errors, session expiry)
├── context/      Auth, Toast
├── hooks/        useResource (load / reload / stale-safe), useForm (validation)
├── lib/          formatting, validation rules
├── components/   ui/ (design system) · layout/ · course/ · assignment/ · group/
└── pages/        auth/ · student/ · professor/
backend/src
├── routes/       auth · courses · groups · assignments
├── services/     submissions (state machine) · groups · access (ownership) · format
├── middleware/   authentication & roles · validation · errors
└── schema.sql, db.js, seed.js, app.js, index.js
```

### Key decisions
- **Server decides authorization and redirects.** Role and ownership checks are on the API; the UI guards are for usability. Other professors' courses return 404.
- **A view for status** instead of stored per-student rows that need syncing whenever people enrol or change groups. Only the irreversible fact (the acknowledgment) is stored per student.
- **Plain SQL** with parameterised queries: the reporting queries stay readable and explainable.
- **Small hooks instead of a data library**: the app's needs (load, reload, forms) fit in two hooks.
- **Lazy-loaded charts** so students do not download Recharts.

### Assumptions and limitations
- "Submitting" means uploading to the OneDrive folder and marking it here; the app stores no files.
- Live updates use polling, not WebSockets.
- Tokens are kept in `localStorage`; an httpOnly cookie with CSRF protection would be the next hardening step.
- No pagination, password reset or email verification yet.
- Schema changes are applied idempotently at startup; a larger project would use versioned migrations.
