const HttpError = require('../utils/httpError');

// Validates req.body against a zod schema. Field-level messages are returned so
// the UI can show each error next to the matching input.
module.exports = (schema) => (req, _res, next) => {
  const result = schema.safeParse(req.body ?? {});
  if (!result.success) {
    const fields = {};
    for (const issue of result.error.issues) {
      fields[issue.path.join('.') || 'body'] ??= issue.message;
    }
    const message = Object.entries(fields).map(([k, v]) => `${k}: ${v}`).join('; ');
    return next(new HttpError(400, message, fields));
  }
  req.body = result.data;
  next();
};
