/**
 * Requires a `@features` entry in the TSDoc of every top-level function that reads a flag with
 * `useFeature('<flag>')`, so the docs say which flags change the function's behavior and how.
 *
 * Tag format, one entry per flag, sorted by flag name:
 *
 *     @features
 *     - `selfOnboarding`: Hides the invite toggle; onboarding always takes the admin path.
 *
 * Reports a missing tag, a missing or stale entry, unsorted entries, an empty or `TODO`
 * description, and a flag that is not a key of `Features`. Everything except the last two is
 * auto-fixable; the fix scaffolds entries with a `TODO: describe` placeholder that is still
 * reported until a person writes the behavior.
 */

import fs from 'node:fs'
import path from 'node:path'
import { parse } from '@typescript-eslint/typescript-estree'
import { AST_NODE_TYPES, ESLintUtils } from '@typescript-eslint/utils'
import type { TSESLint, TSESTree } from '@typescript-eslint/utils'
import { getTagName, getTSDocComment } from './utils'

const FEATURES_TAG = '@features'
const PLACEHOLDER = 'TODO: describe'
const TAGS_BEFORE_FEATURES = ['@remarks', '@events', '@components']
const DEFAULT_FEATURES_FILE = path.resolve(
  import.meta.dirname,
  '../src/contexts/FeaturesProvider/useFeature.ts',
)

type Options = [{ knownFlags?: string[] }?]

interface FeatureEntry {
  flag: string
  /** Entry lines with the comment gutter removed; the first line starts with `- `. */
  lines: string[]
  description: string
}

let cachedFlags: string[] | undefined

function readKnownFlags(): string[] {
  if (cachedFlags) return cachedFlags
  const program = parse(fs.readFileSync(DEFAULT_FEATURES_FILE, 'utf8'), { range: false })
  const flags: string[] = []
  for (const statement of program.body) {
    const declaration =
      statement.type === AST_NODE_TYPES.ExportNamedDeclaration ? statement.declaration : statement
    if (declaration?.type !== AST_NODE_TYPES.TSInterfaceDeclaration) continue
    if (declaration.id.name !== 'Features') continue
    for (const member of declaration.body.body) {
      if (member.type === AST_NODE_TYPES.TSPropertySignature && member.key.type === 'Identifier') {
        flags.push(member.key.name)
      }
    }
  }
  cachedFlags = flags
  return flags
}

const stripGutter = (line: string) => line.replace(/^\s*\*\s?/, '')

function isBlank(line: string): boolean {
  return stripGutter(line).trim() === ''
}

function describeEntry(lines: string[]): FeatureEntry | null {
  const match = lines[0]?.match(/^-\s+`([^`]+)`\s*:?\s*(.*)$/)
  if (!match?.[1]) return null
  const description = [match[2] ?? '', ...lines.slice(1)].join(' ').trim()
  return { flag: match[1], lines, description }
}

function parseEntries(bodyLines: string[]): FeatureEntry[] {
  const groups: string[][] = []
  for (const raw of bodyLines) {
    const line = stripGutter(raw)
    if (line.trim() === '') continue
    if (/^-\s/.test(line)) groups.push([line.trimEnd()])
    else groups.at(-1)?.push(line.trim())
  }
  return groups.flatMap(group => describeEntry(group) ?? [])
}

function isPlaceholder(description: string): boolean {
  return description === '' || /^TODO\b/i.test(description)
}

function renderEntry(flag: string): FeatureEntry {
  const line = `- \`${flag}\`: ${PLACEHOLDER}`
  return { flag, lines: [line], description: PLACEHOLDER }
}

interface ParsedComment {
  opening: string
  closing: string
  body: string[]
}

function parseCommentValue(value: string): ParsedComment {
  const lines = value.split('\n')
  if (lines.length === 1) {
    const text = value.replace(/^\*/, '').trim()
    return { opening: '*', closing: ' ', body: text === '' ? [] : [` * ${text}`] }
  }
  return { opening: lines[0] ?? '*', closing: lines.at(-1) ?? ' ', body: lines.slice(1, -1) }
}

