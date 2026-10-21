// A practical email format check, run before sign-up so typos like "jo@gmail"
// or "jo@@gmail.com" are caught straight away (Firebase lets some of these through).
// It checks the shape only; it can't tell whether the inbox really exists.
const LOCAL = /^[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+(\.[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+)*$/;
const LABEL = /^[A-Za-z0-9]([A-Za-z0-9-]*[A-Za-z0-9])?$/;

export function isValidEmail(value) {
  const email = String(value || '').trim();
  if (email.length > 254) return false;
  const at = email.lastIndexOf('@');
  if (at < 1 || email.indexOf('@') !== at) return false;
  const local = email.slice(0, at);
  const domain = email.slice(at + 1);
  if (local.length > 64 || !LOCAL.test(local)) return false;
  const labels = domain.split('.');
  if (labels.length < 2 || !labels.every((label) => label.length <= 63 && LABEL.test(label))) return false;
  // The ending (.com, .au, ...) is letters only, at least 2 of them.
  return /^[A-Za-z]{2,}$/.test(labels[labels.length - 1]);
}
