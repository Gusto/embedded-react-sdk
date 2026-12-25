// For more info, see https://github.com/storybookjs/eslint-plugin-storybook#configuration-flat-config-format
import storybook from 'eslint-plugin-storybook'

import globals from 'globals'
import pluginJs from '@eslint/js'
import tseslint, { Config } from 'typescript-eslint'
import pluginReact from 'eslint-plugin-react'
import jsxA11y from 'eslint-plugin-jsx-a11y'
import pluginReactHooks from 'eslint-plugin-react-hooks'
import importPlugin from 'eslint-plugin-import'
import reactRefresh from 'eslint-plugin-react-refresh'
import tsdoc from 'eslint-plugin-tsdoc'
import { sdkConventions, tsdocCoverage } from './eslint-rules/plugins'

// Base paths for public library code
const LIBRARY_BASE_PATHS = ['src/**/*.{ts,tsx}']
// Paths within the library that can be ignored, as they have no public code
const LIBRARY_IGNORE_PATHS = [
  '**/*.stories.{ts,tsx}',
  '**/*.test.{ts,tsx}',
  '**/__fixtures__/**',
  'src/test/**/*.{ts,tsx}',
  'src/test-utils/**',
  'src/**/*test-utils.{ts,tsx}',
]

export default [
  { files: ['**/*.{js,mjs,cjs,ts,jsx,tsx}'] },
  { languageOptions: { globals: globals.browser } },
  pluginJs.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  pluginReact.configs.flat.recommended,
  jsxA11y.flatConfigs.recommended,
  pluginReact.configs.flat['jsx-runtime'],
  reactRefresh.configs.vite,
  {
    plugins: {
      'react-hooks': pluginReactHooks,
      import: importPlugin,
    },
    rules: {
      // Enforce a consistent order for imports
      'import/order': [
        'error',
        {
          groups: ['builtin', 'external', 'internal', 'parent', 'sibling', 'index'],
          'newlines-between': 'never',
        },
      ],
      'import/extensions': [
        'error',
        { js: 'never', svg: 'always', png: 'always', scss: 'always', json: 'always' },
      ],
      // Enable error for unused imports (and variables)
      '@typescript-eslint/no-unused-vars': [
        'error',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          destructuredArrayIgnorePattern: '^_',
          caughtErrorsIgnorePattern: '^_',
          ignoreRestSiblings: true,
        },
      ],
      // Pin to the rules enforced by eslint-plugin-react-hooks < v7.
      // v7's "recommended" preset additionally turns on React Compiler rules
      // (refs, purity, set-state-in-effect, immutability, preserve-manual-memoization,
      // static-components, globals, incompatible-library, etc.) which flag 170+
      // pre-existing sites across the SDK. We intentionally keep the scope of this
      // upgrade limited to avoid regressions; the new compiler rules can be
      // adopted incrementally in follow-up PRs.
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
    },
  },
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    ignores: [
      '**/*.config.*',
      '**/*.d.ts',
      '**/*.test.ts',
      '**/assets/',
      '**/build/',
      '**/coverage/',
      '**/dist/',
      '**/docs/',
      '**/e2e/',
      '**/eslint-rules/',
      '**/stylelint-rules/',
      '**/generated/**/*',
      '**/jest.setup.*',
      '**/.prettierrc.js',
      '.storybook/**/*',
      'storybook-static/**/*',
      'typedoc/**/*',
      'sdk-app/public/**/*',
    ],
  },
  {
    settings: {
      react: {
        version: 'detect',
      },
    },
    rules: {
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/restrict-template-expressions': 'off',
      '@typescript-eslint/no-unnecessary-condition': ['error', { checkTypePredicates: true }],
      '@typescript-eslint/no-unnecessary-type-assertion': 'off', // TODO SDK-486: 117 hits; `--fix` strips `as` casts tsc still requires (union narrowing, literal widening in object-literal arrays) and leaves unused imports. Fix by hand, using tsc as the oracle.
      '@typescript-eslint/no-misused-promises': [
        'error',
        { checksVoidReturn: { attributes: false } },
      ],
      '@typescript-eslint/no-unused-expressions': 'error',
      '@typescript-eslint/unified-signatures': 'error',
      'no-console': 'error',

      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'react-aria',
              message:
                'Use of react-aria is not allowed outside of the UI directory. If you need to use it, create a component in the UI directory that uses it instead and make it available via the useComponentContext hook.',
            },
            {
              name: 'react-aria-components',
              message:
                'Use of react-aria-components is not allowed outside of the UI directory. If you need to use it, create a component in the UI directory that uses it instead and make it available via the useComponentContext hook.',
            },
          ],
          patterns: [
            {
              regex: '.*\/UI\/(?!.*Types(\.ts)?$).*',
              message:
                "Please use the useComponentContext hook instead: import { useComponentContext } from '@/contexts/ComponentAdapter/useComponentContext' and get the component from that hook.",
            },
          ],
        },
      ],
    },
  },
  {
    files: [
      'src/components/Common/UI/**/*.{ts,tsx}',
      'src/components/Common/DateRangeFilter/**/*.{ts,tsx}',
    ],
    rules: {
      'no-restricted-imports': 'off',
    },
  },
  /**
   * Tests, stories, mocks, and the dev app build deliberately untyped payloads (parsed JSON,
   * MSW responses, fixtures). The `no-unsafe-*` family stays enforced for library source; these
   * paths are tracked for a later ratchet under SDK-332.
   */
  {
    files: [...LIBRARY_IGNORE_PATHS, 'src/test/**/*.js', 'sdk-app/**/*.{ts,tsx}'],
    rules: {
      '@typescript-eslint/no-unsafe-argument': 'off',
      '@typescript-eslint/no-unsafe-assignment': 'off',
      '@typescript-eslint/no-unsafe-member-access': 'off',
      '@typescript-eslint/no-unsafe-return': 'off',
    },
  },
  {
    files: ['src/components/InformationRequests/InformationRequestForm/InformationRequestForm.tsx'],
    rules: {
      '@typescript-eslint/no-unnecessary-type-arguments': 'off',
    },
  },
  /**
   * `UnstableFeatures` and `Features` are empty whenever no flag is currently active — inline
   * eslint-disable comments for these rules would get auto-stripped by `--fix` the moment a flag is
   * added, then need to be re-added by hand the next time the interface empties out again.
   */
  {
    files: [
      'src/contexts/UnstableFeaturesProvider/useUnstableFeature.ts',
      'src/contexts/UnstableFeaturesProvider/WithUnstableFeature.tsx',
      'src/contexts/FeaturesProvider/useFeature.ts',
      'sdk-app/src/DemoSettingsPanel.tsx',
      'sdk-app/src/generated-registry-data.ts',
    ],
    rules: {
      '@typescript-eslint/no-empty-object-type': 'off',
      '@typescript-eslint/no-generated-empty-object-type': 'off',
      '@typescript-eslint/no-unnecessary-condition': 'off',
    },
  },
  /**
   * Keep the pinned API version in one place. `use-embedded-api-alias` routes
   * every import through the version-agnostic `@gusto/embedded-api` alias;
   * `no-literal-api-query-namespace` steers hardcoded dated query-key namespace
   * literals to the `API_QUERY_NAMESPACE` constant; `no-create-machine-in-memo`
   * keeps robot3 machines out of `useMemo` so a rebuilt machine can't silently
   * restart a flow. Skips `src/models/external.ts`
   * (generated by `build/deriveExternalModels.ts` — fix it at the generator).
   */
  {
    plugins: { 'sdk-conventions': sdkConventions },
    ignores: ['src/models/external.ts'],
    rules: {
      'sdk-conventions/use-embedded-api-alias': 'error',
      'sdk-conventions/no-literal-api-query-namespace': 'error',
      'sdk-conventions/no-create-machine-in-memo': 'error',
    },
  },
  /** Library: autogenerated documentation demands TSDoc quality & coverage. */
  {
    plugins: { tsdoc, 'tsdoc-coverage': tsdocCoverage },
    files: LIBRARY_BASE_PATHS,
    ignores: LIBRARY_IGNORE_PATHS,
    rules: {
      'tsdoc/syntax': 'error',
      'tsdoc-coverage/sort-tags': 'error',
      'tsdoc-coverage/valid-group': 'error',
      'tsdoc-coverage/require-comment': 'error',
      'tsdoc-coverage/require-member-comment': 'error',
      'tsdoc-coverage/require-release-tag': 'error',
      'tsdoc-coverage/require-features-tag': 'error',
      'tsdoc-coverage/require-form-data-interface': 'error',
      'tsdoc-coverage/require-form-fields-component-type': 'error',
      'tsdoc-coverage/require-hook-ready-interface': 'error',
    },
  },
  /**
   * Public package entry: @internal hook building blocks must not leak here.
   */
  {
    plugins: { 'tsdoc-coverage': tsdocCoverage },
    files: ['src/index.ts'],
    rules: {
      'tsdoc-coverage/no-internal-reexport-from-index': 'error',
    },
  },

  {
    ...tseslint.configs.disableTypeChecked,
    files: ['.github/scripts/*.cjs'],
    languageOptions: {
      ...tseslint.configs.disableTypeChecked.languageOptions,
      globals: globals.node,
      sourceType: 'commonjs',
    },
    rules: {
      ...tseslint.configs.disableTypeChecked.rules,
      '@typescript-eslint/no-require-imports': 'off',
    },
  },
  ...storybook.configs['flat/recommended'],
] satisfies Config
