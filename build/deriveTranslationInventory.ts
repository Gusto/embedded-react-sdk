import { readFileSync, readdirSync, writeFileSync, mkdirSync, existsSync, rmSync } from 'fs'
import { basename, dirname, join, relative } from 'path'
import { spawnSync } from 'child_process'
import {
  type BlockMapping,
  COMPONENTS_DIR,
  ROOT,
  SRC_DIR,
  createComponentProject,
  deriveFlowBlocks,
  discoverBlocks,
  discoverFlows,
  walkComponentFiles,
  walkDir,
} from './componentInventoryDiscovery'
import {
  DEFAULT_NAMESPACE,
  checkCoverage,
  checkDynamicSites,
  checkInjectedNamespaces,
  collectNamespaces,
  dictionaryNamespaceOf,
  type DynamicNamespaceValues,
} from './translationInventory'
import { INJECTED_NAMESPACES, isInternalNamespace } from './interface.js'

const EN_DIR = join(SRC_DIR, 'i18n/en')
const COMMON_DIR = join(COMPONENTS_DIR, 'Common')
const JSON_OUTPUT_PATH = join(ROOT, 'docs/guides/translation-inventory.json')

const isVerifyMode = process.argv.includes('--verify')

/**
 * Namespace hook calls that take a non-literal namespace, keyed
 * `<repo-relative path>#<call text without whitespace>`, with the namespaces each can load.
 * The derive fails on any other non-literal call.
 */
const DYNAMIC_NAMESPACE_SITES: Record<string, DynamicNamespaceValues> = {
  'src/components/Common/FlowBreadcrumbs/FlowBreadcrumbs.tsx#useI18n(namespaces)':
    'namespace-property',
  'src/components/Flow/FlowHeader.tsx#useTranslation(back?.namespace)': 'namespace-property',
  'src/components/Payroll/PayrollFlow/PayrollFlowComponents.tsx#useI18n([namespace])':
    'namespace-property',
  'src/components/Payroll/PayrollFlow/PayrollFlowComponents.tsx#useTranslation(namespace)':
    'namespace-property',
}

interface BlockTranslations {
  /** Namespace the block's own `dictionary` prop covers, or null when it has none. */
  own: string | null
  /** Every namespace the block renders, its own included. */
  rendered: string[]
}

interface FlowScreen {
  /** Block key, or the flow's own key for text the flow renders around its screens. */
  block: string
  namespaces: string[]
}

interface FlowTranslations {
  screens: FlowScreen[]
  nestedFlows: string[]
}

interface TranslationInventory {
  blocks: Record<string, BlockTranslations>
  flows: Record<string, FlowTranslations>
  /** Each advertised namespace mapped to the blocks and flows that render it. */
  namespaces: Record<string, string[]>
}

function readNamespaces(): string[] {
  return readdirSync(EN_DIR)
    .filter(file => file.endsWith('.json'))
    .map(file => basename(file, '.json'))
    .sort()
}

function isHidden(namespace: string): boolean {
  return isInternalNamespace(namespace) || INJECTED_NAMESPACES.has(namespace)
}

function isAdvertised(namespace: string): boolean {
  return namespace !== DEFAULT_NAMESPACE && !isHidden(namespace)
}

function sortedRecord<T>(record: Record<string, T>): Record<string, T> {
  return Object.fromEntries(Object.entries(record).sort(([a], [b]) => a.localeCompare(b)))
}

/**
 * Component names a flow's files import by name, with any `Contextual` suffix removed. Flows
 * mount their screens through `<Block>Contextual` wrappers, so the wrapper name identifies the
 * block it renders.
 */
function importedComponentNames(flowDir: string): Set<string> {
  const names = new Set<string>()
  const importPattern = /import\s+\{([^}]+)\}\s+from\s+['"][^'"]+['"]/g
  for (const filePath of walkDir(flowDir)) {
    for (const [_fullMatch, nameList] of readFileSync(filePath, 'utf-8').matchAll(importPattern)) {
      for (const rawName of nameList.split(',')) {
        const name =
          rawName
            .trim()
            .split(/\s+as\s+/)[0]
            ?.trim() ?? ''
        if (!name || name.startsWith('type ')) continue
        names.add(name.replace(/Contextual$/, ''))
      }
    }
  }
  return names
}

