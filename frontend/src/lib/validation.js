// Client-side checks mirror the server's zod rules; the server remains the authority.
export const rules = {
  name: (v) => (v.trim().length < 2 ? 'Enter your full name' : ''),
  email: (v) => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) ? '' : 'Enter a valid email address'),
  newPassword: (v) =>
    v.length < 8 ? 'Use at least 8 characters' : !/[A-Za-z]/.test(v) || !/\d/.test(v) ? 'Include a letter and a number' : '',
  required: (message) => (v) => (String(v).trim() ? '' : message),
};

export function validate(values, schema) {
  const errors = {};
  for (const [key, rule] of Object.entries(schema)) {
    const message = rule(values[key] ?? '');
    if (message) errors[key] = message;
  }
  return errors;
}

export function passwordStrength(v) {
  const score = [v.length >= 8, /[A-Z]/.test(v) && /[a-z]/.test(v), /\d/.test(v), /[^A-Za-z0-9]/.test(v) || v.length >= 12].filter(Boolean).length;
  return { score, label: ['Too weak', 'Weak', 'Fair', 'Good', 'Strong'][score] };
}
