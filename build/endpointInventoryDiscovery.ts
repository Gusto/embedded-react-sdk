import { type Project, SyntaxKind } from 'ts-morph'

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
