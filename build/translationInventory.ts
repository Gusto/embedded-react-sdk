import { relative } from 'path'
import { type Project, type SourceFile, Node, SyntaxKind } from 'ts-morph'

/** Hooks whose first argument names the i18n namespace(s) a component reads. */
const NAMESPACE_HOOKS = new Set(['useI18n', 'useTranslation', 'useComponentDictionary'])

/** The i18next default namespace. Every component can read it, so the inventory skips it. */
export const DEFAULT_NAMESPACE = 'common'

/**
 * Where a dynamic namespace call gets its value. Either the list of namespaces it can load, or
 * `'namespace-property'` when the value is passed down from a `namespace: '…'` literal in the
 * rendering flow's files (breadcrumbs, back links, call-to-action config). The extractor already
 * collects those literals, so the call itself adds nothing.
 */
export type DynamicNamespaceValues = readonly string[] | 'namespace-property'

/** A namespace hook call whose namespace argument is not a string literal. */
export interface DynamicCall {
  /** `<repo-relative path>#<call text>`, the key used in the dynamic-site map. */
  site: string
}

/** A `useComponentDictionary(ns, dictionary)` call whose dictionary is not a literal. */
export interface DictionaryCall {
  namespace: string
  filePath: string
}

/** What one source file contributes to the inventory. */
export interface FileNamespaces {
  /** Literal namespaces the file loads or reads. */
  namespaces: string[]
  /** Calls whose namespace argument is not a literal. */
  dynamicCalls: DynamicCall[]
  /** `useComponentDictionary` calls that take a dictionary from props. */
  dictionaryCalls: DictionaryCall[]
}

function callSite(root: string, sourceFile: SourceFile, callText: string): string {
  return `${relative(root, sourceFile.getFilePath())}#${callText.replace(/\s+/g, '')}`
}

/**
 * Collects the namespaces a file reads from `useI18n('ns')`, `useI18n(['ns'])`,
 * `useComponentDictionary('ns', …)`, `useTranslation('ns')`, and `namespace: 'ns'` object
 * properties (flow breadcrumbs and headers). A `namespace:` property only counts when its value is
 * a known namespace, so unrelated properties with the same name are ignored.
 */
export function extractFileNamespaces(
  sourceFile: SourceFile,
  root: string,
  knownNamespaces: ReadonlySet<string>,
): FileNamespaces {
  const namespaces = new Set<string>()
  const dynamicCalls: DynamicCall[] = []
  const dictionaryCalls: DictionaryCall[] = []

  sourceFile.forEachDescendant(node => {
    if (Node.isPropertyAssignment(node) && node.getName() === 'namespace') {
      const value = node.getInitializer()
      if (Node.isStringLiteral(value) && knownNamespaces.has(value.getLiteralValue())) {
        namespaces.add(value.getLiteralValue())
      }
      return
    }
    if (!Node.isCallExpression(node)) return
    const callee = node.getExpression()
    if (!Node.isIdentifier(callee) || !NAMESPACE_HOOKS.has(callee.getText())) return

    const [namespaceArg, secondArg] = node.getArguments()
    if (!namespaceArg) return

    const literals = literalNamespaces(namespaceArg)
    if (!literals) {
      dynamicCalls.push({ site: callSite(root, sourceFile, node.getText()) })
      return
    }
    for (const namespace of literals) namespaces.add(namespace)

    const passesPropDictionary =
      callee.getText() === 'useComponentDictionary' &&
      secondArg !== undefined &&
      !secondArg.isKind(SyntaxKind.ObjectLiteralExpression)
    if (passesPropDictionary && literals.length === 1) {
      dictionaryCalls.push({ namespace: literals[0] ?? '', filePath: sourceFile.getFilePath() })
    }
  })

  return { namespaces: [...namespaces].sort(), dynamicCalls, dictionaryCalls }
}

function literalNamespaces(arg: Node): string[] | null {
  if (Node.isStringLiteral(arg) || Node.isNoSubstitutionTemplateLiteral(arg)) {
    return [arg.getLiteralValue()]
  }
  if (Node.isArrayLiteralExpression(arg)) {
    const values: string[] = []
    for (const element of arg.getElements()) {
      if (!Node.isStringLiteral(element)) return null
      values.push(element.getLiteralValue())
    }
    return values
  }
  return null
}

/** Inputs to {@link checkInjectedNamespaces}. */
export interface InjectedCheckInput {
  /** Every `useComponentDictionary(ns, dictionary)` call found in `src/`. */
  dictionaryCalls: DictionaryCall[]
  /** The `INJECTED_NAMESPACES` set from `build/interface.js`. */
  injected: ReadonlySet<string>
  /** Namespaces a public block's own `dictionary` prop covers. */
  publicOwnNamespaces: ReadonlySet<string>
  root: string
}

/**
 * Returns an error for every shared form body that injects copy through a dictionary prop
 * without its namespace being listed as injected, and for every listed namespace no shared
 * body injects any more.
 *
 * A namespace that is also a public block's own `dictionary` namespace is exempt: the block
 * passes the partner's dictionary through, so that namespace is safe to advertise.
 */
