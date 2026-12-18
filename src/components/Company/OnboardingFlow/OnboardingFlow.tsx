import { createMachine } from 'robot3'
import { useState } from 'react'
import { onboardingMachine } from './onboardingStateMachine'
import type { OnboardingFlowProps } from './OnboardingFlowComponents'
import {
  OnboardingOverviewContextual,
  type OnboardingFlowContextInterface,
} from './OnboardingFlowComponents'
import { Flow } from '@/components/Flow/Flow'
import { useFlowDictionary } from '@/i18n/useFlowDictionary'

export type { OnboardingFlowProps, OnboardingFlowDefaultValues } from './OnboardingFlowComponents'
/**
 * Guided flow to onboard a company to Gusto.
 *
 * @remarks
 * The flow begins on the overview screen and steps through locations, federal taxes, industry,
 * bank account, employee onboarding, pay schedule, state taxes, and document signing before
 * returning to the overview.
 *
 * @events
 * | Event | Description | Data |
 * | ----- | ----------- | ---- |
 * | `company/overview/continue` | User chose to continue to the next outstanding onboarding requirement | — |
 * | `company/overview/done` | User signaled they are done with the overview screen | — |
 * | `company/location/done` | User completed the locations step | — |
 * | `company/federalTaxes/done` | User completed the federal taxes step | — |
 * | `company/industry/selected` | User selected and saved an industry | The saved `industry` field from the update industry selection API |
 * | `company/bankAccount/done` | User completed the bank account step | — |
 * | `employee/onboarding/done` | User completed the embedded employee onboarding sub-flow | — |
 * | `paySchedule/done` | User completed the pay schedule step | — |
 * | `company/stateTaxes/done` | User completed the state taxes step | — |
 * | `company/forms/done` | User completed signing company documents | — |
 *
 * Each step is also exported as a standalone block (see the Sub-components
 * table) for composing a custom workflow when this orchestration is the wrong
 * fit. See the
 * {@link https://sdk.gusto.com/docs/guides/integration-guide/composition | Composition guide}
 * for how to recompose these blocks into your own flow.
 *
 * @components
 * - {@link OnboardingOverview}
 * - {@link Locations}
 * - {@link FederalTaxes}
 * - {@link Industry}
 * - {@link BankAccount}
 * - {@link EmployeeOnboarding.OnboardingFlow}
 * - {@link PaySchedule}
 * - {@link StateTaxes}
 * - {@link DocumentSigner}
 *
 * @param props - See {@link OnboardingFlowProps}.
 * @returns The multi-step company onboarding flow with internal navigation between the overview and the per-step screens.
 * @public
 *
 * @example
 * ```tsx title="App.tsx"
 * import { CompanyOnboarding, type EventType } from '@gusto/embedded-react-sdk'
 *
 * function MyApp() {
 *   return (
 *     <CompanyOnboarding.OnboardingFlow
 *       companyId="a007e1ab-3595-43c2-ab4b-af7a5af2e365"
 *       onEvent={(eventType: EventType) => {
 *         if (eventType === 'company/overview/done') {
 *           // Onboarding complete — navigate to your next screen
 *         }
 *       }}
 *     />
 *   )
 * }
 * ```
 */
export const OnboardingFlow = ({
  companyId,
  signatoryId,
  onEvent,
  defaultValues,
  dictionary,
}: OnboardingFlowProps) => {
  useFlowDictionary(dictionary)

  // Remount and reset all state if companyId ever changes.
  return (
    <OnboardingFlowMachine
      key={companyId}
      companyId={companyId}
      signatoryId={signatoryId}
      onEvent={onEvent}
      defaultValues={defaultValues}
    />
  )
}

function OnboardingFlowMachine({
  companyId,
  signatoryId,
  onEvent,
  defaultValues,
}: Omit<OnboardingFlowProps, 'dictionary'>) {
  // Built once via a lazy useState initializer. `signatoryId` and `defaultValues` only seed the
  // initial context: a partner that passes a fresh `defaultValues` object on every render would
  // otherwise rebuild the machine and restart onboarding from the overview.
  const [onboardingFlow] = useState(() =>
    createMachine(
      'overview',
      onboardingMachine,
      (initialContext: OnboardingFlowContextInterface) => ({
        ...initialContext,
        component: OnboardingOverviewContextual,
        companyId,
        signatoryId,
        defaultValues,
      }),
    ),
  )
  return <Flow machine={onboardingFlow} onEvent={onEvent} />
}
