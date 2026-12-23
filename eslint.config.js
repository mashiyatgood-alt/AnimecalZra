import firebaseRulesPlugin from '@firebase/eslint-plugin-security-rules';

export default [
  {
    ignores: [
      'dist/**/*',
      'dev-dist/**/*',
      'node_modules/**/*',
      '.playwright-cli/**/*',
      'soraka.tv APK/app/src/main/assets/webapp/**/*',
      'soraka.tv APK/**/build/**/*',
    ],
  },
  firebaseRulesPlugin.configs['flat/recommended'],
];
