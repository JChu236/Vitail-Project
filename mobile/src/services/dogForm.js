// Input cleaning shared by the dog forms (DogSetupScreen and DogProfileScreen).

// Letters, spaces, apostrophes and hyphens only — no digits or other symbols.
export function cleanNameInput(text) {
  return text.replace(/[^a-zA-Z\s'-]/g, '');
}

// Digits with at most one decimal point.
export function cleanDecimalInput(text) {
  const cleaned = text.replace(/[^0-9.]/g, '');
  const firstDot = cleaned.indexOf('.');
  if (firstDot === -1) return cleaned;
  return cleaned.slice(0, firstDot + 1) + cleaned.slice(firstDot + 1).replace(/\./g, '');
}
