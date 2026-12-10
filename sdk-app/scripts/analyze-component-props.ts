/* eslint-disable no-console */
/**
 * Static analysis script that inspects SDK component TypeScript interfaces
 * to determine which props each component requires at runtime.
 *
 * It produces the maps consumed by the SDK Dev App's component registry and settings panel:
 *   - ENTITY_REQUIREMENTS: which entity IDs (companyId, employeeId, etc.)
 *     each component needs so the app can pass them from environment/settings
 *   - ADDITIONAL_REQUIRED_PROPS: non-entity required props (e.g. formId, state)
 *     that can't be auto-provisioned and need manual input or a parent flow
 *   - UNSTABLE_FEATURES_VALUES / FEATURES_VALUES / INTERNAL_SETTINGS_VALUES: one entry per key on
 *     the UnstableFeatures / Features / InternalSettings types, so the settings panel's
 *     checkboxes stay in sync without editing sdk-app
 *
 * Standard SDK base props (onEvent, className, dictionary, etc.) are automatically
 * excluded by reading them from BaseComponentInterface / CommonComponentInterface
 * so they don't need to be maintained by hand.
 *
 * Run: npx tsx sdk-app/scripts/analyze-component-props.ts
 */
import { resolve } from 'path'
import { writeFileSync } from 'fs'
import { Project, SyntaxKind, type Type } from 'ts-morph'
import { format, resolveConfig } from 'prettier'

const ROOT = resolve(import.meta.dirname, '../..')
const OUTPUT = resolve(import.meta.dirname, '../src/generated-registry-data.ts')

const ENTITY_ID_PATTERN = /^(company|employee|contractor|payroll|request|paymentGroup)Id$/

const UNSTABLE_FEATURES_PATH = 'src/contexts/UnstableFeaturesProvider/useUnstableFeature.ts'
const FEATURES_PATH = 'src/contexts/FeaturesProvider/useFeature.ts'
const INTERNAL_SETTINGS_PATH = 'src/contexts/InternalSettingsProvider/useInternalSetting.ts'

const NAMESPACES: Record<string, string[]> = {
  CompanyManagement: ['src/components/Company/exports/companyManagement.ts'],
  CompanyOnboarding: ['src/components/Company/exports/companyOnboarding.ts'],
  EmployeeManagement: ['src/components/Employee/exports/employeeManagement.ts'],
  EmployeeOnboarding: ['src/components/Employee/exports/employeeOnboarding.ts'],
  ContractorOnboarding: ['src/components/Contractor/exports/contractorOnboarding.ts'],
  ContractorManagement: ['src/components/Contractor/exports/contractorManagement.ts'],
  Payroll: ['src/components/Payroll/index.ts'],
  InformationRequests: ['src/components/InformationRequests/index.ts'],
  TimeOff: ['src/components/TimeOff/index.ts'],
}

interface ComponentData {
  requiredEntityIds: string[]
  additionalRequiredProps: string[]
}

function getPropertyNames(type: Type, requiredOnly: boolean): string[] {
  const names: string[] = []
  for (const prop of type.getProperties()) {
    if (requiredOnly) {
      const isOptional = prop.getDeclarations().some(d => {
        if (d.isKind(SyntaxKind.PropertySignature)) {
          return d.hasQuestionToken()
        }
        return false
      })
      if (isOptional) continue
    }
    names.push(prop.getName())
  }
  return names
}

function extractBaseProps(project: Project): Set<string> {
  const basePath = resolve(ROOT, 'src/components/Base/Base.tsx')
  const sourceFile = project.addSourceFileAtPath(basePath)

  const baseProps = new Set<string>()

  for (const iface of sourceFile.getInterfaces()) {
    const name = iface.getName()
    if (name === 'CommonComponentInterface' || name === 'BaseComponentInterface') {
      const type = iface.getType()
      for (const propName of getPropertyNames(type, false)) {
        baseProps.add(propName)
      }
    }
  }

  return baseProps
}

function extractFeatureFlagKeys(project: Project, path: string, interfaceName: string): string[] {
  const sourceFile = project.addSourceFileAtPath(resolve(ROOT, path))
  const iface = sourceFile.getInterfaceOrThrow(interfaceName)
  return getPropertyNames(iface.getType(), false).sort()
}

