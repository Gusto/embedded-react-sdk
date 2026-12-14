import type { ReactNode } from 'react'
import { useRef } from 'react'
import { InternalSettingsContext, type InternalSettings } from './useInternalSetting'

/** @internal */
export interface InternalSettingsProviderProps {
  children: ReactNode
  value?: InternalSettings
}

/**
 * Provides {@link InternalSettings} to SDK components via {@link InternalSettingsContext}.
 *
 * @remarks
 * The context value is keyed on its sorted, serialized content rather than the `value` object's
 * identity, so the returned reference only changes when a setting's value actually changes.
 *
 * @param props - See {@link InternalSettingsProviderProps}.
 * @returns A React subtree with the internal settings context applied.
 * @internal
 */
export function InternalSettingsProvider({ children, value }: InternalSettingsProviderProps) {
  const resolvedValue = value ?? {}
  const key = JSON.stringify(resolvedValue, Object.keys(resolvedValue).sort())

  const stableRef = useRef<{ key: string; value: InternalSettings }>({
    key,
    value: resolvedValue,
  })
  if (stableRef.current.key !== key) {
    stableRef.current = { key, value: resolvedValue }
  }

  return (
    <InternalSettingsContext.Provider value={stableRef.current.value}>
      {children}
    </InternalSettingsContext.Provider>
  )
}
