import { SDKInternalError } from '@/types/sdkError'

/**
 * Matches non-negative decimal responses without imposing write-side cent precision.
 *
 * @internal
 */
const DECIMAL_SPLIT_AMOUNT_PATTERN = /^\d+(?:\.\d+)?$/

/**
 * Matches non-negative dollar inputs with at most two fractional digits.
 *
 * @internal
 */
export const DOLLAR_SPLIT_AMOUNT_PATTERN = /^\d+(?:\.\d{1,2})?$/

/**
 * Reads a decimal allocation without changing its dollar or percentage units.
 *
 * @param value - The generated payment-method response value.
 * @returns The numeric allocation, or `null` for an unallocated remainder.
 * @internal
 */
export function parseSplitAmount(value: string | number | null | undefined): number | null {
  if (value == null) return null
  if (!DECIMAL_SPLIT_AMOUNT_PATTERN.test(String(value))) {
    throw new SDKInternalError('Invalid payment split amount')
  }
  const amount = Number(value)
  if (!Number.isFinite(amount)) throw new SDKInternalError('Invalid payment split amount')
  return amount
}
