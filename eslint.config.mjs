// @ts-check
import eslint from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: ['**/dist/**', '**/.next/**', '**/node_modules/**', '**/.turbo/**', '**/coverage/**'],
  },
  eslint.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      '@typescript-eslint/consistent-type-imports': 'off',
    },
  },

  // ── Architecture rules (see AGENTS.md §4 and the clean-code skills). ──────────────
  // These turn the layering into a failing lint, so no agent or person can skip it.

  // web: transport lives only in the service layer (clean-code-frontend §4, contract #1).
  {
    files: ['apps/web/src/**/*.{ts,tsx}'],
    ignores: [
      'apps/web/src/services/**',
      'apps/web/src/lib/**',
      'apps/web/src/test/**',
      'apps/web/src/**/*.test.{ts,tsx}',
    ],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: '@/lib/api',
              importNames: ['apiFetch'],
              message:
                'Call a service in apps/web/src/services/ instead — apiFetch is only allowed in the service layer (AGENTS.md §4).',
            },
          ],
        },
      ],
      // Raw fetch to the API bypasses the service layer *and* apiFetch's CSRF/refresh/year headers.
      'no-restricted-syntax': [
        'error',
        {
          selector: "CallExpression[callee.name='fetch'][arguments.0.value=/^\\/api/]",
          message:
            'Do not fetch the API directly — add a method to a service in apps/web/src/services/ (AGENTS.md §4).',
        },
        {
          selector: "CallExpression[callee.name='fetch'][arguments.0.quasis.0.value.raw=/^\\/api/]",
          message:
            'Do not fetch the API directly — add a method to a service in apps/web/src/services/ (AGENTS.md §4).',
        },
      ],
    },
  },

  // web: services never depend on UI (clean-code-frontend contract #2).
  {
    files: ['apps/web/src/services/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@/app/*', '@/app/**', '@/components/*', '@/components/**'],
              message:
                'Services must not import from pages or components. Declare the type in the service or in @oriachad/shared (AGENTS.md §4).',
            },
          ],
        },
      ],
    },
  },

  // api: controllers validate, scope and delegate — no data access (clean-code-backend contract #1).
  {
    files: ['apps/api/src/**/*.controller.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'drizzle-orm',
              message: 'Controllers must not query the database. Move this into a service (AGENTS.md §4).',
            },
          ],
          patterns: [
            {
              group: ['**/db', '**/db/*', '**/db/**'],
              message: 'Controllers must not touch the db layer. Move this into a service (AGENTS.md §4).',
            },
          ],
        },
      ],
    },
  },

  // educational-organization: completely independent of every other analysis (spec core decision).
  {
    files: [
      'packages/shared/src/domain/educational-organization/**',
      'apps/api/src/analyses/educational-organization/**',
      'apps/web/src/app/(app)/analyses/educational-organization/**',
    ],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                '**/pre-orientation/**',
                '**/progressive-orientation/**',
                '**/term-analysis/**',
                '**/past-schooling/**',
                '**/orientation/**',
                '@/app/(app)/orientation/**',
              ],
              message: 'Educational organization is independent of every other analysis (spec core decision).',
            },
          ],
        },
      ],
    },
  },
);
