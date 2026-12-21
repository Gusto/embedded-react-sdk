import { readFileSync, readdirSync, statSync, existsSync } from 'fs'
import { join, dirname, resolve } from 'path'
import { fileURLToPath } from 'url'
import { Project, type SourceFile, SyntaxKind } from 'ts-morph'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

/** Repository root. */
export const ROOT = join(__dirname, '..')
/** `src/` directory. */
export const SRC_DIR = join(ROOT, 'src')
/** `src/components/` directory; its `index.ts` declares the public namespaces. */
export const COMPONENTS_DIR = join(ROOT, 'src/components')

/** One exported block: a public component, keyed `Namespace.Component`. */
export interface BlockMapping {
  blockName: string
  componentDir: string
  /** File that declares the exported component; its imports define what the block uses. */
  entryFile: string | undefined
  /** true if the namespace itself is annotated as deprecated in index.ts */
  namespaceDeprecated: boolean
  /** true if the specific export within the barrel file is annotated as deprecated */
  exportDeprecated: boolean
  /** Barrel file the block is exported from. */
  barrelPath: string
  /** Name the barrel exports the block under. */
  exportName: string
}

/** One exported flow, keyed `Namespace.Flow`. */
export interface FlowMapping {
  flowName: string
  flowDir: string
}

/** A ts-morph project on the repo tsconfig with no files preloaded. */
export function createComponentProject(): Project {
  return new Project({
    tsConfigFilePath: join(ROOT, 'tsconfig.json'),
    skipAddingFilesFromTsConfig: true,
  })
}

/** One value export parsed from an `export { … } from '…'` statement in a barrel file. */
export interface ParsedExport {
  /** Public export name (the alias when the statement uses `as`). */
  componentName: string
  /** Module specifier the statement re-exports from. */
  importPath: string
  /** true when a `@deprecated` JSDoc block precedes the statement. */
  deprecated: boolean
}

/**
 * Parses every value export from the `export { … } from '…'` statements in a barrel file.
 *
 * Each value name in the braces is its own block, so
 * `export { HomeAddressCard, HomeAddressEditForm } from './HomeAddress'` yields two entries.
 * `type` names are skipped, and `EmployeeDocuments as Documents` is keyed by its alias.
 */
export function parseBarrelExports(content: string): ParsedExport[] {
  const exportPattern =
    /(\/\*\*[\s\S]*?@deprecated[\s\S]*?\*\/\s*)?export\s+\{([^}]*)\}\s+from\s+['"](\.[^'"]+)['"]/g
  const parsed: ParsedExport[] = []
  for (const [_fullMatch, jsdoc, nameList, importPath] of content.matchAll(exportPattern)) {
    for (const rawToken of nameList.split(',')) {
      const nameToken = rawToken.trim()
      if (!nameToken || nameToken.startsWith('type ')) continue
      const asIndex = nameToken.indexOf(' as ')
      const componentName = asIndex >= 0 ? nameToken.slice(asIndex + 4).trim() : nameToken
      parsed.push({ componentName, importPath, deprecated: !!jsdoc })
    }
  }
  return parsed
}

/**
 * Returns the path of the file that declares `componentName` as exported from `barrelPath`,
 * following re-export chains. Returns `undefined` when the export is not a function or variable
 * declaration.
 */
export function resolveExportEntryFile(
  project: Project,
  barrelPath: string,
  componentName: string,
): string | undefined {
  const barrel = project.addSourceFileAtPathIfExists(barrelPath)
  const declarations = barrel?.getExportedDeclarations().get(componentName) ?? []
  const valueDeclaration = declarations.find(
    decl =>
      decl.isKind(SyntaxKind.FunctionDeclaration) || decl.isKind(SyntaxKind.VariableDeclaration),
  )
  return valueDeclaration?.getSourceFile().getFilePath()
}

/**
 * Whether `targetPath` belongs to a sibling block, which ends the walk for the block in
 * `componentDir`.
 *
 * Only sibling block folders are boundaries, so a flow doesn't absorb the endpoints of blocks it
 * links to. A parent of `componentDir` (a domain barrel folder) is not a boundary. Neither is a
 * block nested inside `componentDir`: the block renders it, so a caller of the block needs its
 * endpoints too.
 */
export function isInSiblingBlock(
  targetPath: string,
  componentDir: string,
  otherBlockDirs: Iterable<string>,
): boolean {
  for (const dir of otherBlockDirs) {
    if (
      dir !== componentDir &&
      !componentDir.startsWith(dir + '/') &&
      !dir.startsWith(componentDir + '/') &&
      targetPath.startsWith(dir + '/')
    ) {
      return true
    }
  }
  return false
}