/**
 * Blocks a flow mounts through `<Block>Contextual` wrappers imported from another folder, which
 * {@link deriveFlowBlocks} can't match by name. A name shared across namespaces resolves to the
 * flow's own namespace.
 */
function contextualBlocks(
  imported: Set<string>,
  blockMappings: BlockMapping[],
  flowNames: Set<string>,
  flowNamespace: string,
): string[] {
  const found: string[] = []
  for (const name of imported) {
    const candidates = blockMappings.filter(
      block => block.exportName === name && !flowNames.has(block.blockName),
    )
    const preferred = candidates.filter(block => block.blockName.startsWith(flowNamespace + '.'))
    const match = preferred.length === 1 ? preferred : candidates.length === 1 ? candidates : []
    found.push(...match.map(block => block.blockName))
  }
  return found
}

function deriveInventory(): TranslationInventory {
  const errors: string[] = []
  const allNamespaces = readNamespaces()
  const knownNamespaces = new Set(allNamespaces)
  const project = createComponentProject()
  const { blocks: blockMappings } = discoverBlocks()
  const allBlockDirs = new Set(blockMappings.map(m => m.componentDir))
  const blocksPerDir = new Map<string, number>()
  for (const { componentDir } of blockMappings) {
    blocksPerDir.set(componentDir, (blocksPerDir.get(componentDir) ?? 0) + 1)
  }

  const flowMappings = discoverFlows()
  const flowNames = new Set(flowMappings.map(flow => flow.flowName))
  const renderedByKey = new Map<string, string[]>()
  const blocks: Record<string, BlockTranslations> = {}
  const publicOwnNamespaces = new Set<string>()

  for (const { blockName, componentDir, entryFile, barrelPath, exportName } of blockMappings) {
    const sharesDirectory = (blocksPerDir.get(componentDir) ?? 0) > 1
    if (sharesDirectory && !entryFile) {
      throw new Error(
        `Could not resolve the declaring file for ${blockName}. It shares ` +
          `${relative(ROOT, componentDir)} with other exports. Export it as a function or const declaration.`,
      )
    }
    const startFiles = entryFile ? [entryFile] : walkDir(componentDir)
    const files = walkComponentFiles(project, startFiles, componentDir, allBlockDirs, {
      followComponentImport: targetPath =>
        targetPath.startsWith(componentDir + '/') ||
        targetPath.startsWith(COMMON_DIR + '/') ||
        targetPath.includes('/shared/'),
    })
    const found = collectNamespaces(project, files, ROOT, knownNamespaces)
    const rendered = found.namespaces.filter(isAdvertised)
    renderedByKey.set(blockName, rendered)
    if (flowNames.has(blockName)) continue

    const own = dictionaryNamespaceOf(project, barrelPath, exportName)
    if (own) publicOwnNamespaces.add(own)
    blocks[blockName] = { own: own && isAdvertised(own) ? own : null, rendered }
  }

  const flows: Record<string, FlowTranslations> = {}
  const importedByFlow = new Map<string, Set<string>>()
  for (const { flowName, flowDir } of flowMappings) {
    const flowNamespace = flowName.split('.')[0] ?? ''
    const imported = importedComponentNames(flowDir)
    importedByFlow.set(flowName, imported)
    const derived = deriveFlowBlocks(flowDir, blockMappings, flowNamespace).filter(
      name => name !== flowName,
    )
    const nestedFlows = derived.filter(name => flowNames.has(name))
    const screenBlocks = new Set(derived.filter(name => !flowNames.has(name)))
    for (const name of contextualBlocks(imported, blockMappings, flowNames, flowNamespace)) {
      screenBlocks.add(name)
    }
    const screens: FlowScreen[] = [...screenBlocks]
      .sort()
      .map(name => ({ block: name, namespaces: renderedByKey.get(name) ?? [] }))
      .filter(screen => screen.namespaces.length > 0)
    const onScreens = new Set(screens.flatMap(screen => screen.namespaces))
    const flowChrome = (renderedByKey.get(flowName) ?? []).filter(ns => !onScreens.has(ns))
    if (flowChrome.length > 0) screens.unshift({ block: flowName, namespaces: flowChrome })
    flows[flowName] = {
      screens,
      nestedFlows,
    }
  }

  // Two flows can list each other when one mounts screens through wrappers in the other's
  // folder (PayrollExecutionFlow uses PayrollFlow's wrappers). Keep only the direction where the
  // outer flow imports the nested flow by name.
  for (const [flowName, entry] of Object.entries(flows)) {
    entry.nestedFlows = entry.nestedFlows.filter(nested => {
      const isCycle = flows[nested]?.nestedFlows.includes(flowName) ?? false
      return !isCycle || importedByFlow.get(flowName)?.has(nested.split('.').pop() ?? '') === true
    })
  }

  const usedBy = new Map<string, Set<string>>()
  const addUse = (namespace: string, key: string) => {
    const users = usedBy.get(namespace) ?? new Set<string>()
    users.add(key)
    usedBy.set(namespace, users)
  }
  for (const [blockName, entry] of Object.entries(blocks)) {
    for (const namespace of entry.rendered) addUse(namespace, blockName)
  }
  for (const [flowName, entry] of Object.entries(flows)) {
    for (const screen of entry.screens) {
      if (screen.block === flowName)
        for (const namespace of screen.namespaces) addUse(namespace, flowName)
    }
  }

  const everyFile = collectNamespaces(project, walkDir(SRC_DIR), ROOT, knownNamespaces)
  errors.push(
    ...checkDynamicSites(everyFile.dynamicCalls, DYNAMIC_NAMESPACE_SITES, knownNamespaces),
    ...checkInjectedNamespaces({
      dictionaryCalls: everyFile.dictionaryCalls,
      injected: INJECTED_NAMESPACES,
      publicOwnNamespaces,
      root: ROOT,
    }),
    ...checkCoverage(allNamespaces, new Set(usedBy.keys()), isHidden),
  )
  if (errors.length > 0) {
    for (const error of errors) console.error(`ERROR: ${error}`)
    process.exit(1)
  }

  return {
    blocks: sortedRecord(blocks),
    flows: sortedRecord(flows),
    namespaces: sortedRecord(
      Object.fromEntries([...usedBy].map(([namespace, users]) => [namespace, [...users].sort()])),
    ),
  }
}

