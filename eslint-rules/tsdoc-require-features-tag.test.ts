import { describe, it } from 'vitest'
import { RuleTester } from '@typescript-eslint/rule-tester'
import parser from '@typescript-eslint/parser'
import rule from './tsdoc-require-features-tag'

RuleTester.describe = describe
RuleTester.it = it

const ruleTester = new RuleTester({
  languageOptions: {
    parser,
    parserOptions: { sourceType: 'module' },
  },
})

const options = [{ knownFlags: ['alpha', 'beta'] }]

const documented = (entries: string, rest = ' * @internal') =>
  `/**\n * Does things.\n *\n * @features\n${entries}\n *\n${rest}\n */\nexport function Thing() {\n  useFeature('alpha')\n  return null\n}`

ruleTester.run('tsdoc-require-features-tag', rule, {
  valid: [
    {
      options,
      code: documented(' * - `alpha`: Hides the extra section.'),
    },
    {
      options,
      name: 'multi-line description',
      code: documented(' * - `alpha`: Hides the extra section\n *   and the warning below it.'),
    },
    {
      options,
      name: 'entries sorted across several flags',
      code: `/**\n * Does things.\n *\n * @features\n * - \`alpha\`: First behavior.\n * - \`beta\`: Second behavior.\n *\n * @internal\n */\nfunction Thing() {\n  useFeature('beta')\n  useFeature('alpha')\n}`,
    },
    {
      options,
      name: 'no flag reads, no tag required',
      code: `/** @internal */\nexport function Thing() {}`,
    },
    {
      options,
      name: 'non-literal argument is ignored',
      code: `export function Thing(flag: string) {\n  useFeature(flag)\n}`,
    },
    {
      options,
      name: 'arrow function component',
      code: `/**\n * Does things.\n *\n * @features\n * - \`alpha\`: Does a thing.\n *\n * @internal\n */\nexport const Thing = () => {\n  useFeature('alpha')\n  return null\n}`,
    },
  ],

  invalid: [
    {
      options,
      name: 'no comment: scaffolds a comment with a placeholder',
      code: `export function Thing() {\n  useFeature('alpha')\n}`,
      output: `/**\n * @features\n * - \`alpha\`: TODO: describe\n */\nexport function Thing() {\n  useFeature('alpha')\n}`,
      errors: [{ messageId: 'missingFeaturesTag' }],
    },
    {
      options,
      name: 'comment without the tag: inserts a block before the release tag',
      code: `/**\n * Does things.\n *\n * @internal\n */\nexport function Thing() {\n  useFeature('alpha')\n}`,
      output: `/**\n * Does things.\n *\n * @features\n * - \`alpha\`: TODO: describe\n *\n * @internal\n */\nexport function Thing() {\n  useFeature('alpha')\n}`,
      errors: [{ messageId: 'missingFeaturesTag' }],
    },
    {
      options,
      name: 'single-line comment',
      code: `/** @internal */\nexport function Thing() {\n  useFeature('alpha')\n}`,
      output: `/**\n * @features\n * - \`alpha\`: TODO: describe\n *\n * @internal\n */\nexport function Thing() {\n  useFeature('alpha')\n}`,
      errors: [{ messageId: 'missingFeaturesTag' }],
    },
    {
      options,
      name: 'missing entry for a second flag, added in sorted position',
      code: `/**\n * Does things.\n *\n * @features\n * - \`beta\`: Second behavior.\n *\n * @internal\n */\nfunction Thing() {\n  useFeature('alpha')\n  useFeature('beta')\n}`,
      output: `/**\n * Does things.\n *\n * @features\n * - \`alpha\`: TODO: describe\n * - \`beta\`: Second behavior.\n *\n * @internal\n */\nfunction Thing() {\n  useFeature('alpha')\n  useFeature('beta')\n}`,
      errors: [{ messageId: 'missingFeatureEntry' }],
    },
    {
      options,
      name: 'stale entry is removed',
      code: documented(' * - `alpha`: Hides the extra section.\n * - `beta`: Old behavior.'),
      output: documented(' * - `alpha`: Hides the extra section.'),
      errors: [{ messageId: 'staleFeatureEntry' }],
    },
    {
      options,
      name: 'unsorted entries are reordered',
      code: `/**\n * Does things.\n *\n * @features\n * - \`beta\`: Second behavior.\n * - \`alpha\`: First behavior.\n *\n * @internal\n */\nfunction Thing() {\n  useFeature('alpha')\n  useFeature('beta')\n}`,
      output: `/**\n * Does things.\n *\n * @features\n * - \`alpha\`: First behavior.\n * - \`beta\`: Second behavior.\n *\n * @internal\n */\nfunction Thing() {\n  useFeature('alpha')\n  useFeature('beta')\n}`,
      errors: [{ messageId: 'unsortedFeatureEntries' }],
    },
    {
      options,
      name: 'TODO placeholder is reported and not fixable',
      code: documented(' * - `alpha`: TODO: describe'),
      output: null,
      errors: [{ messageId: 'placeholderFeatureDescription' }],
    },
    {
      options,
      name: 'empty description is reported',
      code: documented(' * - `alpha`:'),
      output: null,
      errors: [{ messageId: 'placeholderFeatureDescription' }],
    },
    {
      options,
      name: 'flag that is not a Features key',
      // entry text still documents the flag; only the unknown key is reported
      code: documented(' * - `gamma`: Does a thing.').replace("'alpha'", "'gamma'"),
      output: null,
      errors: [{ messageId: 'unknownFeature' }],
    },
  ],
})
