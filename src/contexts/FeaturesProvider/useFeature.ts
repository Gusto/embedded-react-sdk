import { createContext, useContext } from 'react'

/**
 * Flags for turning released SDK functionality on or off.
 *
 * @remarks
 * Pass to {@link GustoProvider} via the `features` prop. Each flag documents its default and what
 * changes when you set it. Omitted flags use their default.
 *
 * @public
 * @page providers
 */
export interface Features {
  /**
   * Employee self-onboarding.
   *
   * When `false`, employee onboarding always takes the admin path:
   *
   * - The admin employee profile step hides the toggle that invites the employee to self-onboard.
   * - `useEmployeeDetailsForm` returns `form.Fields.SelfOnboarding` as `undefined`.
   * - The state tax list hides the warning that self-onboarding employees can change the
   *   company's state tax requirements.
   *
   * When `true`, the state tax warning shows wherever the state tax list renders.
   *
   * @defaultValue `true`
   */
  selfOnboarding?: boolean
}

/**
 * React context backing {@link useFeature}.
 *
 * @internal
 */
export const FeaturesContext = createContext<Features>({})

/**
 * Reads whether `feature` is enabled via {@link GustoProvider}'s `features` prop.
 *
 * @remarks
 * Only an explicit `false` disables a flag, so omitting it — or rendering outside a
 * `GustoProvider` — leaves the functionality on.
 *
 * @param feature - The {@link Features} flag to read.
 * @returns `false` when `feature` is explicitly set to `false`, otherwise `true`.
 * @internal
 */
export const useFeature = (feature: keyof Features): boolean => {
  const features = useContext(FeaturesContext)
  return features[feature] !== false
}
