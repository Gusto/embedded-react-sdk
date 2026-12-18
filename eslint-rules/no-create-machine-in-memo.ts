/**
 * Bans building a robot3 machine inside a `useMemo` / `useCallback` callback.
 *
 * `<Flow>` hands its `machine` prop to `react-robot`'s `useMachine`, which keeps the
 * first machine it sees and starts a new interpreter at the initial state whenever
 * the prop's reference changes. A machine built in `useMemo` is rebuilt when any
 * dependency changes identity (an inline `defaultValues` literal, an inline
 * component, an entity reloaded from the API) and whenever React chooses to discard the memo
 * cache, since `useMemo` is a performance hint rather than a guarantee. Each rebuild
 * silently returns the user to the first screen.
 *
 * Build the machine once per mount instead, in a lazy `useState` initializer inside
 * a component that its public wrapper keys by the flow's identity props (see
 * `HistoricalPaymentFlow`).
 *
 * Matches calls to `createMachine` and to any `create<Name>Machine` factory (for
 * example `createStateTaxesMachine`), so a factory that wraps `createMachine` is
 * covered too.
 *
 * @remarks
 * Skips test files: harnesses there build a machine in a specific mid-flow state, and
 * the test alone controls their dependencies.
 */

import { AST_NODE_TYPES, ESLintUtils } from '@typescript-eslint/utils'
import type { TSESTree } from '@typescript-eslint/utils'

const MACHINE_FACTORY = /^create(?:[A-Z]\w*)?Machine$/
const MEMO_HOOKS = new Set(['useMemo', 'useCallback'])
const EXCLUDED_FILE = /\.test\.[cm]?[jt]sx?$/

function calleeName(callee: TSESTree.Expression): string | null {
  if (callee.type === AST_NODE_TYPES.Identifier) return callee.name
  if (
    callee.type === AST_NODE_TYPES.MemberExpression &&
    !callee.computed &&
    callee.property.type === AST_NODE_TYPES.Identifier
  ) {
    return callee.property.name
  }
  return null
}

function isMemoCallback(node: TSESTree.Node): boolean {
  if (
    node.type !== AST_NODE_TYPES.ArrowFunctionExpression &&
    node.type !== AST_NODE_TYPES.FunctionExpression
  ) {
    return false
  }
  const { parent } = node
  if (parent.type !== AST_NODE_TYPES.CallExpression || parent.arguments[0] !== node) return false
  const name = calleeName(parent.callee)
  return name !== null && MEMO_HOOKS.has(name)
}

function memoHookName(node: TSESTree.Node): string | null {
  for (let current: TSESTree.Node | undefined = node.parent; current; current = current.parent) {
    if (isMemoCallback(current) && current.parent.type === AST_NODE_TYPES.CallExpression) {
      return calleeName(current.parent.callee)
    }
  }
  return null
}

export default ESLintUtils.RuleCreator.withoutDocs({
  meta: {
    type: 'problem',
    schema: [],
    docs: {
      description:
        'Build robot3 machines once per mount in a lazy useState initializer, not in useMemo',
    },
    messages: {
      noMachineInMemo:
        "`{{factory}}` is called inside `{{hook}}`, so the machine is rebuilt whenever a dependency changes or React discards the memo, and `Flow` restarts from the first screen. Build it once per mount instead: `const [machine] = useState(() => {{factory}}(...))`, in a component its public wrapper keys by the flow's identity props (see HistoricalPaymentFlow).",
    },
  },

  create(context) {
    if (EXCLUDED_FILE.test(context.filename)) return {}

    return {
      CallExpression(node) {
        const factory = calleeName(node.callee)
        if (factory === null || !MACHINE_FACTORY.test(factory)) return

        const hook = memoHookName(node)
        if (hook === null) return

        context.report({ node, messageId: 'noMachineInMemo', data: { factory, hook } })
      },
    }
  },
})
