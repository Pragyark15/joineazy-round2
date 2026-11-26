const HttpError = require('./httpError');

// Route params must be positive integers; anything else is simply "not found".
function toId(value) {
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0 || n > 2147483647) throw new HttpError(404, 'Not found');
  return n;
}

const percent = (part, whole) => (whole ? Math.round((part / whole) * 100) : 0);

module.exports = { toId, percent };
