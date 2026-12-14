import path from 'node:path'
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
const TODO = 'TODO: describe'

const internalThing = (tags: string, flags = ["'alpha'"]) =>
  `/**\n * Does things.\n *\n${tags}\n *\n * @internal\n */\nexport function Thing() {\n${flags.map(flag => `  useFeature(${flag})\n`).join('')}  return null\n}`

const publicThing = (tags: string, flags = ["'alpha'"]) =>
  `/**\n * Does things.\n *\n${tags}\n *\n * @public\n */\nexport function Thing() {\n${flags.map(flag => `  useFeature(${flag})\n`).join('')}  return null\n}`

ruleTester.run('tsdoc-require-features-tag', rule, {
  valid: [
    {
      options,
      name: 'internal function with only @feature',
      code: internalThing(' * @feature alpha'),
    },
    {
      options,
      name: 'public function with both behaviors',
      code: publicThing(
        ' * @feature alpha\n * @featureOn alpha Shows the section.\n * @featureOff alpha Hides the section.',
      ),
    },
    {
      options,
      name: 'public function with one behavior',
      code: publicThing(' * @feature alpha\n * @featureOff alpha Hides the section.'),
    },
    {
      options,
      name: 'multi-line behavior',
      code: publicThing(
        ' * @feature alpha\n * @featureOff alpha Hides the section\n *   and the warning below it.',
      ),
    },
    {
      options,
      name: 'TODO placeholders are not reported',
      code: publicThing(
        ` * @feature alpha\n * @featureOn alpha ${TODO}\n * @featureOff alpha ${TODO}`,
      ),
    },
    {
      options,
      name: 'flags sorted across groups',
      code: publicThing(
        ' * @feature alpha\n * @featureOff alpha First.\n * @feature beta\n * @featureOn beta Second.',
        ["'beta'", "'alpha'"],
      ),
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
      name: 'public declaration may declare a flag the rule cannot trace',
      code: `/**\n * Does things.\n *\n * @feature beta\n * @featureOff beta Hides it.\n *\n * @public\n */\nexport function Thing() {\n  return null\n}`,
    },
    {
      options,
      name: 'arrow function component',
      code: `/**\n * Does things.\n *\n * @feature alpha\n *\n * @internal\n */\nexport const Thing = () => {\n  useFeature('alpha')\n  return null\n}`,
    },
  ],

  invalid: [
    {
      options,
      name: 'no comment: scaffolds a comment with @feature',
      code: `export function Thing() {\n  useFeature('alpha')\n}`,
      output: `/**\n * @feature alpha\n */\nexport function Thing() {\n  useFeature('alpha')\n}`,
      errors: [{ messageId: 'missingFeatureTag' }],
    },
    {
      options,
      name: 'internal comment without the tag: inserts @feature before the release tag',
      code: `/**\n * Does things.\n *\n * @internal\n */\nexport function Thing() {\n  useFeature('alpha')\n}`,
      output: `/**\n * Does things.\n *\n * @feature alpha\n *\n * @internal\n */\nexport function Thing() {\n  useFeature('alpha')\n}`,
      errors: [{ messageId: 'missingFeatureTag' }],
    },
    {
      options,
      name: 'public comment without the tag: scaffolds both behaviors',
      code: `/**\n * Does things.\n *\n * @public\n */\nexport function Thing() {\n  useFeature('alpha')\n}`,
      output: `/**\n * Does things.\n *\n * @feature alpha\n * @featureOn alpha ${TODO}\n * @featureOff alpha ${TODO}\n *\n * @public\n */\nexport function Thing() {\n  useFeature('alpha')\n}`,
      errors: [{ messageId: 'missingFeatureTag' }],
    },
    {
      options,
      name: 'single-line comment',
      code: `/** @internal */\nexport function Thing() {\n  useFeature('alpha')\n}`,
      output: `/**\n * @feature alpha\n *\n * @internal\n */\nexport function Thing() {\n  useFeature('alpha')\n}`,
      errors: [{ messageId: 'missingFeatureTag' }],
    },
    {
      options,
      name: 'public @feature without behavior: scaffolds both',
      code: publicThing(' * @feature alpha'),
      output: publicThing(
        ` * @feature alpha\n * @featureOn alpha ${TODO}\n * @featureOff alpha ${TODO}`,
      ),
      errors: [{ messageId: 'missingFeatureBehavior' }],
    },
    {
      options,
      name: 'missing second flag is added in sorted position',
      code: publicThing(' * @feature beta\n * @featureOff beta Hides it.', ["'alpha'", "'beta'"]),
      output: publicThing(
        ` * @feature alpha\n * @featureOn alpha ${TODO}\n * @featureOff alpha ${TODO}\n * @feature beta\n * @featureOff beta Hides it.`,
        ["'alpha'", "'beta'"],
      ),
      errors: [{ messageId: 'missingFeatureTag' }],
    },
    {
      options,
      name: 'stale flag on an internal function is removed',
      code: internalThing(' * @feature alpha\n * @feature beta'),
      output: internalThing(' * @feature alpha'),
      errors: [{ messageId: 'staleFeatureTag' }],
    },
    {
      options,
      name: 'unsorted tags are reordered',
      code: publicThing(
        ' * @feature beta\n * @featureOn beta Second.\n * @feature alpha\n * @featureOff alpha First.',
        ["'alpha'", "'beta'"],
      ),
      output: publicThing(
        ' * @feature alpha\n * @featureOff alpha First.\n * @feature beta\n * @featureOn beta Second.',
        ["'alpha'", "'beta'"],
      ),
      errors: [{ messageId: 'unsortedFeatureTags' }],
    },
    {
      options,
      name: 'behavior tags out of order within a flag',
      code: publicThing(' * @feature alpha\n * @featureOff alpha Off.\n * @featureOn alpha On.'),
      output: publicThing(' * @feature alpha\n * @featureOn alpha On.\n * @featureOff alpha Off.'),
      errors: [{ messageId: 'unsortedFeatureTags' }],
    },
    {
      options,
      name: 'flag that is not a Features key',
      code: internalThing(' * @feature gamma', ["'gamma'"]),
      output: null,
      errors: [{ messageId: 'unknownFeature' }],
    },
    {
      options,
      name: 'hand-written tag with a misspelled flag and no useFeature call',
      code: publicThing(
        ' * @feature alhpa\n * @featureOn alhpa On.\n * @featureOff alhpa Off.',
        [],
      ),
      output: null,
      errors: [{ messageId: 'unknownFeature' }],
    },
  ],
})