function analyzeComponents(): Record<string, ComponentData> {
  const project = new Project({
    tsConfigFilePath: resolve(ROOT, 'tsconfig.json'),
    skipAddingFilesFromTsConfig: true,
  })

  const baseProps = extractBaseProps(project)
  console.log(`  Base props (auto-detected, excluded): ${[...baseProps].sort().join(', ')}`)

  const results: Record<string, ComponentData> = {}

  for (const [namespace, indexPaths] of Object.entries(NAMESPACES)) {
    for (const indexPath of indexPaths) {
      const fullPath = resolve(ROOT, indexPath)
      const sourceFile = project.addSourceFileAtPath(fullPath)

      for (const exportDecl of sourceFile.getExportDeclarations()) {
        for (const namedExport of exportDecl.getNamedExports()) {
          const name = namedExport.getAliasNode()?.getText() ?? namedExport.getName()
          const key = `${namespace}.${name}`

          const symbol = namedExport.getNameNode().getSymbol()
          if (!symbol) continue

          const aliasedSymbol = symbol.getAliasedSymbol()
          const targetSymbol = aliasedSymbol || symbol

          const declarations = targetSymbol.getDeclarations()
          const funcDecl = declarations.find(
            d =>
              d.isKind(SyntaxKind.FunctionDeclaration) || d.isKind(SyntaxKind.VariableDeclaration),
          )

          if (!funcDecl) continue

          let propsType: Type | undefined

          if (funcDecl.isKind(SyntaxKind.FunctionDeclaration)) {
            const params = funcDecl.getParameters()
            if (params.length > 0) {
              propsType = params[0].getType()
            }
          } else if (funcDecl.isKind(SyntaxKind.VariableDeclaration)) {
            const initializer = funcDecl.getInitializer()
            if (
              initializer &&
              (initializer.isKind(SyntaxKind.ArrowFunction) ||
                initializer.isKind(SyntaxKind.FunctionExpression))
            ) {
              const params = initializer.getParameters()
              if (params.length > 0) {
                propsType = params[0].getType()
              }
            }
          }

          if (!propsType) continue

          const allRequired = getPropertyNames(propsType, true)
          const entityIds: string[] = []
          const additionalProps: string[] = []

          for (const prop of allRequired) {
            if (baseProps.has(prop)) continue
            if (ENTITY_ID_PATTERN.test(prop)) {
              entityIds.push(prop)
            } else {
              additionalProps.push(prop)
            }
          }

          results[key] = {
            requiredEntityIds: entityIds.length > 0 ? entityIds : ['companyId'],
            additionalRequiredProps: additionalProps,
          }
        }
      }
    }
  }

  return results
}

async function generate() {
  console.log('Analyzing component interfaces...\n')

  const results = analyzeComponents()
  const sortedKeys = Object.keys(results).sort()

  const unstableFeaturesProject = new Project({
    tsConfigFilePath: resolve(ROOT, 'tsconfig.json'),
    skipAddingFilesFromTsConfig: true,
  })
  const unstableFeatureKeys = extractFeatureFlagKeys(
    unstableFeaturesProject,
    UNSTABLE_FEATURES_PATH,
    'UnstableFeatures',
  )
  const featureKeys = extractFeatureFlagKeys(unstableFeaturesProject, FEATURES_PATH, 'Features')
  const internalSettingKeys = extractFeatureFlagKeys(
    unstableFeaturesProject,
    INTERNAL_SETTINGS_PATH,
    'InternalSettings',
  )

  const scriptPath = 'sdk-app/scripts/analyze-component-props.ts'
  let output = `// Auto-generated by ${scriptPath}\n`
  output += `// Run: npx tsx ${scriptPath}\n\n`
  output += `import type { UnstableFeatures } from '@/contexts/UnstableFeaturesProvider/useUnstableFeature'\n`
  output += `import type { Features } from '@/contexts/FeaturesProvider/useFeature'\n`
  output += `import type { InternalSettings } from '@/contexts/InternalSettingsProvider/useInternalSetting'\n\n`

  const toArrayLiteral = (arr: string[]) => `[${arr.map(s => `'${s}'`).join(', ')}]`

  output += `export const ENTITY_REQUIREMENTS: Record<string, string[]> = {\n`
  for (const key of sortedKeys) {
    output += `  '${key}': ${toArrayLiteral(results[key].requiredEntityIds)},\n`
  }
  output += `}\n\n`

  output += `export const ADDITIONAL_REQUIRED_PROPS: Record<string, string[]> = {\n`
  for (const key of sortedKeys) {
    const props = results[key].additionalRequiredProps
    if (props.length > 0) {
      output += `  '${key}': ${toArrayLiteral(props)},\n`
    }
  }
  output += `}\n\n`

  output += `export const UNSTABLE_FEATURES_VALUES: Required<UnstableFeatures> = {\n`
  for (const key of unstableFeatureKeys) {
    output += `  ${key}: false,\n`
  }
  output += `}\n\n`

  output += `export const FEATURES_VALUES: Required<Features> = {\n`
  for (const key of featureKeys) {
    output += `  ${key}: true,\n`
  }
  output += `}\n\n`

  output += `export const INTERNAL_SETTINGS_VALUES: Required<InternalSettings> = {\n`
  for (const key of internalSettingKeys) {
    output += `  ${key}: false,\n`
  }
  output += `}\n`

  // Format with the repo's Prettier config before writing — otherwise this
  // hand-built output (single-line arrays) diffs against the previously
  // committed, Prettier-formatted file every time this script re-runs, even
  // when the underlying component data hasn't changed.
  const prettierConfig = await resolveConfig(OUTPUT)
  output = await format(output, { ...prettierConfig, filepath: OUTPUT })

  writeFileSync(OUTPUT, output)
  console.log(`\nGenerated: ${OUTPUT}`)
  console.log(`  ${sortedKeys.length} components analyzed`)
  console.log(
    `  ${unstableFeatureKeys.length} unstable feature(s): ${unstableFeatureKeys.join(', ')}`,
  )
  console.log(`  ${featureKeys.length} feature(s): ${featureKeys.join(', ')}`)
  console.log(
    `  ${internalSettingKeys.length} internal setting(s): ${internalSettingKeys.join(', ')}`,
  )

  const withAdditional = sortedKeys.filter(k => results[k].additionalRequiredProps.length > 0)
  if (withAdditional.length > 0) {
    console.log(`  ${withAdditional.length} with additional required props:`)
    for (const key of withAdditional) {
      console.log(`    ${key}: ${results[key].additionalRequiredProps.join(', ')}`)
    }
  }
}

await generate()
