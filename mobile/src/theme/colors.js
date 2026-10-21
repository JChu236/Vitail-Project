// Vitail colour scheme. Only these four brand colours (plus neutrals and light
// tints of them) should be used for accents:
//   parchment #F0EEE9 — screen backgrounds
//   copper    #CD533B — main accent: buttons, selected tabs, progress, highlights
//   blue      #0F4C81 — secondary accent, used sparingly
//   green     #8EA604 — "done" states only (goal complete, reward collected)
export const PALETTE = Object.freeze({
  parchment: '#F0EEE9',
  copper: '#CD533B',
  blue: '#0F4C81',
  green: '#8EA604',
});

export const COLORS = Object.freeze({
  ...PALETTE,
  primary: PALETTE.copper,
  primarySoft: '#F7E4DE',   // light copper tint for chips, icon tiles, pills
  primaryBorder: '#EDC9BE',
  secondary: PALETTE.blue,
  secondarySoft: '#DDE6EE', // light blue tint
  success: PALETTE.green,
  successSoft: '#E9EECF',   // light green tint
  successText: '#617005',   // darker green for small text on the tint
  ink: '#263238',
  muted: '#687078',
  card: '#FFFCF7',
  track: '#DDD9D0',
  border: '#E2DED5',
  white: '#FFFFFF',
});
