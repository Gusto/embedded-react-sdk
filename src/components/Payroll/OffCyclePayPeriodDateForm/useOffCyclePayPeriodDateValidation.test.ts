import { renderHook } from '@testing-library/react'
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest'
import { useOffCyclePayPeriodDateValidation } from './useOffCyclePayPeriodDateValidation'

describe('useOffCyclePayPeriodDateValidation', () => {
  const TODAY = new Date(2026, 8, 2)

  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(TODAY)
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('bounds maxDate and minPayPeriodDate to 1 year from today, matching legacy', () => {
    const { result } = renderHook(() => useOffCyclePayPeriodDateValidation())

    expect(result.current.maxDate).toEqual(new Date(2027, 8, 2))
    expect(result.current.minPayPeriodDate).toEqual(new Date(2025, 8, 2))
  })

  it('recomputes maxDate and minPayPeriodDate from whatever today is', () => {
    vi.setSystemTime(new Date(2030, 0, 15))

    const { result } = renderHook(() => useOffCyclePayPeriodDateValidation())

    expect(result.current.maxDate).toEqual(new Date(2031, 0, 15))
    expect(result.current.minPayPeriodDate).toEqual(new Date(2029, 0, 15))
  })

  describe('minCheckDate', () => {
    it('skips bank holidays when counting business days', () => {
      vi.setSystemTime(new Date('2026-11-24T10:00:00-08:00'))

      const { result } = renderHook(() => useOffCyclePayPeriodDateValidation(2))

      expect(result.current.minCheckDate).toEqual(new Date(2026, 10, 27))
    })

    it('starts counting from the next business day on a weekend', () => {
      vi.setSystemTime(new Date('2026-11-28T10:00:00-08:00'))

      const { result } = renderHook(() => useOffCyclePayPeriodDateValidation(2))

      expect(result.current.minCheckDate).toEqual(new Date(2026, 11, 2))
    })

    it('counts from today until the 4:20pm Pacific payroll cutoff', () => {
      vi.setSystemTime(new Date('2026-12-01T16:19:00-08:00'))

      const { result } = renderHook(() => useOffCyclePayPeriodDateValidation(2))

      expect(result.current.minCheckDate).toEqual(new Date(2026, 11, 3))
    })

    it('counts from the next business day once the 4:20pm Pacific cutoff passes', () => {
      vi.setSystemTime(new Date('2026-12-01T16:20:00-08:00'))

      const { result } = renderHook(() => useOffCyclePayPeriodDateValidation(2))

      expect(result.current.minCheckDate).toEqual(new Date(2026, 11, 4))
    })

    it('applies a 4-day payment speed across a holiday', () => {
      vi.setSystemTime(new Date('2026-12-21T10:00:00-08:00'))

      const { result } = renderHook(() => useOffCyclePayPeriodDateValidation(4))

      expect(result.current.minCheckDate).toEqual(new Date(2026, 11, 28))
    })
  })

  describe('in a time zone behind Pacific time', () => {
    const originalTz = process.env.TZ

    beforeEach(() => {
      process.env.TZ = 'Pacific/Honolulu'
    })

    afterEach(() => {
      if (originalTz === undefined) {
        delete process.env.TZ
      } else {
        process.env.TZ = originalTz
      }
    })

    it('uses the Pacific calendar day for both payment date minimums', () => {
      vi.setSystemTime(new Date('2026-11-25T00:30:00-08:00'))

      const { result } = renderHook(() => useOffCyclePayPeriodDateValidation(2))

      expect({
        minCheckDate: result.current.minCheckDate,
        minCheckOnlyDate: result.current.minCheckOnlyDate,
      }).toEqual({
        minCheckDate: new Date(2026, 10, 30),
        minCheckOnlyDate: new Date(2026, 10, 25),
      })
    })
  })
})
