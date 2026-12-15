/**
 * Keeps `@feature` tags in sync with the `Features` flags a function depends on.
 *
 * Tag format, one group per flag, sorted by flag name:
 *
 *     @feature employeeSelfOnboarding
 *     @featureOn employeeSelfOnboarding What changes when the flag is on.
 *     @featureOff employeeSelfOnboarding What changes when the flag is off.
 *
 * A function depends on a flag when it calls `useFeature('<flag>')` or references an internal
 * (not `@public`/`@beta`/`@alpha`) declaration that already carries `@feature <flag>`.
 *
 * - Internal functions only need `@feature <flag>`. It marks them as carrying the flag so the
 *   public symbols that use them can find it with one hop.
 * - Public, beta, and alpha functions also need `@featureOn` and/or `@featureOff`; the autofix
 *   scaffolds both with a `TODO: describe` placeholder. Placeholder text is not reported; it
 *   shows up as-is in the generated docs until someone writes the behavior.
 * - A public function may declare a flag the rule cannot trace (for example a component wired
 *   through a state machine). Those tags are kept as long as the flag is a key of `Features`.
 *
 * Reports a missing tag, a stale tag on an internal function, unsorted tags, and a flag that is
 * not a key of `Features`. Everything except the last is auto-fixable. References are resolved
 * with type information, and ESLint's cache does not track imported files, so run this rule
 * uncached in CI.
 */

import fs from 'node:fs'
import path from 'node:path'
import { parse } from '@typescript-eslint/typescript-estree'
import { AST_NODE_TYPES, ESLintUtils } from '@typescript-eslint/utils'
import type { TSESLint, TSESTree } from '@typescript-eslint/utils'
import ts from 'typescript'
import { FEATURE_TAGS, getTagName, getTSDocComment } from './utils'

const FEATURE = '@feature'
const FEATURE_ON = '@featureOn'
const FEATURE_OFF = '@featureOff'
const PLACEHOLDER = 'TODO: describe'
const PUBLIC_TAGS = ['@public', '@beta', '@alpha']
const TAGS_BEFORE_FEATURES = ['@remarks', '@events', '@components']
const TAG_SLOTS = [FEATURE, FEATURE_ON, FEATURE_OFF]
const REFERENCE_NAME = /^(?:[A-Z]|use[A-Z])/
const DEFAULT_FEATURES_FILE = path.resolve(
  import.meta.dirname,
  '../src/contexts/FeaturesProvider/useFeature.ts',
)

type Options = [{ knownFlags?: string[] }?]

type MessageId =
  | 'missingFeatureTag'
  | 'missingFeatureBehavior'
  | 'staleFeatureTag'
  | 'unsortedFeatureTags'
  | 'unknownFeature'

/** One `@feature*` tag with the comment gutter removed; the first line starts with the tag. */
interface FeatureTag {
  tag: string
  flag: string
  lines: string[]
  start: number
  end: number
}

type FlagTags = Partial<Record<string, FeatureTag>>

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
const isBlank = (line: string) => stripGutter(line).trim() === ''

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

function parseFeatureTags(body: string[]): FeatureTag[] {
  const tags: FeatureTag[] = []
  let current: FeatureTag | null = null
  body.forEach((raw, index) => {
    const tag = getTagName(raw)
    if (tag !== null) {
      current = null
      if (!FEATURE_TAGS.includes(tag)) return
      const line = stripGutter(raw).trimEnd()
      const flag = line.match(/^@\w+\s+(\S+)/)?.[1]
      if (!flag) return
      current = { tag, flag, lines: [line], start: index, end: index + 1 }
      tags.push(current)
      return
    }
    if (current) {
      current.lines.push(stripGutter(raw).trimEnd())
      current.end = index + 1
    }
  })
  return tags.map(tag => {
    while (tag.lines.length > 1 && tag.lines.at(-1)?.trim() === '') {
      tag.lines.pop()
      tag.end--
    }
    return tag
  })
}

function groupByFlag(tags: FeatureTag[]): Map<string, FlagTags> {
  const groups = new Map<string, FlagTags>()
  for (const tag of tags) {
    const group = groups.get(tag.flag) ?? {}
    group[tag.tag] ??= tag
    groups.set(tag.flag, group)
  }
  return groups
}

function gutterFor(body: string[]): string {
  for (const line of body) {
    const indent = line.match(/^(\s+)\*/)?.[1]
    if (indent) return `${indent}*`
  }
  return ' *'
}

function collapseBlanks(lines: string[], gutter: string): string[] {
  const result: string[] = []
  for (const line of lines) {
    if (isBlank(line) && (result.length === 0 || isBlank(result.at(-1) ?? ''))) continue
    result.push(isBlank(line) ? gutter : line)
  }
  while (result.length > 0 && isBlank(result.at(-1) ?? '')) result.pop()
  return result
}

function insertionIndex(body: string[]): number {
  const firstLaterTag = body.findIndex(line => {
    const tag = getTagName(line)
    return tag !== null && !TAGS_BEFORE_FEATURES.includes(tag)
  })
  return firstLaterTag === -1 ? body.length : firstLaterTag
}

