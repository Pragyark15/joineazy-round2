export const formatDate = (d) => new Date(d).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

// Human deadline text plus an urgency tone for badges.
export function deadlineInfo(deadline, done = false) {
  const ms = new Date(deadline) - Date.now();
  const abs = Math.abs(ms);
  const days = Math.floor(abs / 864e5);
  const hours = Math.floor(abs / 36e5);
  const span = days >= 1 ? `${days} day${days > 1 ? 's' : ''}` : hours >= 1 ? `${hours} hour${hours > 1 ? 's' : ''}` : 'under an hour';
  if (done) return { text: `Due ${formatDate(deadline)}`, tone: 'slate' };
  if (ms < 0) return { text: `Overdue by ${span}`, tone: 'red' };
  return { text: `${span} left`, tone: ms < 2 * 864e5 ? 'amber' : 'slate' };
}

// ISO string -> value for <input type="datetime-local">
export const toLocalInput = (d) => {
  const date = new Date(d);
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
};

export const initials = (name = '') =>
  name
    .replace(/^(Prof|Dr)\.?\s+/i, '')
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('');

export const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

const gradients = [
  'from-indigo-500 to-violet-500',
  'from-sky-500 to-cyan-500',
  'from-emerald-500 to-teal-500',
  'from-rose-500 to-pink-500',
  'from-amber-500 to-orange-500',
];
export const courseGradient = (id) => gradients[id % gradients.length];
