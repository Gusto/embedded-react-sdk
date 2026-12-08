import { createContext, useContext } from 'react'

/**
 * Settings reserved for Gusto-hosted integrations of the SDK.
 *
 * @remarks
 * Not part of the partner integration contract. Every setting defaults to `false` and may change
 * or be removed without notice.
 *
 * @internal
 */
export interface InternalSettings {
  /**
   * When `true`, payroll editing, the payroll configuration totals, and the pay schedule form use
   * their legacy behavior: the original employee payroll editor, client-side gross pay estimates,
   * and no workweek start day field.
   *
   * @defaultValue `false`
   */
  legacyPayrollCompensation?: boolean
}

/**
 * React context backing {@link useInternalSetting}.
 *
 * @internal
 */
export const InternalSettingsContext = createContext<InternalSettings>({})

/**
 * Reads an {@link InternalSettings} value from {@link GustoProvider}'s `internalSettings` prop.
 *
 * @param setting - The {@link InternalSettings} key to read.
 * @returns `true` only when `setting` is explicitly set to `true`.
 * @internal
 */
export const useInternalSetting = (setting: keyof InternalSettings): boolean => {
  const settings = useContext(InternalSettingsContext)
  return settings[setting] === true
}
