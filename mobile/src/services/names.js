// "milo" -> "Milo". Only the first letter changes, so names like "McGregor" keep their capitals.
export function capitalizeFirst(name) {
  const trimmed = typeof name === 'string' ? name.trim() : '';
  return trimmed ? trimmed.charAt(0).toLocaleUpperCase() + trimmed.slice(1) : trimmed;
}
