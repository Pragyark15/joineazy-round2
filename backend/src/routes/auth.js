const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const { z } = require('zod');
const config = require('../config');
const { query, transaction } = require('../db');
const validate = require('../middleware/validate');
const { authenticate } = require('../middleware/auth');
const asyncHandler = require('../utils/asyncHandler');
const HttpError = require('../utils/httpError');

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: config.authRateLimit,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many attempts. Please wait a few minutes and try again.' },
});

const email = z.string().trim().toLowerCase().email('Enter a valid email address');

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  email,
  password: z
    .string()
    .min(8, 'Use at least 8 characters')
    .max(72)
    .regex(/[A-Za-z]/, 'Include a letter')
    .regex(/\d/, 'Include a number'),
  role: z.enum(['student', 'professor']).default('student'),
  rollNumber: z.string().trim().max(30).optional(),
  department: z.string().trim().max(100).optional(),
  professorCode: z.string().trim().optional(),
});

const loginSchema = z.object({ email, password: z.string().min(1, 'Enter your password') });

// The client follows redirectTo, so role-based routing is decided by the server.
const session = (u) => ({
  token: jwt.sign({ id: u.id, role: u.role }, config.jwtSecret, { expiresIn: config.jwtExpiresIn }),
  user: { id: u.id, name: u.name, email: u.email, role: u.role },
  redirectTo: u.role === 'professor' ? '/professor' : '/student',
});

router.post(
  '/register',
  limiter,
  validate(registerSchema),
  asyncHandler(async (req, res) => {
    const { name, email: mail, password, role, rollNumber, department, professorCode } = req.body;
    if (role === 'professor' && professorCode !== config.professorSignupCode) {
      throw new HttpError(403, 'Invalid professor signup code', { professorCode: 'This code is not valid' });
    }
    if ((await query('SELECT 1 FROM users WHERE email = $1', [mail])).rowCount) {
      throw new HttpError(409, 'Email already registered', { email: 'This email is already registered' });
    }
    if (role === 'student' && rollNumber) {
      if ((await query('SELECT 1 FROM students WHERE roll_number = $1', [rollNumber])).rowCount) {
        throw new HttpError(409, 'Roll number already registered', { rollNumber: 'Already in use' });
      }
    }
    const hash = await bcrypt.hash(password, 10);
    const user = await transaction(async (db) => {
      const { rows } = await db.query(
        'INSERT INTO users (name, email, password_hash, role) VALUES ($1,$2,$3,$4) RETURNING *',
        [name, mail, hash, role]
      );
      if (role === 'student') {
        await db.query('INSERT INTO students (user_id, roll_number) VALUES ($1,$2)', [rows[0].id, rollNumber || null]);
      } else {
        await db.query('INSERT INTO professors (user_id, department) VALUES ($1,$2)', [rows[0].id, department || null]);
      }
      return rows[0];
    });
    res.status(201).json(session(user));
  })
);

router.post(
  '/login',
  limiter,
  validate(loginSchema),
  asyncHandler(async (req, res) => {
    const { rows } = await query('SELECT * FROM users WHERE email = $1', [req.body.email]);
    const user = rows[0];
    if (!user || !(await bcrypt.compare(req.body.password, user.password_hash))) {
      throw new HttpError(401, 'Invalid email or password');
    }
    res.json(session(user));
  })
);

router.get(
  '/me',
  authenticate,
  asyncHandler(async (req, res) => {
    const { rows } = await query('SELECT * FROM users WHERE id = $1', [req.user.id]);
    if (!rows[0]) throw new HttpError(401, 'User no longer exists');
    const { user, redirectTo } = session(rows[0]);
    res.json({ user, redirectTo });
  })
);

module.exports = router;
