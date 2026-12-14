import { useContext } from 'react'
import { render, renderHook, screen } from '@testing-library/react'
import { describe, test, expect } from 'vitest'
import { FeaturesContext, useFeature } from './useFeature'
import { FeaturesProvider } from './FeaturesProvider'

function FlagsProbe() {
  const flags = useContext(FeaturesContext)
  return <div data-testid="flags">{JSON.stringify(flags)}</div>
}

describe('FeaturesProvider', () => {
  test('keeps a stable context value when the caller passes a new object with the same flags', () => {
    const { result, rerender } = renderHook(() => useContext(FeaturesContext), {
      wrapper: ({ children }) => (
        <FeaturesProvider value={{ employeeSelfOnboarding: false }}>{children}</FeaturesProvider>
      ),
    })
    const firstValue = result.current

    rerender()

    expect(result.current).toBe(firstValue)
  })

  test('updates when a flag actually changes value', () => {
    const { rerender } = render(
      <FeaturesProvider value={{ employeeSelfOnboarding: true }}>
        <FlagsProbe />
      </FeaturesProvider>,
    )
    expect(screen.getByTestId('flags')).toHaveTextContent('{"employeeSelfOnboarding":true}')

    rerender(
      <FeaturesProvider value={{ employeeSelfOnboarding: false }}>
        <FlagsProbe />
      </FeaturesProvider>,
    )
    expect(screen.getByTestId('flags')).toHaveTextContent('{"employeeSelfOnboarding":false}')
  })
})

describe('useFeature', () => {
  test('returns true when no provider is present', () => {
    const { result } = renderHook(() => useFeature('employeeSelfOnboarding'))
    expect(result.current).toBe(true)
  })

  test('returns true when the provider omits the flag', () => {
    const { result } = renderHook(() => useFeature('employeeSelfOnboarding'), {
      wrapper: ({ children }) => <FeaturesProvider value={{}}>{children}</FeaturesProvider>,
    })
    expect(result.current).toBe(true)
  })

  test('returns false when the flag is explicitly set to false', () => {
    const { result } = renderHook(() => useFeature('employeeSelfOnboarding'), {
      wrapper: ({ children }) => (
        <FeaturesProvider value={{ employeeSelfOnboarding: false }}>{children}</FeaturesProvider>
      ),
    })
    expect(result.current).toBe(false)
  })
})
