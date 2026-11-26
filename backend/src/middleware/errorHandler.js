module.exports = (err, _req, res, _next) => {
  if (err.status && err.status < 500) {
    return res.status(err.status).json({ error: err.message, ...(err.fields ? { fields: err.fields } : {}) });
  }
  // Postgres: unique violation / foreign key violation (usually a concurrent change)
  if (err.code === '23505') return res.status(409).json({ error: 'That already exists' });
  if (err.code === '23503') return res.status(409).json({ error: 'That item changed. Refresh and try again.' });
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on our side' });
};
