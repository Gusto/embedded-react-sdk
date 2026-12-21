// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { Project } from 'ts-morph'
import {
  checkCoverage,
  checkDynamicSites,
  checkInjectedNamespaces,
  dictionaryNamespaceOf,
  extractFileNamespaces,
} from './translationInventory'

const ROOT = '/repo'
const KNOWN = new Set(['Employee.Profile', 'Employee.HomeAddress', 'Employee.BankFormBody'])

function sourceFile(path: string, code: string) {
  const project = new Project({ useInMemoryFileSystem: true })
  return project.createSourceFile(path, code)
}

describe('extractFileNamespaces', () => {
  it('collects literal and array namespaces from every namespace hook', () => {
    const file = sourceFile(
      '/repo/src/components/Employee/Profile/Profile.tsx',
      `
useI18n('Employee.Profile')
useI18n(['Employee.HomeAddress'])
useComponentDictionary('Employee.Profile', props.dictionary)
const { t } = useTranslation('Employee.Profile')
`,
    )

    expect(extractFileNamespaces(file, ROOT, KNOWN)).toEqual({
      namespaces: ['Employee.HomeAddress', 'Employee.Profile'],
      dynamicCalls: [],
      dictionaryCalls: [
        {
          namespace: 'Employee.Profile',
          filePath: '/repo/src/components/Employee/Profile/Profile.tsx',
        },
      ],
    })
  })

  it('collects a known namespace from a namespace property', () => {
    const file = sourceFile(
      '/repo/src/components/Employee/Flow/machine.ts',
      `const crumb = { id: 'profile', namespace: 'Employee.Profile' }
const other = { namespace: 'not-a-namespace' }`,
    )

    expect(extractFileNamespaces(file, ROOT, KNOWN).namespaces).toEqual(['Employee.Profile'])
  })

  it('reports a call with a non-literal namespace as a dynamic site', () => {
    const file = sourceFile(
      '/repo/src/components/Payroll/PayrollFlow/PayrollFlowComponents.tsx',
      `const namespace = config.namespace
useI18n([namespace])`,
    )

    expect(extractFileNamespaces(file, ROOT, KNOWN).dynamicCalls).toEqual([
      { site: 'src/components/Payroll/PayrollFlow/PayrollFlowComponents.tsx#useI18n([namespace])' },
    ])
  })
})

describe('checkDynamicSites', () => {
  const site = 'src/components/Payroll/PayrollFlow/PayrollFlowComponents.tsx#useI18n([namespace])'

  it('accepts a listed dynamic site', () => {
    expect(checkDynamicSites([{ site }], { [site]: ['Employee.Profile'] }, KNOWN)).toEqual([])
  })

  it('fails on an unlisted site and on a listed site that no longer exists', () => {
    const errors = checkDynamicSites(
      [{ site }],
      { 'src/gone.tsx#useI18n(ns)': 'namespace-property' },
      KNOWN,
    )

    expect(errors).toHaveLength(2)
    expect(errors[0]).toContain(site)
    expect(errors[1]).toContain('src/gone.tsx#useI18n(ns)')
  })
})

describe('checkInjectedNamespaces', () => {
  const sharedCall = {
    namespace: 'Employee.BankFormBody',
    filePath: '/repo/src/components/Employee/PaymentMethod/shared/BankFormBody/BankFormBody.tsx',
  }

  it('accepts an injected namespace listed in the set', () => {
    expect(
      checkInjectedNamespaces({
        dictionaryCalls: [sharedCall],
        injected: new Set(['Employee.BankFormBody']),
        publicOwnNamespaces: new Set(),
        root: ROOT,
      }),
    ).toEqual([])
  })

  it('fails on an unlisted injected namespace and on a stale entry', () => {
    const errors = checkInjectedNamespaces({
      dictionaryCalls: [sharedCall],
      injected: new Set(['Employee.FederalTaxesView']),
      publicOwnNamespaces: new Set(),
      root: ROOT,
    })

    expect(errors).toHaveLength(2)
    expect(errors[0]).toContain('"Employee.BankFormBody"')
    expect(errors[1]).toContain('"Employee.FederalTaxesView"')
  })

  it('exempts a namespace that a public block owns', () => {
    expect(
      checkInjectedNamespaces({
        dictionaryCalls: [sharedCall],
        injected: new Set(),
        publicOwnNamespaces: new Set(['Employee.BankFormBody']),
        root: ROOT,
      }),
    ).toEqual([])
  })
})

describe('checkCoverage', () => {
  it('fails on a namespace no public component uses unless it is common or hidden', () => {
    const errors = checkCoverage(
      ['common', 'Employee.Profile', 'Employee.BankFormBody', 'Employee.Unused'],
      new Set(['Employee.Profile']),
      namespace => namespace === 'Employee.BankFormBody',
    )

    expect(errors).toHaveLength(1)
    expect(errors[0]).toContain('"Employee.Unused"')
  })
})

describe('dictionaryNamespaceOf', () => {
  it('reads the namespace from a props interface through an extended interface', () => {
    const project = new Project({ useInMemoryFileSystem: true })
    project.createSourceFile(
      '/src/Profile/types.ts',
      `export interface BaseProps extends BaseComponentInterface<'Employee.Profile'> {}
export interface ProfileProps extends BaseProps { employeeId: string }`,
    )
    project.createSourceFile(
      '/src/Profile/Profile.tsx',
      `import type { ProfileProps } from './types'
export function Profile(props: ProfileProps) { return null }`,
    )
    project.createSourceFile('/src/index.ts', `export { Profile } from './Profile/Profile'`)

    expect(dictionaryNamespaceOf(project, '/src/index.ts', 'Profile')).toBe('Employee.Profile')
  })
})
