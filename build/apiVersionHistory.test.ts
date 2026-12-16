// @vitest-environment node
import { describe, it, expect } from 'vitest'
import {
  BEGIN_MARKER,
  END_MARKER,
  buildHistory,
  parseReleaseTag,
  renderSection,
  replaceSection,
  resolveApiVersion,
} from './apiVersionHistory'

const files = (entries: Record<string, string>) => (path: string) => entries[path] ?? null

describe('resolveApiVersion', () => {
  it('reads API_VERSION from apiVersion.ts and accepts a matching dated dependency', () => {
    const readFile = files({
      'src/contexts/ApiProvider/apiVersion.ts': "export const API_VERSION = '2026-06-15'",
      'package.json': JSON.stringify({
        dependencies: { '@gusto/embedded-api': 'npm:@gusto/embedded-api-v-2026-06-15@0.3.2' },
      }),
    })
    expect(resolveApiVersion('v0.62.0', readFile)).toBe('2026-06-15')
  })

  it('falls back to CURRENT_API_VERSION in the older apiVersionHook.ts', () => {
    const readFile = files({
      'src/contexts/ApiProvider/apiVersionHook.ts': "const CURRENT_API_VERSION = '2025-06-15'",
      'package.json': JSON.stringify({ dependencies: { '@gusto/embedded-api': '0.13.0' } }),
    })
    expect(resolveApiVersion('v0.44.1', readFile)).toBe('2025-06-15')
  })

  it('throws when the dated dependency disagrees with the constant', () => {
    const readFile = files({
      'src/contexts/ApiProvider/apiVersion.ts': "export const API_VERSION = '2026-06-15'",
      'package.json': JSON.stringify({
        dependencies: { '@gusto/embedded-api-v-2025-11-15': '^0.0.2' },
      }),
    })
    expect(() => resolveApiVersion('v1.0.0', readFile)).toThrow(/2025-11-15/)
  })

  it('throws when no constant is found', () => {
    expect(() => resolveApiVersion('v0.1.0', files({}))).toThrow(/no API_VERSION found/)
  })
})

describe('parseReleaseTag', () => {
  it('accepts stable release tags only', () => {
    expect(parseReleaseTag('v0.52.0')).toBe('0.52.0')
    expect(parseReleaseTag('v0.54.1-rc.1')).toBeNull()
  })
})

describe('buildHistory', () => {
  const releases = [
    { version: '0.10.0', apiVersion: '2025-06-15' },
    { version: '0.9.0', apiVersion: '2025-06-15' },
    { version: '0.11.0', apiVersion: '2026-02-01' },
    { version: '0.11.1', apiVersion: '2026-02-01' },
  ]

  it('collapses consecutive releases into ranges, newest first', () => {
    expect(buildHistory(releases, { version: '0.11.1', apiVersion: '2026-02-01' })).toEqual({
      ranges: [
        { first: '0.11.0', last: '0.11.1', apiVersion: '2026-02-01' },
        { first: '0.9.0', last: '0.10.0', apiVersion: '2025-06-15' },
      ],
      unreleasedApiVersion: null,
    })
  })

  it('reports a working-tree API version that differs from the latest release as unreleased', () => {
    const history = buildHistory(releases, { version: '0.11.1', apiVersion: '2026-06-15' })
    expect(history.unreleasedApiVersion).toBe('2026-06-15')
  })

  it('counts an untagged, newer package.json version as the release in progress', () => {
    const history = buildHistory(releases, { version: '0.12.0', apiVersion: '2026-06-15' })
    expect(history).toEqual({
      ranges: [
        { first: '0.12.0', last: '0.12.0', apiVersion: '2026-06-15' },
        { first: '0.11.0', last: '0.11.1', apiVersion: '2026-02-01' },
        { first: '0.9.0', last: '0.10.0', apiVersion: '2025-06-15' },
      ],
      unreleasedApiVersion: null,
    })
  })

  it('throws when there are no releases, for example in a clone without tags', () => {
    expect(() => buildHistory([], { version: '0.11.1-rc.1', apiVersion: '2026-02-01' })).toThrow(
      /git fetch --tags/,
    )
  })
})

describe('renderSection', () => {
  it('labels the newest range "and later" when nothing is unreleased', () => {
    const section = renderSection({
      ranges: [
        { first: '0.11.0', last: '0.11.1', apiVersion: '2026-02-01' },
        { first: '0.9.0', last: '0.9.0', apiVersion: '2025-06-15' },
      ],
      unreleasedApiVersion: null,
    })
    expect(section).toContain('| 0.11.0 and later | `2026-02-01` |')
    expect(section).toContain('| 0.9.0 | `2025-06-15` |')
  })

  it('closes the newest range and adds an unreleased note when the working tree differs', () => {
    const section = renderSection({
      ranges: [{ first: '0.11.0', last: '0.11.1', apiVersion: '2026-02-01' }],
      unreleasedApiVersion: '2026-06-15',
    })
    expect(section).toContain('the next release after 0.11.1 will send `2026-06-15`')
    expect(section).toContain('| 0.11.0 to 0.11.1 | `2026-02-01` |')
  })
})

describe('replaceSection', () => {
  it('replaces only the text between the markers', () => {
    const page = `intro\n\n${BEGIN_MARKER}\nold table\n${END_MARKER}\n\noutro\n`
    expect(replaceSection(page, `${BEGIN_MARKER}\nnew table\n${END_MARKER}`)).toBe(
      `intro\n\n${BEGIN_MARKER}\nnew table\n${END_MARKER}\n\noutro\n`,
    )
  })

  it('throws when the markers are missing', () => {
    expect(() => replaceSection('no markers', 'section')).toThrow(/markers not found/)
  })
})
