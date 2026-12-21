import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const TS_FILES = ['**/*.ts', '**/*.tsx'];
const TEST_FILES = ['**/*.test.ts', '**/*.test.tsx', '**/test-utils/**'];

/** package境界をまたぐ参照を、公開エントリーポイント経由に限定する */
const CROSS_PACKAGE_IMPORTS = [
  {
    group: ['@comet/*/*'],
    message:
      'packageの内部ファイルではなく、公開エントリーポイント（例: @comet/shared）からimportしてください。',
  },
  {
    group: [
      '**/shared/src/**',
      '**/web/src/**',
      '**/chrome-extension/src/**',
      '**/edge-auth/src/**',
      '**/cdk/lib/**',
      '**/history-handler/src/**',
      '**/stamp-upload/src/**',
      '**/websocket-handler/src/**',
    ],
    message:
      '別packageのソースを相対パスでimportしないでください。共有したいコードは@comet/sharedへ置きます。',
  },
  {
    group: ['@comet/*', '!@comet/shared'],
    message: 'package間で共有できるのは@comet/sharedだけです。',
  },
];

/** ブラウザで動くコードへサーバー専用の依存を持ち込まない */
const SERVER_ONLY_IMPORTS = [
  {
    group: ['@aws-sdk/*', 'aws-lambda', 'aws-cdk-lib', 'aws-cdk-lib/*'],
    message: 'ブラウザで動くpackageからAWS向けの依存をimportしないでください。',
  },
  {
    group: ['node:*'],
    message:
      'ブラウザで動くpackageからNode.jsの組み込みmoduleをimportしないでください。',
  },
];

/** アイコンの参照元を1か所にそろえる */
const ICON_FILE_IMPORTS = [
  {
    group: ['**/assets/icons/*'],
    message: 'アイコンはassets/iconsのindexからimportしてください。',
  },
];

export default tseslint.config(
  {
    ignores: [
      '**/dist/**',
      '**/cdk.out/**',
      '**/node_modules/**',
      '**/.build/**',
      '.pnpm-store/**',
      'build/**',
      '**/edge-auth-build/**',
    ],
  },
  js.configs.recommended,
  {
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      globals: { ...globals.node },
    },
    rules: {
      eqeqeq: ['error', 'always'],
    },
  },
  {
    files: ['**/*.js', '**/*.cjs'],
    languageOptions: { sourceType: 'commonjs' },
  },
  {
    files: TS_FILES,
    extends: [tseslint.configs.recommendedTypeChecked],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_' },
      ],
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/switch-exhaustiveness-check': [
        'error',
        { considerDefaultExhaustiveForUnions: true },
      ],
      // イベントハンドラーへasync関数を渡す書き方は許可する（戻り値は使われない）
      '@typescript-eslint/no-misused-promises': [
        'error',
        { checksVoidReturn: { arguments: false, attributes: false } },
      ],
      'no-restricted-imports': ['error', { patterns: CROSS_PACKAGE_IMPORTS }],
    },
  },
  {
    // 再接続・送信キューはCometSocketに集約している。直接WebSocketを開くと
    // 再接続や認証チケットの更新が抜けるため、ここ以外では生成しない。
    files: TS_FILES,
    ignores: ['packages/shared/src/comet-socket.ts', ...TEST_FILES],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: "NewExpression[callee.name='WebSocket']",
          message:
            'WebSocketを直接生成せず、@comet/sharedのCometSocketを使ってください。',
        },
      ],
    },
  },
  {
    // テストはmockやexpect.anything()がanyを返すため、anyの伝播だけは許可する
    files: TEST_FILES,
    rules: {
      '@typescript-eslint/no-unsafe-assignment': 'off',
      '@typescript-eslint/no-unsafe-member-access': 'off',
      '@typescript-eslint/unbound-method': 'off',
      '@typescript-eslint/require-await': 'off',
    },
  },
  {
    files: ['packages/web/**/*.{ts,tsx}', 'packages/chrome-extension/**/*.ts'],
    languageOptions: { globals: { ...globals.browser } },
  },
  {
    files: [
      'packages/web/src/**/*.{ts,tsx}',
      'packages/chrome-extension/src/**/*.ts',
      'packages/shared/src/**/*.ts',
    ],
    ignores: TEST_FILES,
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [...CROSS_PACKAGE_IMPORTS, ...SERVER_ONLY_IMPORTS] },
      ],
    },
  },
  {
    files: ['packages/web/src/**/*.{ts,tsx}'],
    ignores: [...TEST_FILES, 'packages/web/src/assets/icons/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            ...CROSS_PACKAGE_IMPORTS,
            ...SERVER_ONLY_IMPORTS,
            ...ICON_FILE_IMPORTS,
          ],
        },
      ],
    },
  },
  {
    files: ['packages/web/**/*.{ts,tsx}'],
    extends: [reactRefresh.configs.vite],
    plugins: { 'react-hooks': reactHooks },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'error',
    },
  }
);
