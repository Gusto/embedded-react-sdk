import { SDKInternalError } from '@/types/sdkError'

/**
 * Reads a decimal allocation without changing its dollar or percentage units.
 *
 * @param value - The generated payment-method response value.
 * @returns The numeric allocation, or `null` for an unallocated remainder.
 * @internal
 */
export function parseSplitAmount(value: string | number | null | undefined): number | null {
  if (value == null) return null
  if (!/^\d+(?:\.\d{1,2})?$/.test(String(value))) {
    throw new SDKInternalError('Invalid payment split amount')
  }
  const amount = Number(value)
  if (!Number.isFinite(amount)) throw new SDKInternalError('Invalid payment split amount')
  return amount
}
