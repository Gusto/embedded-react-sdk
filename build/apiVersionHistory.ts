/** Files that have held the `X-Gusto-API-Version` value, newest location first. */
export const API_VERSION_SOURCE_FILES = [
  'src/contexts/ApiProvider/apiVersion.ts',
  'src/contexts/ApiProvider/apiVersionHook.ts',
] as const

export const BEGIN_MARKER =
  '<!-- BEGIN GENERATED: api-version-history. Do not edit; run `npm run derive:api-versions`. -->'
export const END_MARKER = '<!-- END GENERATED: api-version-history -->'

const API_VERSION_CONSTANT = /\b(?:CURRENT_)?API_VERSION\s*=\s*['"](\d{4}-\d{2}-\d{2})['"]/
const DATED_API_PACKAGE = /@gusto\/embedded-api-v-(\d{4}-\d{2}-\d{2})/
const STABLE_SEMVER = /^(\d+)\.(\d+)\.(\d+)$/

export interface Release {
  version: string
  apiVersion: string
}

export interface VersionRange {
  first: string
  last: string
  apiVersion: string
}

export interface ApiVersionHistory {
  ranges: VersionRange[]
  unreleasedApiVersion: string | null
}

/** Returns the `API_VERSION` (or older `CURRENT_API_VERSION`) date string in a source file, if any. */
export function parseApiVersionConstant(source: string): string | null {
  return source.match(API_VERSION_CONSTANT)?.[1] ?? null
}

/**
 * Returns the date in a dated `@gusto/embedded-api-v-YYYY-MM-DD` dependency, or null when the
 * package depends on the older, undated `@gusto/embedded-api` package.
 */
export function parseDatedApiDependency(packageJson: string): string | null {
  const parsed: unknown = JSON.parse(packageJson)
  if (!isRecord(parsed) || !isRecord(parsed.dependencies)) return null
  for (const [name, spec] of Object.entries(parsed.dependencies)) {
    if (!name.startsWith('@gusto/embedded-api') || typeof spec !== 'string') continue
    const dated = `${name} ${spec}`.match(DATED_API_PACKAGE)
    if (dated?.[1]) return dated[1]
  }
  return null
}

/**
 * Resolves the API version one release sends. `readFile` returns a file's contents at that
 * release, or null if it doesn't exist. Throws rather than guessing when no value is found or
 * when the dated dependency disagrees with the constant.
 */
export function resolveApiVersion(
  label: string,
  readFile: (path: string) => string | null,
): string {
  let apiVersion: string | null = null
  for (const path of API_VERSION_SOURCE_FILES) {
    const source = readFile(path)
    apiVersion = source === null ? null : parseApiVersionConstant(source)
    if (apiVersion) break
  }
  if (!apiVersion) {
    throw new Error(
      `${label}: no API_VERSION found in ${API_VERSION_SOURCE_FILES.join(' or ')}. Update API_VERSION_SOURCE_FILES if the constant moved.`,
    )
  }

  const packageJson = readFile('package.json')
  const datedDependency = packageJson === null ? null : parseDatedApiDependency(packageJson)
  if (datedDependency && datedDependency !== apiVersion) {
    throw new Error(
      `${label}: API_VERSION is ${apiVersion} but package.json depends on @gusto/embedded-api-v-${datedDependency}.`,
    )
  }
  return apiVersion
}

/** Parses a `vX.Y.Z` release tag. Returns null for prereleases and non-release tags. */
export function parseReleaseTag(tag: string): string | null {
  const version = tag.startsWith('v') ? tag.slice(1) : null
  return version && STABLE_SEMVER.test(version) ? version : null
}

export function compareVersions(a: string, b: string): number {
  const partsA = a.split('.').map(Number)
  const partsB = b.split('.').map(Number)
  for (let i = 0; i < 3; i++) {
    const diff = (partsA[i] ?? 0) - (partsB[i] ?? 0)
    if (diff !== 0) return diff
  }
  return 0
}

export function isStableVersion(version: string): boolean {
  return STABLE_SEMVER.test(version)
}

/** Collapses releases into contiguous ranges that share an API version, newest first. */
export function collapseReleases(releases: Release[]): VersionRange[] {
  const ascending = [...releases].sort((a, b) => compareVersions(a.version, b.version))
  const ranges: VersionRange[] = []
  for (const release of ascending) {
    const current = ranges.at(-1)
    if (current && current.apiVersion === release.apiVersion) {
      current.last = release.version
    } else {
      ranges.push({ first: release.version, last: release.version, apiVersion: release.apiVersion })
    }
  }
  return ranges.reverse()
}

/**
 * Builds the history from released versions plus the working tree. `workingTreeVersion` is the
 * `package.json` version at HEAD. If it isn't released yet (a release in progress), the working
 * tree counts as that release. Otherwise a working-tree API version that differs from the latest
 * release is reported as unreleased.
 */
export function buildHistory(releases: Release[], workingTree: Release): ApiVersionHistory {
  const all = [...releases]
  const latest = [...releases].sort((a, b) => compareVersions(b.version, a.version))[0]
  const isPendingRelease =
    isStableVersion(workingTree.version) &&
    (!latest || compareVersions(workingTree.version, latest.version) > 0)

  if (isPendingRelease) all.push(workingTree)
  if (all.length === 0) {
    throw new Error('No releases found. Fetch the release tags (git fetch --tags) and retry.')
  }

  const unreleasedApiVersion =
    !isPendingRelease && latest && latest.apiVersion !== workingTree.apiVersion
      ? workingTree.apiVersion
      : null

  return { ranges: collapseReleases(all), unreleasedApiVersion }
}

function formatRange(range: VersionRange, isNewest: boolean, hasUnreleased: boolean): string {
  if (isNewest && !hasUnreleased) return `${range.first} and later`
  return range.first === range.last ? range.first : `${range.first} to ${range.last}`
}

/** Renders the generated section, markers included. Prettier formats the table afterward. */
export function renderSection(history: ApiVersionHistory): string {
  const { ranges, unreleasedApiVersion } = history
  const hasUnreleased = unreleasedApiVersion !== null
  const latestRelease = ranges[0]?.last
  const lines = [BEGIN_MARKER, '']

  if (hasUnreleased) {
    lines.push(
      `> **Unreleased:** the next release after ${latestRelease} will send \`${unreleasedApiVersion}\`.`,
      '',
    )
  }

  lines.push('| SDK version | API version sent |', '| --- | --- |')
  ranges.forEach((range, index) => {
    lines.push(`| ${formatRange(range, index === 0, hasUnreleased)} | \`${range.apiVersion}\` |`)
  })

  lines.push('', END_MARKER)
  return lines.join('\n')
}

/** Replaces the text between the markers (inclusive) in a page. Throws if the markers are missing. */
export function replaceSection(page: string, section: string): string {
  const start = page.indexOf(BEGIN_MARKER)
  const end = page.indexOf(END_MARKER)
  if (start === -1 || end === -1 || end < start) {
    throw new Error('Generated-section markers not found in the API version page.')
  }
  return page.slice(0, start) + section + page.slice(end + END_MARKER.length)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