/** Every non-test, non-story `.ts`/`.tsx` file under `dir`. */
export function walkDir(dir: string): string[] {
  const results: string[] = []
  for (const entry of readdirSync(dir)) {
    const fullPath = join(dir, entry)
    const stat = statSync(fullPath)
    if (stat.isDirectory()) {
      results.push(...walkDir(fullPath))
    } else if (
      /\.(ts|tsx)$/.test(entry) &&
      !entry.includes('.test.') &&
      !entry.includes('.stories.')
    ) {
      results.push(fullPath)
    }
  }
  return results
}

/** Options for {@link walkComponentFiles}. */
export interface WalkComponentFilesOptions {
  /** Called with every non-type-only import or re-export specifier in a visited file. */
  onSpecifier?: (spec: string) => void
  /**
   * Whether to follow an `@/components/` import that resolves to `targetPath`. Defaults to
   * following only imports inside the block's own folder.
   */
  followComponentImport?: (targetPath: string) => boolean
}

/**
 * Walks the files a block's entry files import, transitively, and returns every visited path.
 *
 * Follows relative imports (catches ../shared/ hooks) and cross-cutting `@/hooks/`. Follows
 * `@/components/` only where {@link WalkComponentFilesOptions.followComponentImport} allows
 * (by default, the block's own folder), and skips `@/contexts/`, `@/helpers/` etc., to avoid
 * cascading through UI primitives and cross-domain components. Stops at sibling blocks'
 * directories so a flow doesn't absorb what the blocks it links to use (those are inventoried
 * separately). See {@link isInSiblingBlock}.
 */
export function walkComponentFiles(
  project: Project,
  entryFilePaths: string[],
  componentDir: string,
  otherBlockDirs: Set<string>,
  options: WalkComponentFilesOptions = {},
): Set<string> {
  const visited = new Set<string>()
  const followComponentImport =
    options.followComponentImport ??
    ((targetPath: string) => targetPath.startsWith(componentDir + '/'))

  function followSpec(spec: string, getResolved: () => SourceFile | undefined) {
    options.onSpecifier?.(spec)
    if (
      !spec.startsWith('.') &&
      !spec.startsWith('@/hooks/') &&
      !spec.startsWith('@/components/')
    ) {
      return
    }
    const resolved = getResolved()
    if (!resolved) return
    const targetPath = resolved.getFilePath()
    if (spec.startsWith('@/components/') && !followComponentImport(targetPath)) return
    if (!targetPath.startsWith(SRC_DIR + '/')) return
    if (!isInSiblingBlock(targetPath, componentDir, otherBlockDirs)) visitFile(targetPath)
  }

  function visitFile(filePath: string) {
    if (visited.has(filePath)) return
    visited.add(filePath)

    const sourceFile = project.addSourceFileAtPathIfExists(filePath)
    if (!sourceFile) return

    for (const decl of sourceFile.getImportDeclarations()) {
      if (decl.isTypeOnly()) continue
      followSpec(decl.getModuleSpecifierValue(), () => decl.getModuleSpecifierSourceFile())
    }
    for (const decl of sourceFile.getExportDeclarations()) {
      if (decl.isTypeOnly()) continue
      const spec = decl.getModuleSpecifierValue()
      if (spec) {
        followSpec(spec, () => decl.getModuleSpecifierSourceFile())
      }
    }
  }

  for (const filePath of entryFilePaths) {
    visitFile(filePath)
  }

  return visited
}

type NamespaceInfo =
  | { domainDir: string; deprecated: true; deprecationMessage: string }
  | { domainDir: string; deprecated: false }

function parseNamespaceExports(): Map<string, NamespaceInfo> {
  const indexPath = join(COMPONENTS_DIR, 'index.ts')
  const namespaces = new Map<string, NamespaceInfo>()

  try {
    const content = readFileSync(indexPath, 'utf-8')
    // export * as EmployeeManagement from './Employee/exports/employeeManagement'  →
    //   namespaceName = "EmployeeManagement"
    //   domainDir = "Employee/exports/employeeManagement"
    // Captures the optional /** @deprecated ... */ JSDoc comment that may precede the export.
    const namespacePattern =
      /(\/\*\*[\s\S]*?@deprecated[\s\S]*?\*\/\s*)?export\s+\*\s+as\s+(\w+)\s+from\s+['"]\.\/([^'"]+)['"]/g
    for (const [_fullMatch, jsdoc, namespaceName, domainDir] of content.matchAll(
      namespacePattern,
    )) {
      if (jsdoc) {
        // Extract the text that follows "@deprecated" inside the JSDoc block.
        const match = /@deprecated\s+([\s\S]*?)\s*\*\//.exec(jsdoc)
        const deprecationMessage = match ? match[1].replace(/\s*\*\s*/g, ' ').trim() : ''
        namespaces.set(namespaceName, { domainDir, deprecated: true, deprecationMessage })
      } else {
        namespaces.set(namespaceName, { domainDir, deprecated: false })
      }
    }
  } catch (err) {
    console.error(`ERROR: Could not read ${indexPath}`)
    throw err
  }

  return namespaces
}