interface TagSpan {
  start: number
  end: number
}

function findFeaturesSpan(body: string[]): TagSpan | null {
  const start = body.findIndex(line => getTagName(line) === FEATURES_TAG)
  if (start === -1) return null
  let end = start + 1
  while (end < body.length && getTagName(body[end] ?? '') === null) end++
  while (end > start + 1 && isBlank(body[end - 1] ?? '')) end--
  return { start, end }
}

function gutterFor(body: string[]): string {
  for (const line of body) {
    const indent = line.match(/^(\s+)\*/)?.[1]
    if (indent) return `${indent}*`
  }
  return ' *'
}

function buildBlock(entries: FeatureEntry[], gutter: string): string[] {
  return [
    `${gutter} ${FEATURES_TAG}`,
    ...entries.flatMap(entry => entry.lines.map(line => `${gutter} ${line}`)),
  ]
}

function insertionIndex(body: string[]): number {
  const firstLaterTag = body.findIndex(line => {
    const tag = getTagName(line)
    return tag !== null && !TAGS_BEFORE_FEATURES.includes(tag)
  })
  return firstLaterTag === -1 ? body.length : firstLaterTag
}

function withBlockInserted(body: string[], block: string[], gutter: string): string[] {
  const at = insertionIndex(body)
  const before = body.slice(0, at)
  const after = body.slice(at)
  while (before.length > 0 && isBlank(before.at(-1) ?? '')) before.pop()
  const lead = before.length > 0 ? [gutter] : []
  const trail = after.length > 0 ? [gutter] : []
  return [...before, ...lead, ...block, ...trail, ...after]
}

