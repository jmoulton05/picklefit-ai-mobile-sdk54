// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    // Only matters for HTML; React Native text shows quotes as typed.
    rules: { 'react/no-unescaped-entities': 'off' },
  },
  {
    ignores: ['dist/*'],
  },
]);