interface ComponentExport {
  importPath: string
  deprecated: boolean
  barrelPath: string
}

function parseComponentExports(domainDir: string): Map<string, ComponentExport> {
  const exports = new Map<string, ComponentExport>()
  const possibleBarrelFiles = [
    join(domainDir, 'index.ts'),
    join(domainDir, 'index.tsx'),
    domainDir + '.ts',
    domainDir + '.tsx',
  ]

  for (const barrelPath of possibleBarrelFiles) {
    try {
      const content = readFileSync(barrelPath, 'utf-8')
      for (const { componentName, importPath, deprecated } of parseBarrelExports(content)) {
        exports.set(componentName, { importPath, deprecated, barrelPath })
      }
      break
    } catch {
      // barrel file doesn't exist, try next
    }
  }

  return exports
}

function resolveComponentDirectory(domainDir: string, importPath: string): string {
  const effectiveBase =
    existsSync(domainDir) && statSync(domainDir).isDirectory() ? domainDir : dirname(domainDir)
  const resolved = resolve(effectiveBase, importPath)

  if (existsSync(resolved + '.tsx') || existsSync(resolved + '.ts')) {
    return dirname(resolved)
  }

  if (existsSync(resolved) && statSync(resolved).isDirectory()) {
    return resolved
  }

  return resolved
}

/** Every public block exported from a `src/components/index.ts` namespace. */
export function discoverBlocks(): {
  blocks: BlockMapping[]
  /** Maps namespace name to its deprecation message (empty string if no message). */
  deprecatedNamespaces: Map<string, string>
} {
  const blocks: BlockMapping[] = []
  const namespaces = parseNamespaceExports()
  const project = createComponentProject()
  const deprecatedNamespaces = new Map<string, string>()

  for (const [namespaceName, namespaceInfo] of namespaces.entries()) {
    if (namespaceInfo.deprecated)
      deprecatedNamespaces.set(namespaceName, namespaceInfo.deprecationMessage)
    const { domainDir: domainDirName, deprecated: nsDeprecated } = namespaceInfo
    const domainDir = join(COMPONENTS_DIR, domainDirName)
    const componentExports = parseComponentExports(domainDir)

    for (const [
      componentName,
      { importPath, deprecated: exportDeprecated, barrelPath },
    ] of componentExports.entries()) {
      const componentDir = resolveComponentDirectory(domainDir, importPath)
      blocks.push({
        blockName: `${namespaceName}.${componentName}`,
        componentDir,
        entryFile: resolveExportEntryFile(project, barrelPath, componentName),
        barrelPath,
        exportName: componentName,
        namespaceDeprecated: nsDeprecated,
        exportDeprecated,
      })
    }
  }

  return { blocks, deprecatedNamespaces }
}

/** Every public export whose name ends in `Flow`. */
export function discoverFlows(): FlowMapping[] {
  const flows: FlowMapping[] = []
  const namespaces = parseNamespaceExports()

  for (const [namespaceName, { domainDir: domainDirName }] of namespaces.entries()) {
    const domainDir = join(COMPONENTS_DIR, domainDirName)
    const componentExports = parseComponentExports(domainDir)

    for (const [componentName, { importPath }] of componentExports.entries()) {
      if (!componentName.endsWith('Flow')) continue
      const flowDir = resolveComponentDirectory(domainDir, importPath)
      flows.push({ flowName: `${namespaceName}.${componentName}`, flowDir })
    }
  }

  return flows
}