export default ESLintUtils.RuleCreator.withoutDocs<Options, MessageId>({
  meta: {
    type: 'suggestion',
    fixable: 'code',
    docs: {
      description:
        'Require a @features entry for every useFeature flag a function reads, describing what the flag changes',
    },
    schema: [
      {
        type: 'object',
        properties: { knownFlags: { type: 'array', items: { type: 'string' } } },
        additionalProperties: false,
      },
    ],
    messages: {
      missingFeaturesTag:
        '`{{name}}` reads feature flag(s) {{flags}} but its TSDoc has no @features tag. Add one entry per flag describing what it changes.',
      missingFeatureEntry:
        '`{{name}}` reads feature flag `{{flag}}` but its @features tag has no entry for it.',
      staleFeatureEntry:
        '`{{name}}` has a @features entry for `{{flag}}`, which it no longer reads. Remove the entry.',
      unsortedFeatureEntries: '@features entries on `{{name}}` must be sorted by flag name.',
      placeholderFeatureDescription:
        'Describe what `{{flag}}` changes in `{{name}}` instead of leaving it empty or as a TODO.',
      unknownFeature: '`{{flag}}` is not a key of the `Features` interface.',
    },
  },
  defaultOptions: [{}],

  create(context, [options]) {
    const { sourceCode } = context
    const knownFlags = options?.knownFlags ?? readKnownFlags()
    const usages = new Map<TSESTree.Node, { name: string; flags: Set<string> }>()

    function topLevelDeclaration(node: TSESTree.Node): TSESTree.Node | null {
      let current: TSESTree.Node = node
      while (current.parent && current.parent.type !== AST_NODE_TYPES.Program) {
        current = current.parent
      }
      if (current.parent?.type !== AST_NODE_TYPES.Program) return null
      return current
    }

    function declarationName(node: TSESTree.Node): string {
      const declaration =
        node.type === AST_NODE_TYPES.ExportNamedDeclaration ||
        node.type === AST_NODE_TYPES.ExportDefaultDeclaration
          ? node.declaration
          : node
      if (declaration?.type === AST_NODE_TYPES.FunctionDeclaration)
        return declaration.id?.name ?? 'default'
      if (declaration?.type === AST_NODE_TYPES.VariableDeclaration) {
        const id = declaration.declarations[0]?.id
        if (id?.type === AST_NODE_TYPES.Identifier) return id.name
      }
      return 'this function'
    }

    function checkUsage(node: TSESTree.Node, name: string, flags: Set<string>): void {
      const comment = getTSDocComment(sourceCode, node)
      const used = [...flags].sort()

      for (const flag of used) {
        if (!knownFlags.includes(flag)) {
          context.report({ node, messageId: 'unknownFeature', data: { flag } })
        }
      }
      const documentedFlags = used.filter(flag => knownFlags.includes(flag))

      if (comment === null) {
        context.report({
          node,
          messageId: 'missingFeaturesTag',
          data: { name, flags: used.map(flag => `\`${flag}\``).join(', ') },
          fix: fixer =>
            fixer.insertTextBefore(
              node,
              `/**\n${buildBlock(documentedFlags.map(renderEntry), ' *').join('\n')}\n */\n`,
            ),
        })
        return
      }

      const parsed = parseCommentValue(comment.value)
      const gutter = gutterFor(parsed.body)
      const span = findFeaturesSpan(parsed.body)
      const rebuild = (entries: FeatureEntry[]) => {
        const block = buildBlock(entries, gutter)
        const body = span
          ? [...parsed.body.slice(0, span.start), ...block, ...parsed.body.slice(span.end)]
          : withBlockInserted(parsed.body, block, gutter)
        return `/*${[parsed.opening, ...body, parsed.closing].join('\n')}*/`
      }

      const existing = span ? parseEntries(parsed.body.slice(span.start + 1, span.end)) : []
      const byFlag = new Map(existing.map(entry => [entry.flag, entry]))
      const desired = used
        .flatMap(flag => byFlag.get(flag) ?? (knownFlags.includes(flag) ? renderEntry(flag) : []))
        .sort((a, b) => a.flag.localeCompare(b.flag))
      const fix = (fixer: TSESLint.RuleFixer) => fixer.replaceText(comment, rebuild(desired))

      if (!span) {
        if (documentedFlags.length === 0) return
        context.report({
          node,
          messageId: 'missingFeaturesTag',
          data: { name, flags: used.map(flag => `\`${flag}\``).join(', ') },
          fix,
        })
        return
      }

      for (const flag of documentedFlags) {
        if (!byFlag.has(flag)) {
          context.report({ node, messageId: 'missingFeatureEntry', data: { name, flag }, fix })
        }
      }
      for (const entry of existing) {
        if (!used.includes(entry.flag)) {
          context.report({
            node,
            messageId: 'staleFeatureEntry',
            data: { name, flag: entry.flag },
            fix,
          })
        }
      }
      const keptOrder = existing.filter(entry => used.includes(entry.flag)).map(e => e.flag)
      const sortedOrder = [...keptOrder].sort((a, b) => a.localeCompare(b))
      if (keptOrder.some((flag, index) => flag !== sortedOrder[index])) {
        context.report({ node, messageId: 'unsortedFeatureEntries', data: { name }, fix })
      }
      for (const entry of existing) {
        if (used.includes(entry.flag) && isPlaceholder(entry.description)) {
          context.report({
            node,
            messageId: 'placeholderFeatureDescription',
            data: { name, flag: entry.flag },
          })
        }
      }
    }

    return {
      CallExpression(call) {
        if (call.callee.type !== AST_NODE_TYPES.Identifier || call.callee.name !== 'useFeature') {
          return
        }
        const [argument] = call.arguments
        if (argument?.type !== AST_NODE_TYPES.Literal || typeof argument.value !== 'string') return
        const owner = topLevelDeclaration(call)
        if (!owner) return
        const usage = usages.get(owner) ?? { name: declarationName(owner), flags: new Set() }
        usage.flags.add(argument.value)
        usages.set(owner, usage)
      },
      'Program:exit'() {
        for (const [node, { name, flags }] of usages) checkUsage(node, name, flags)
      },
    }
  },
})

type MessageId =
  | 'missingFeaturesTag'
  | 'missingFeatureEntry'
  | 'staleFeatureEntry'
  | 'unsortedFeatureEntries'
  | 'placeholderFeatureDescription'
  | 'unknownFeature'