function renderGroups(
  flags: string[],
  groups: Map<string, FlagTags>,
  needsBehavior: (flag: string) => boolean,
): string[] {
  return flags.flatMap(flag => {
    const group = groups.get(flag) ?? {}
    const hasBehavior = Boolean(group[FEATURE_ON] ?? group[FEATURE_OFF])
    const scaffold = needsBehavior(flag) && !hasBehavior
    return TAG_SLOTS.flatMap(slot => {
      const existing = group[slot]
      if (existing) return existing.lines
      if (slot === FEATURE) return [`${FEATURE} ${flag}`]
      return scaffold ? [`${slot} ${flag} ${PLACEHOLDER}`] : []
    })
  })
}

function rebuildBody(body: string[], existing: FeatureTag[], block: string[], gutter: string) {
  const guttered = block.map(line => `${gutter} ${line}`)
  if (existing.length === 0) {
    if (guttered.length === 0) return body
    const at = insertionIndex(body)
    const before = body.slice(0, at)
    const after = body.slice(at)
    while (before.length > 0 && isBlank(before.at(-1) ?? '')) before.pop()
    return [
      ...before,
      ...(before.length > 0 ? [gutter] : []),
      ...guttered,
      ...(after.length > 0 ? [gutter] : []),
      ...after,
    ]
  }
  const removed = new Set(existing.flatMap(tag => range(tag.start, tag.end)))
  const first = existing[0]?.start ?? 0
  const rebuilt = body.flatMap((line, index) => {
    if (index === first) return guttered
    return removed.has(index) ? [] : [line]
  })
  return collapseBlanks(rebuilt, gutter)
}

function range(start: number, end: number): number[] {
  return Array.from({ length: end - start }, (_, offset) => start + offset)
}

interface Usage {
  name: string
  own: Set<string>
  inherited: Set<string>
}

