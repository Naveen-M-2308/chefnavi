const globals = require('globals');
const react = require('eslint-plugin-react');
module.exports = [
  {
    files: ['**/*.js', '**/*.jsx'],
    languageOptions: { globals: { ...globals.node, ...globals.browser }, parserOptions: { ecmaFeatures: { jsx: true } } },
    plugins: { react },
    rules: {
      'react/jsx-uses-vars': 'error', 'react/jsx-no-undef': 'error', 'no-undef': 'error',
      'no-dupe-keys': 'error', 'no-unreachable': 'error', 'no-constant-binary-expression': 'error',
      'no-unused-vars': ['warn', { argsIgnorePattern: '^_', caughtErrors: 'none' }],
    },
  },
];