function serialize(inventory: TranslationInventory): string {
  return JSON.stringify(inventory, null, 2) + '\n'
}

function generate() {
  const inventory = deriveInventory()
  mkdirSync(dirname(JSON_OUTPUT_PATH), { recursive: true })
  writeFileSync(JSON_OUTPUT_PATH, serialize(inventory), 'utf-8')
  console.log(
    `Translation inventory written: ${Object.keys(inventory.blocks).length} blocks, ` +
      `${Object.keys(inventory.flows).length} flows, ${Object.keys(inventory.namespaces).length} namespaces`,
  )
  console.log(`  JSON -> ${relative(ROOT, JSON_OUTPUT_PATH)}`)
}

function verify() {
  if (!existsSync(JSON_OUTPUT_PATH)) {
    console.error(`ERROR: ${relative(ROOT, JSON_OUTPUT_PATH)} does not exist.`)
    console.error('Run "npm run derive:translations" to generate it.')
    process.exit(1)
  }
  const fresh = serialize(deriveInventory())
  const committed = readFileSync(JSON_OUTPUT_PATH, 'utf-8')
  if (fresh === committed) {
    console.log('Translation inventory is up to date.')
    return
  }
  const tmpPath = JSON_OUTPUT_PATH + '.tmp'
  try {
    writeFileSync(tmpPath, fresh, 'utf-8')
    const rel = relative(ROOT, JSON_OUTPUT_PATH)
    const result = spawnSync(
      'diff',
      ['-u', '--label', `a/${rel}`, '--label', `b/${rel}`, JSON_OUTPUT_PATH, tmpPath],
      { encoding: 'utf-8' },
    )
    if (result.stdout) process.stderr.write(result.stdout)
  } finally {
    rmSync(tmpPath, { force: true })
  }
  console.error('ERROR: Translation inventory is out of date.')
  console.error('Fix: run "npm run derive:translations" and commit the updated file.')
  process.exit(1)
}

if (isVerifyMode) {
  verify()
} else {
  generate()
}
