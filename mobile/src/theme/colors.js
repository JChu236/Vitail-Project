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
  primarySoft: '#F7E4DE', // light copper tint for chips, icon tiles, pills
  primaryBorder: '#EDC9BE',
  secondary: PALETTE.blue,
  secondarySoft: '#DDE6EE', // light blue tint
  success: PALETTE.green,
  successSoft: '#E9EECF', // light green tint
  successText: '#617005', // darker green for small text on the tint
  ink: '#263238',
  muted: '#687078',
  card: '#FFFCF7',
  track: '#DDD9D0',
  border: '#E2DED5',
  divider: '#EDE7DD', // thin lines between rows, read-only fields
  sand: '#EFE9DF', // secondary buttons and neutral pills (Cancel, Back, Closed)
  disabled: '#C9C4BA', // buttons that can't be pressed yet
  inactive: '#8B8A86', // unselected tab icons
  shadow: '#51483C', // warm card shadows
  danger: '#B3261E', // error text
  errorSoft: '#FBE7E2', // background of form error boxes
  tan: '#E6D6BE', // frame behind the dog's photo
  placeholder: '#E1E1E1', // empty photo background
  placeholderIcon: '#9AA0A6',
  white: '#FFFFFF',
  backdrop: 'rgba(38, 50, 56, 0.45)', // dims the screen behind a pop-up
  cardTranslucent: 'rgba(255, 252, 247, 0.92)', // card colour over a photo (the back button)
  dotShadow: 'rgba(15, 76, 129, 0.5)', // glow under the blue location dot (web map)
  softShadow: 'rgba(38, 50, 56, 0.18)', // light shadow under floating buttons (web map)
});