export function checkInjectedNamespaces({
  dictionaryCalls,
  injected,
  publicOwnNamespaces,
  root,
}: InjectedCheckInput): string[] {
  const errors: string[] = []
  const sharedCalls = dictionaryCalls.filter(call => call.filePath.includes('/shared/'))
  const injectedInCode = new Set<string>()
  for (const call of sharedCalls) {
    if (publicOwnNamespaces.has(call.namespace)) continue
    injectedInCode.add(call.namespace)
    if (!injected.has(call.namespace)) {
      errors.push(
        `${relative(root, call.filePath)} injects copy into "${call.namespace}" from a dictionary ` +
          'prop. Add it to INJECTED_NAMESPACES in build/interface.js so it is not advertised.',
      )
    }
  }
  for (const namespace of injected) {
    if (!injectedInCode.has(namespace)) {
      errors.push(
        `INJECTED_NAMESPACES lists "${namespace}", but no shared/ file injects it any more. ` +
          'Remove it from build/interface.js.',
      )
    }
  }
  return errors
}

/**
 * Returns an error for every dynamic namespace call not listed in `sites`, and for every listed
 * site that no longer exists or lists a namespace that doesn't exist.
 */
export function checkDynamicSites(
  dynamicCalls: DynamicCall[],
  sites: Readonly<Record<string, DynamicNamespaceValues>>,
  knownNamespaces: ReadonlySet<string>,
): string[] {
  const errors: string[] = []
  const found = new Set(dynamicCalls.map(call => call.site))
  for (const site of found) {
    if (!(site in sites)) {
      errors.push(
        `${site} passes a non-literal namespace. Use a string literal, or list the site and its ` +
          'possible namespaces in DYNAMIC_NAMESPACE_SITES.',
      )
    }
  }
  for (const [site, values] of Object.entries(sites)) {
    if (!found.has(site)) {
      errors.push(`DYNAMIC_NAMESPACE_SITES lists "${site}", which no longer exists. Remove it.`)
    }
    if (values === 'namespace-property') continue
    for (const namespace of values) {
      if (!knownNamespaces.has(namespace)) {
        errors.push(`DYNAMIC_NAMESPACE_SITES lists unknown namespace "${namespace}" for ${site}.`)
      }
    }
  }
  return errors
}

/**
 * Returns an error for every namespace that no public component uses and that is not the
 * default, internal, or injected.
 */
export function checkCoverage(
  allNamespaces: Iterable<string>,
  usedByPublic: ReadonlySet<string>,
  isHidden: (namespace: string) => boolean,
): string[] {
  const errors: string[] = []
  for (const namespace of allNamespaces) {
    if (namespace === DEFAULT_NAMESPACE || usedByPublic.has(namespace) || isHidden(namespace)) {
      continue
    }
    errors.push(
      `Namespace "${namespace}" is not used by any public component. Use it, delete its ` +
        'src/i18n/en file, or mark it internal in build/interface.js.',
    )
  }
  return errors
}

/** Literal namespaces gathered across several files, plus their dynamic calls. */
export function collectNamespaces(
  project: Project,
  filePaths: Iterable<string>,
  root: string,
  knownNamespaces: ReadonlySet<string>,
): FileNamespaces {
  const namespaces = new Set<string>()
  const dynamicCalls: DynamicCall[] = []
  const dictionaryCalls: DictionaryCall[] = []
  for (const filePath of filePaths) {
    const sourceFile = project.addSourceFileAtPathIfExists(filePath)
    if (!sourceFile) continue
    const found = extractFileNamespaces(sourceFile, root, knownNamespaces)
    for (const namespace of found.namespaces) namespaces.add(namespace)
    dynamicCalls.push(...found.dynamicCalls)
    dictionaryCalls.push(...found.dictionaryCalls)
  }
  return { namespaces: [...namespaces].sort(), dynamicCalls, dictionaryCalls }
}

const DICTIONARY_NAMESPACE_PATTERN =
  /(?:BaseComponentInterface|CommonComponentInterface|ResourceDictionary)<\s*'([^']+)'/

/**
 * The namespace a component's `dictionary` prop covers, read from its props type
 * (`BaseComponentInterface<'ns'>`, `CommonComponentInterface<'ns'>`, or
 * `ResourceDictionary<'ns'>`), following the interfaces it extends. Returns null when the
 * component takes no namespaced dictionary.
 */
export function dictionaryNamespaceOf(
  project: Project,
  barrelPath: string,
  exportName: string,
): string | null {
  const barrel = project.addSourceFileAtPathIfExists(barrelPath)
  const declaration = barrel?.getExportedDeclarations().get(exportName)?.[0]
  if (!declaration) return null
  const fn = Node.isVariableDeclaration(declaration)
    ? declaration.getInitializerIfKind(SyntaxKind.ArrowFunction)
    : Node.isFunctionDeclaration(declaration)
      ? declaration
      : undefined
  const typeNode = fn?.getParameters()[0]?.getTypeNode()
  return typeNode ? namespaceInTypeNode(typeNode, new Set(), 0) : null
}

function namespaceInTypeNode(typeNode: Node, seen: Set<Node>, depth: number): string | null {
  const direct = DICTIONARY_NAMESPACE_PATTERN.exec(typeNode.getText())
  if (direct?.[1]) return direct[1]
  if (depth > 4) return null
  for (const identifier of typeNode
    .getDescendantsOfKind(SyntaxKind.Identifier)
    .concat(Node.isIdentifier(typeNode) ? [typeNode] : [])) {
    const symbol = identifier.getSymbol()
    const resolved = symbol?.getAliasedSymbol() ?? symbol
    for (const decl of resolved?.getDeclarations() ?? []) {
      if (seen.has(decl)) continue
      seen.add(decl)
      if (!Node.isInterfaceDeclaration(decl) && !Node.isTypeAliasDeclaration(decl)) continue
      const found = namespaceInTypeNode(decl, seen, depth + 1)
      if (found) return found
    }
  }
  return null
}