function deriveBlocksFromImport(
  resolvedImportPath: string,
  rawImportedNames: string,
  dirToBlocks: Map<string, string[]>,
  preferredNamespace?: string,
  blockDeprecationLevel?: Map<string, number>,
): string[] {
  // Find the most specific directory that matches this import path
  let matchingDir: string | undefined
  for (const dir of dirToBlocks.keys()) {
    if (resolvedImportPath === dir || resolvedImportPath.startsWith(dir + '/')) {
      if (!matchingDir || dir.length > matchingDir.length) {
        matchingDir = dir
      }
    }
  }

  if (!matchingDir) return []

  const blocks = dirToBlocks.get(matchingDir)!
  if (blocks.length === 1) return blocks

  const importedNames = rawImportedNames.split(',').map((name: string) =>
    name
      .trim()
      // Look at the export name only, ignore any `x as y`
      .split(/\s+as\s+/)[0]
      .trim(),
  )

  const nameMatchedBlocks = new Set<string>()
  for (const blockName of blocks) {
    const componentName = blockName.split('.').pop()
    if (componentName && importedNames.includes(componentName)) {
      nameMatchedBlocks.add(blockName)
    }
  }

  // When imports use contextual wrappers (e.g. CompensationContextual) that don't
  // match the block's component name, name matching returns nothing. Fall back to
  // all blocks for this dir so the namespace-preference step below can still filter.
  const candidates = nameMatchedBlocks.size > 0 ? [...nameMatchedBlocks] : blocks

  if (candidates.length <= 1) return candidates

  // Prefer blocks from the flow's own namespace first.
  if (preferredNamespace) {
    const sameNamespaceBlocks = candidates.filter(b => b.startsWith(preferredNamespace + '.'))
    if (sameNamespaceBlocks.length > 0) return sameNamespaceBlocks
  }

  // No same-namespace match. Prefer least-deprecated blocks using a tiered approach:
  //   level 0 = fully active
  //   level 1 = namespace deprecated (whole namespace is being phased out)
  //   level 2 = export deprecated (explicit "don't use this" on the specific export)
  // Export-deprecated loses to namespace-deprecated because a targeted export @deprecated
  // is a stronger signal to avoid that specific block than a namespace-wide deprecation.
  if (blockDeprecationLevel) {
    const minLevel = Math.min(...candidates.map(b => blockDeprecationLevel.get(b) ?? 0))
    const leastDeprecated = candidates.filter(b => (blockDeprecationLevel.get(b) ?? 0) === minLevel)
    if (leastDeprecated.length < candidates.length) return leastDeprecated
  }

  return candidates
}

/**
 * The blocks (and nested flows) a flow renders, found from its files' named imports. A name
 * shared by several blocks resolves to the flow's own namespace first, then the least
 * deprecated block.
 */
export function deriveFlowBlocks(
  flowDir: string,
  blockMappings: BlockMapping[],
  flowNamespace: string,
): string[] {
  const files = walkDir(flowDir)
  const blockNames = new Set<string>()

  const dirToBlocks = new Map<string, string[]>()
  // Deprecation level: 0 = active, 1 = namespace deprecated, 2 = export deprecated.
  // Export-deprecated is ranked worst because it's an explicit "don't use this" on
  // a specific export (vs. a whole namespace being phased out).
  const blockDeprecationLevel = new Map<string, number>()
  for (const mapping of blockMappings) {
    if (!dirToBlocks.has(mapping.componentDir)) {
      dirToBlocks.set(mapping.componentDir, [])
    }
    dirToBlocks.get(mapping.componentDir)!.push(mapping.blockName)
    const level = mapping.exportDeprecated ? 2 : mapping.namespaceDeprecated ? 1 : 0
    blockDeprecationLevel.set(mapping.blockName, level)
  }

  // import { EmployeeForm } from '@/components/Employee/Form'  →
  //   allImportedNames = " EmployeeForm "
  //   importPath = "Employee/Form"
  const absoluteImportPattern = /import\s+\{([^}]+)\}\s+from\s+['"]@\/components\/([^'"]+)['"]/g
  // import { EmployeeForm, AnotherImport } from '../shared/EmployeeForm'  →
  //   allImportedNames = " EmployeeForm, AnotherImport "
  //   importPath = "../shared/EmployeeForm"
  const relativeImportPattern = /import\s+\{([^}]+)\}\s+from\s+['"](\.[^'"]+)['"]/g

  for (const filePath of files) {
    const content = readFileSync(filePath, 'utf-8')

    for (const match of content.matchAll(absoluteImportPattern)) {
      const [_fullMatch, allImportedNames, importPath] = match
      if (
        importPath.startsWith('Flow/') ||
        importPath.startsWith('Base') ||
        importPath.startsWith('Common/')
      ) {
        continue
      }

      deriveBlocksFromImport(
        join(COMPONENTS_DIR, importPath),
        allImportedNames,
        dirToBlocks,
        flowNamespace,
        blockDeprecationLevel,
      ).forEach(blockName => blockNames.add(blockName))
    }

    for (const match of content.matchAll(relativeImportPattern)) {
      const [_fullMatch, allImportedNames, importPath] = match
      if (importPath.includes('/Flow/') || importPath.includes('useFlow')) {
        continue
      }

      deriveBlocksFromImport(
        resolve(dirname(filePath), importPath),
        allImportedNames,
        dirToBlocks,
        flowNamespace,
        blockDeprecationLevel,
      ).forEach(blockName => blockNames.add(blockName))
    }
  }

  return [...blockNames].sort()
}
