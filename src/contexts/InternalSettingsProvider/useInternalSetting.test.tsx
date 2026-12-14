import { useContext } from 'react'
import { renderHook } from '@testing-library/react'
import { describe, test, expect } from 'vitest'
import { InternalSettingsContext, useInternalSetting } from './useInternalSetting'
import { InternalSettingsProvider } from './InternalSettingsProvider'

describe('InternalSettingsProvider', () => {
  test('keeps a stable context value when the caller passes a new object with the same settings', () => {
    const { result, rerender } = renderHook(() => useContext(InternalSettingsContext), {
      wrapper: ({ children }) => (
        <InternalSettingsProvider value={{ legacyPayrollCompensation: true }}>
          {children}
        </InternalSettingsProvider>
      ),
    })
    const firstValue = result.current

    rerender()

    expect(result.current).toBe(firstValue)
  })
})

describe('useInternalSetting', () => {
  test('returns false when no provider is present', () => {
    const { result } = renderHook(() => useInternalSetting('legacyPayrollCompensation'))
    expect(result.current).toBe(false)
  })

  test('returns true when the setting is explicitly set to true', () => {
    const { result } = renderHook(() => useInternalSetting('legacyPayrollCompensation'), {
      wrapper: ({ children }) => (
        <InternalSettingsProvider value={{ legacyPayrollCompensation: true }}>
          {children}
        </InternalSettingsProvider>
      ),
    })
    expect(result.current).toBe(true)
  })
})