export default ESLintUtils.RuleCreator.withoutDocs<Options, MessageId>({
  meta: {
    type: 'suggestion',
    fixable: 'code',
    docs: {
      description:
        'Require @feature tags for the Features flags a function depends on, with @featureOn/@featureOff on public symbols',
    },
    schema: [
      {
        type: 'object',
        properties: { knownFlags: { type: 'array', items: { type: 'string' } } },
        additionalProperties: false,
      },
    ],
    messages: {
      missingFeatureTag:
        '`{{name}}` depends on feature flag(s) {{flags}} but its TSDoc has no matching @feature tag.',
      missingFeatureBehavior:
        '`{{name}}` is public and depends on feature flag `{{flag}}`; add @featureOn and/or @featureOff describing what the flag changes.',
      staleFeatureTag:
        '`{{name}}` has a @feature tag for `{{flag}}`, which it no longer depends on. Remove the tags for it.',
      unsortedFeatureTags:
        '@feature tags on `{{name}}` must be sorted by flag name, each flag as @feature, @featureOn, @featureOff.',
      unknownFeature: '`{{flag}}` is not a key of the `Features` interface.',
    },
  },
  defaultOptions: [{}],

  create(context, [options]) {
    const { sourceCode } = context
    const knownFlags = options?.knownFlags ?? readKnownFlags()
    const services = ESLintUtils.getParserServices(context, true)
    const checker = services.program?.getTypeChecker()
    const usages = new Map<TSESTree.Node, Usage>()

    function topLevelDeclaration(node: TSESTree.Node): TSESTree.Node | null {
      let current: TSESTree.Node = node
      while (current.parent && current.parent.type !== AST_NODE_TYPES.Program) {
        current = current.parent
      }
      if (current.parent?.type !== AST_NODE_TYPES.Program) return null
      const declaration =
        current.type === AST_NODE_TYPES.ExportNamedDeclaration ||
        current.type === AST_NODE_TYPES.ExportDefaultDeclaration
          ? current.declaration
          : current
      const isFunctionLike =
        declaration?.type === AST_NODE_TYPES.FunctionDeclaration ||
        declaration?.type === AST_NODE_TYPES.VariableDeclaration
      return isFunctionLike ? current : null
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

    function usageFor(owner: TSESTree.Node): Usage {
      const existing = usages.get(owner)
      if (existing) return existing
      const usage: Usage = { name: declarationName(owner), own: new Set(), inherited: new Set() }
      usages.set(owner, usage)
      return usage
    }

    function internalFlagsOf(identifier: TSESTree.Node, owner: TSESTree.Node): string[] {
      if (!checker) return []
      const tsNode = services.esTreeNodeToTSNodeMap.get(identifier)
      const ownerTsNode = services.esTreeNodeToTSNodeMap.get(owner)
      let symbol = checker.getSymbolAtLocation(tsNode)
      if (symbol && symbol.flags & ts.SymbolFlags.Alias) symbol = checker.getAliasedSymbol(symbol)
      return (symbol?.declarations ?? []).flatMap(declaration => {
        const insideOwner =
          declaration.getSourceFile() === ownerTsNode.getSourceFile() &&
          declaration.pos >= ownerTsNode.pos &&
          declaration.end <= ownerTsNode.end
        if (insideOwner) return []
        const tags = ts.getJSDocTags(declaration)
        const isPublic = tags.some(tag => PUBLIC_TAGS.includes(`@${tag.tagName.text}`))
        if (isPublic) return []
        return tags.flatMap(tag => {
          if (tag.tagName.text !== 'feature') return []
          const flag = ts.getTextOfJSDocComment(tag.comment)?.trim().split(/\s+/)[0]
          return flag ? [flag] : []
        })
      })
    }

    function trackReference(node: TSESTree.Identifier | TSESTree.JSXIdentifier): void {
      if (!REFERENCE_NAME.test(node.name)) return
      const owner = topLevelDeclaration(node)
      if (!owner) return
      const flags = internalFlagsOf(node, owner)
      if (flags.length === 0) return
      const usage = usageFor(owner)
      for (const flag of flags) usage.inherited.add(flag)
    }

    function checkUsage(node: TSESTree.Node, usage: Usage): void {
      const { name } = usage
      const comment = getTSDocComment(sourceCode, node)
      const used = [...new Set([...usage.own, ...usage.inherited])].sort()
      const flagList = used.map(flag => `\`${flag}\``).join(', ')

      for (const flag of usage.own) {
        if (!knownFlags.includes(flag)) {
          context.report({ node, messageId: 'unknownFeature', data: { flag } })
        }
      }
      const documented = used.filter(flag => knownFlags.includes(flag))

      const parsed = comment ? parseCommentValue(comment.value) : null
      const isPublic = Boolean(
        parsed?.body.some(line => PUBLIC_TAGS.includes(getTagName(line) ?? '')),
      )
      const existing = parsed ? parseFeatureTags(parsed.body) : []
      const groups = groupByFlag(existing)

      const kept = [...groups.keys()].filter(flag => {
        if (!knownFlags.includes(flag)) return false
        return used.includes(flag) || isPublic
      })
      const desired = [...new Set([...documented, ...kept])].sort((a, b) => a.localeCompare(b))
      const needsBehavior = (flag: string) => isPublic && used.includes(flag)

      const fix = (fixer: TSESLint.RuleFixer) => {
        const block = renderGroups(desired, groups, needsBehavior)
        if (!comment || !parsed) {
          const lines = block.map(line => ` * ${line}`).join('\n')
          return fixer.insertTextBefore(node, `/**\n${lines}\n */\n`)
        }
        const gutter = gutterFor(parsed.body)
        const body = rebuildBody(parsed.body, existing, block, gutter)
        return fixer.replaceText(
          comment,
          `/*${[parsed.opening, ...body, parsed.closing].join('\n')}*/`,
        )
      }

      if (!comment || existing.length === 0) {
        if (documented.length === 0) return
        context.report({
          node,
          messageId: 'missingFeatureTag',
          data: { name, flags: flagList },
          fix,
        })
        return
      }

      for (const flag of documented) {
        const group = groups.get(flag)
        if (!group?.[FEATURE]) {
          context.report({
            node,
            messageId: 'missingFeatureTag',
            data: { name, flags: `\`${flag}\`` },
            fix,
          })
        } else if (needsBehavior(flag) && !group[FEATURE_ON] && !group[FEATURE_OFF]) {
          context.report({ node, messageId: 'missingFeatureBehavior', data: { name, flag }, fix })
        }
      }
      if (!isPublic) {
        for (const flag of groups.keys()) {
          if (!used.includes(flag)) {
            context.report({ node, messageId: 'staleFeatureTag', data: { name, flag }, fix })
          }
        }
      }
      const keptTags = existing.filter(tag => kept.includes(tag.flag))
      const sortedTags = [...keptTags].sort(
        (a, b) =>
          a.flag.localeCompare(b.flag) || TAG_SLOTS.indexOf(a.tag) - TAG_SLOTS.indexOf(b.tag),
      )
      if (keptTags.some((tag, index) => tag !== sortedTags[index])) {
        context.report({ node, messageId: 'unsortedFeatureTags', data: { name }, fix })
      }
    }

    function checkDeclaredFlags(statement: TSESTree.Node): void {
      const owner = topLevelDeclaration(statement)
      const comment = owner ? getTSDocComment(sourceCode, owner) : null
      if (!owner || !comment) return
      const alreadyReported = usages.get(owner)?.own ?? new Set<string>()
      const declared = new Set(
        parseFeatureTags(parseCommentValue(comment.value).body).map(t => t.flag),
      )
      for (const flag of declared) {
        if (!knownFlags.includes(flag) && !alreadyReported.has(flag)) {
          context.report({ node: owner, messageId: 'unknownFeature', data: { flag } })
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
        if (owner) usageFor(owner).own.add(argument.value)
      },
      Identifier: trackReference,
      JSXIdentifier: trackReference,
      'Program:exit'() {
        for (const [node, usage] of usages) checkUsage(node, usage)
        for (const statement of sourceCode.ast.body) checkDeclaredFlags(statement)
      },
    }
  },
})
