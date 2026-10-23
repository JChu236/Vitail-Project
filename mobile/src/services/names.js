// "milo" -> "Milo". Only the first letter changes, so names like "McGregor" keep their capitals.
export function capitalizeFirst(name) {
  const trimmed = typeof name === 'string' ? name.trim() : '';
  return trimmed ? trimmed.charAt(0).toLocaleUpperCase() + trimmed.slice(1) : trimmed;
}

// Longest dog name the forms accept.
export const MAX_DOG_NAME = 30;

// Font size for text that includes the dog's name: full size up to `fits`
// characters, then smaller in step with the length (never below `min`), so a
// long name shrinks instead of running off the screen.
export function nameFontSize(name, size, fits, min) {
  const length = typeof name === 'string' ? name.trim().length : 0;
  if (length <= fits) return size;
  return Math.max(min, Math.floor((size * fits) / length));
}
