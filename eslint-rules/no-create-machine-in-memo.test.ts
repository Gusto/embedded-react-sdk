import { describe, it } from 'vitest'
import { RuleTester } from '@typescript-eslint/rule-tester'
import parser from '@typescript-eslint/parser'
import rule from './no-create-machine-in-memo'

RuleTester.describe = describe
RuleTester.it = it

const ruleTester = new RuleTester({
  languageOptions: {
    parser,
    parserOptions: { sourceType: 'module' },
  },
})

ruleTester.run('no-create-machine-in-memo', rule, {
  valid: [
    // The sanctioned pattern: built once per mount in a lazy useState initializer
    `function Flow() { const [machine] = useState(() => createMachine('index', states, ctx)) }`,
    // A factory wrapping createMachine is fine in a lazy useState initializer too
    `function Flow() { const [machine] = useState(() => createStateTaxesMachine(List, { companyId })) }`,
    // useMemo for something that is not a machine
    `function Flow() { const rows = useMemo(() => items.map(toRow), [items]) }`,
    // A machine created at module scope
    `const machine = createMachine('index', states)`,
    // Not a machine factory: the name has to be createMachine or create<Name>Machine
    `function Flow() { const value = useMemo(() => createMachineryReport(), []) }`,
    // The memo callback only reads an already-built machine
    `function Flow() { const [machine] = useState(() => createMachine('a', s)); const label = useMemo(() => machine.current, [machine]) }`,
    // Test harnesses may start a machine mid-flow; only the test controls their deps
    {
      code: `function Harness() { const machine = useMemo(() => createMachine('execution', states), []) }`,
      filename: 'src/components/Foo/Foo.test.tsx',
    },
  ],
  invalid: [
    {
      code: `function Flow() { const machine = useMemo(() => createMachine('index', states, ctx), [id]) }`,
      errors: [
        { messageId: 'noMachineInMemo', data: { factory: 'createMachine', hook: 'useMemo' } },
      ],
    },
    // Block-bodied callback
    {
      code: `function Flow() { const machine = useMemo(() => { const initial = pick(); return createMachine(initial, states) }, [id]) }`,
      errors: [{ messageId: 'noMachineInMemo' }],
    },
    // function expression callback
    {
      code: `function Flow() { const machine = useMemo(function () { return createMachine('a', s) }, []) }`,
      errors: [{ messageId: 'noMachineInMemo' }],
    },
    // Namespaced hook
    {
      code: `function Flow() { const machine = React.useMemo(() => createMachine('a', s), []) }`,
      errors: [
        { messageId: 'noMachineInMemo', data: { factory: 'createMachine', hook: 'useMemo' } },
      ],
    },
    // A create<Name>Machine factory
    {
      code: `function Flow() { const machine = useMemo(() => createStateTaxesMachine(List, { companyId }), [companyId]) }`,
      errors: [
        {
          messageId: 'noMachineInMemo',
          data: { factory: 'createStateTaxesMachine', hook: 'useMemo' },
        },
      ],
    },
    // useCallback is just as unstable a home for a machine
    {
      code: `function Flow() { const build = useCallback(() => createMachine('a', s), []) }`,
      errors: [
        { messageId: 'noMachineInMemo', data: { factory: 'createMachine', hook: 'useCallback' } },
      ],
    },
  ],
})
