import { SIGNATORY_TITLES } from '@/shared/constants'

/**
 * Narrows a signatory's `title` to one of the known {@link SIGNATORY_TITLES} keys,
 * which is what makes the matching `common` namespace label safe to look up. The
 * API also returns free-text titles on older records, which have no label and are
 * displayed verbatim.
 *
 * @param title - The `title` field from a signatory record.
 * @returns `true` when the title has a translated label.
 * @internal
 */
export function isValidSignatoryTitle(
  title: string | null | undefined,
): title is keyof typeof SIGNATORY_TITLES {
  return !!title && title in SIGNATORY_TITLES
}

/**
 * Maps a signatory's `title` from the API to the matching {@link SIGNATORY_TITLES} key so a
 * title returned as `President` or `vice president` preselects its option. Titles with no
 * matching key are returned unchanged.
 *
 * @param title - The `title` field from a signatory record.
 * @returns The matching title key, or the original title when none matches.
 * @internal
 */
export function normalizeSignatoryTitle(title: string): string {
  const candidateKey = title
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, '_')
  return isValidSignatoryTitle(candidateKey) ? candidateKey : title
}
