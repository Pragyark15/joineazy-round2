require('dotenv').config();

const isProduction = process.env.NODE_ENV === 'production';

if (isProduction && !process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET must be set in production');
}

// Optional Postgres schema, so several apps (or app versions) can share one database.
const dbSchema = process.env.DB_SCHEMA || '';
if (dbSchema && !/^[a-z_][a-z0-9_]*$/.test(dbSchema)) {
  throw new Error('DB_SCHEMA may only contain lowercase letters, digits and underscores');
}

module.exports = {
  port: Number(process.env.PORT) || 5000,
  databaseUrl: process.env.DATABASE_URL || 'postgres://postgres:postgres@localhost:5432/joineazy_r2',
  dbSchema,
  jwtSecret: process.env.JWT_SECRET || 'dev-secret',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  professorSignupCode: process.env.PROFESSOR_SIGNUP_CODE || 'PROF-2026',
  corsOrigins: (process.env.CORS_ORIGIN || 'http://localhost:5173').split(',').map((s) => s.trim().replace(/\/$/, '')),
  authRateLimit: Number(process.env.AUTH_RATE_LIMIT) || 100,
};
