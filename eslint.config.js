import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import globals from 'globals';

export default [
  {
    ignores: ['**/dist/**', '**/dist-ssr/**', '**/build/**', '**/coverage/**'],
  },
  js.configs.recommended,
  {
    files: [
      '*.config.js',
      'client/*.config.js',
      'server/**/*.js',
      'scripts/**/*.js',
      'test/browser/*.js',
    ],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['server/test/**/*.test.js'],
    languageOptions: { globals: globals.jest },
  },
  {
    files: ['client/src/**/*.{js,jsx}'],
    languageOptions: {
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...reactHooks.configs.flat.recommended.rules,
      'react-refresh/only-export-components': [
        'warn',
        { allowConstantExport: true },
      ],
    },
  },
  prettier,
];
