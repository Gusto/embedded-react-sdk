import { execFileSync } from 'child_process'
import { existsSync, readFileSync, writeFileSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'
import { format, resolveConfig } from 'prettier'
import {
  buildHistory,
  parseReleaseTag,
  renderSection,
  replaceSection,
  resolveApiVersion,
  type Release,
} from './apiVersionHistory'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const RELATIVE_PAGE = 'docs/guides/integration-guide/api-version-history.md'
const PAGE_PATH = join(ROOT, RELATIVE_PAGE)

const isVerifyMode = process.argv.includes('--verify')

function git(args: string[]): string {
  return execFileSync('git', args, {
    cwd: ROOT,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  })
}

function readAtRef(ref: string, path: string): string | null {
  try {
    return git(['show', `${ref}:${path}`])
  } catch {
    return null
  }
}

function readWorkingTree(path: string): string | null {
  const fullPath = join(ROOT, path)
  return existsSync(fullPath) ? readFileSync(fullPath, 'utf8') : null
}

function collectReleases(): Release[] {
  return git(['tag', '--merged', 'HEAD', '--list', 'v*'])
    .split('\n')
    .flatMap(tag => {
      const version = parseReleaseTag(tag.trim())
      if (!version) return []
      return [{ version, apiVersion: resolveApiVersion(tag, path => readAtRef(tag, path)) }]
    })
}

function readWorkingTreeRelease(): Release {
  const parsed: unknown = JSON.parse(readWorkingTree('package.json') ?? '{}')
  const version =
    typeof parsed === 'object' && parsed !== null && 'version' in parsed ? parsed.version : null
  if (typeof version !== 'string') throw new Error('package.json has no version.')
  return { version, apiVersion: resolveApiVersion('working tree', readWorkingTree) }
}

const history = buildHistory(collectReleases(), readWorkingTreeRelease())
const current = readFileSync(PAGE_PATH, 'utf8')
const prettierConfig = await resolveConfig(PAGE_PATH)
const output = await format(replaceSection(current, renderSection(history)), {
  ...prettierConfig,
  filepath: PAGE_PATH,
})

if (isVerifyMode) {
  if (current !== output) {
    console.error(
      `${RELATIVE_PAGE} is out of date. Run \`npm run derive:api-versions\` and commit the result.`,
    )
    process.exit(1)
  }
  console.log(`${RELATIVE_PAGE} is up to date.`)
} else if (current === output) {
  console.log(`${RELATIVE_PAGE} is already up to date.`)
} else {
  writeFileSync(PAGE_PATH, output)
  console.log(`Wrote ${RELATIVE_PAGE}`)
}
