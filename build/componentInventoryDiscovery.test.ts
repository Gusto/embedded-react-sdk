// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { Project } from 'ts-morph'
import {
  isInSiblingBlock,
  parseBarrelExports,
  resolveExportEntryFile,
} from './componentInventoryDiscovery'

describe('parseBarrelExports', () => {
  it('returns every value name in a grouped export, keyed by alias, skipping types', () => {
    const content = `
export { HomeAddressCard, HomeAddressEditForm, type HomeAddressCardProps } from '../HomeAddress/management'
export { EmployeeDocuments as Documents } from '../Documents'
/** @deprecated Use DashboardFlow. */
export { Legacy } from '../Legacy'
`
    expect(parseBarrelExports(content)).toEqual([
      {
        componentName: 'HomeAddressCard',
        importPath: '../HomeAddress/management',
        deprecated: false,
      },
      {
        componentName: 'HomeAddressEditForm',
        importPath: '../HomeAddress/management',
        deprecated: false,
      },
      { componentName: 'Documents', importPath: '../Documents', deprecated: false },
      { componentName: 'Legacy', importPath: '../Legacy', deprecated: true },
    ])
  })
})

describe('resolveExportEntryFile', () => {
  it('follows a re-export chain to the file that declares each export', () => {
    const project = new Project({ useInMemoryFileSystem: true })
    project.createSourceFile(
      '/src/HomeAddress/management/HomeAddressCard/HomeAddressCard.tsx',
      'export function HomeAddressCard() { return null }',
    )
    project.createSourceFile(
      '/src/HomeAddress/management/HomeAddressEditForm.tsx',
      'export const HomeAddressEditForm = () => null',
    )
    project.createSourceFile(
      '/src/HomeAddress/management/index.ts',
      `export { HomeAddressCard } from './HomeAddressCard/HomeAddressCard'
export { HomeAddressEditForm } from './HomeAddressEditForm'`,
    )
    project.createSourceFile(
      '/src/exports/employeeManagement.ts',
      `export { HomeAddressCard, HomeAddressEditForm } from '../HomeAddress/management'`,
    )

    expect(
      resolveExportEntryFile(project, '/src/exports/employeeManagement.ts', 'HomeAddressCard'),
    ).toBe('/src/HomeAddress/management/HomeAddressCard/HomeAddressCard.tsx')
    expect(
      resolveExportEntryFile(project, '/src/exports/employeeManagement.ts', 'HomeAddressEditForm'),
    ).toBe('/src/HomeAddress/management/HomeAddressEditForm.tsx')
  })
})

describe('isInSiblingBlock', () => {
  const blockDirs = [
    '/src/Employee/Compensation',
    '/src/Employee/Compensation/management',
    '/src/Company/PaySchedule/management',
    '/src/Company/PaySchedule/management/PayScheduleAssignment',
    '/src/Company/Locations/management',
  ]

  it('stops at a sibling block folder', () => {
    expect(
      isInSiblingBlock(
        '/src/Company/Locations/management/LocationsCard.tsx',
        '/src/Company/PaySchedule/management',
        blockDirs,
      ),
    ).toBe(true)
  })

  it('does not stop at a parent barrel folder of the block', () => {
    expect(
      isInSiblingBlock(
        '/src/Employee/Compensation/shared/useCompensationForm.ts',
        '/src/Employee/Compensation/management',
        blockDirs,
      ),
    ).toBe(false)
  })

  it('does not stop at a block nested inside the block it renders', () => {
    expect(
      isInSiblingBlock(
        '/src/Company/PaySchedule/management/PayScheduleAssignment/PayScheduleAssignment.tsx',
        '/src/Company/PaySchedule/management',
        blockDirs,
      ),
    ).toBe(false)
  })
})
