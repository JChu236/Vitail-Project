// ESLint: catches likely bugs and enforces the rules in CODING_STANDARDS.md.
// Formatting is left to Prettier (eslint-config-prettier turns off style rules).
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const prettierConfig = require('eslint-config-prettier');
const globals = require('globals');

module.exports = defineConfig([
  expoConfig,
  prettierConfig,
  { ignores: ['android/*', 'ios/*', '.expo/*', 'dist/*'] },
  {
    rules: {
      eqeqeq: ['error', 'always', { null: 'ignore' }],
      'no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_', ignoreRestSiblings: true }],
      'no-console': ['error', { allow: ['warn', 'error'] }],
      'react-hooks/exhaustive-deps': 'error',
      // These three only matter for the React Compiler, which this app doesn't use.
      // They flag patterns used on purpose here (e.g. keeping the latest props in a ref
      // for a gesture handler).
      'react-hooks/refs': 'off',
      'react-hooks/set-state-in-effect': 'off',
      'react-hooks/purity': 'off',
      // React Native text isn't HTML, so apostrophes and quotes in it are fine.
      'react/no-unescaped-entities': 'off',
      // Colours come from src/theme/colors.js, so the app can be rebranded in one place.
      'no-restricted-syntax': [
        'error',
        {
          selector: 'Literal[value=/^#[0-9A-Fa-f]{3,8}$/]',
          message: 'Use a colour from COLORS (src/theme/colors.js) instead of a hex value.',
        },
        {
          selector: 'Literal[value=/rgba?\\(/]',
          message: 'Use a colour from COLORS (src/theme/colors.js) instead of rgb()/rgba().',
        },
      ],
    },
  },
  // The colour palette and the map's style are where colours are defined.
  // (and this file, whose colour patterns would otherwise match themselves).
  { files: ['src/theme/**', 'src/services/mapStyle.js', 'eslint.config.js'], rules: { 'no-restricted-syntax': 'off' } },
  // Tests and scripts run in Node; scripts print what they did.
  { files: ['tests/**', 'scripts/**', '*.config.js'], languageOptions: { globals: globals.node } },
  { files: ['scripts/**'], rules: { 'no-console': 'off' } },
]);