const fixtureDir = path.join(import.meta.dirname, '__fixtures__/features')

const typedRuleTester = new RuleTester({
  languageOptions: {
    parser,
    parserOptions: {
      sourceType: 'module',
      projectService: true,
      tsconfigRootDir: fixtureDir,
      ecmaFeatures: { jsx: true },
    },
  },
})

const consumer = (tags: string, body: string, release = '@public') =>
  `import { Leaf } from './leaf'\nimport { Mid } from './mid'\nimport { PublicLeaf } from './publicLeaf'\n\n/**\n * Consumer.\n *\n${tags}${tags ? '\n *\n' : ''} * ${release}\n */\nexport function Consumer() {\n  return ${body}\n}`

typedRuleTester.run('tsdoc-require-features-tag (references)', rule, {
  valid: [
    {
      options,
      filename: path.join(fixtureDir, 'consumer.tsx'),
      name: 'public consumer of an internal flag carrier documents it',
      code: consumer(' * @feature alpha\n * @featureOff alpha Hides the section.', '<Leaf />'),
    },
    {
      options,
      filename: path.join(fixtureDir, 'consumer.tsx'),
      name: 'public consumer of a public flag carrier needs nothing',
      code: consumer('', '<PublicLeaf />'),
    },
    {
      options,
      filename: path.join(fixtureDir, 'consumer.tsx'),
      name: 'internal consumer only carries @feature',
      code: consumer(' * @feature alpha', '<Leaf />', '@internal'),
    },
  ],
  invalid: [
    {
      options,
      filename: path.join(fixtureDir, 'consumer.tsx'),
      name: 'public consumer of an internal flag carrier gets the scaffold',
      code: consumer('', '<Leaf />'),
      output: consumer(
        ` * @feature alpha\n * @featureOn alpha ${TODO}\n * @featureOff alpha ${TODO}`,
        '<Leaf />',
      ),
      errors: [{ messageId: 'missingFeatureTag' }],
    },
    {
      options,
      filename: path.join(fixtureDir, 'consumer.tsx'),
      name: 'flag carried through an internal intermediate',
      code: consumer('', '<Mid />'),
      output: consumer(
        ` * @feature alpha\n * @featureOn alpha ${TODO}\n * @featureOff alpha ${TODO}`,
        '<Mid />',
      ),
      errors: [{ messageId: 'missingFeatureTag' }],
    },
    {
      options,
      filename: path.join(fixtureDir, 'consumer.tsx'),
      name: 'internal consumer gets @feature only',
      code: consumer('', '<Leaf />', '@internal'),
      output: consumer(' * @feature alpha', '<Leaf />', '@internal'),
      errors: [{ messageId: 'missingFeatureTag' }],
    },
  ],
})
