import { createMachine } from 'robot3'
import { useState } from 'react'
import { employeeOnboardingMachine } from './onboardingStateMachine'
import {
  type OnboardingDefaultValues,
  type OnboardingContextInterface,
  EmployeeListContextual,
} from './OnboardingFlowComponents'
import { Flow } from '@/components/Flow/Flow'
import { useFlowDictionary } from '@/i18n/useFlowDictionary'
import type { BaseComponentInterface } from '@/components/Base'
import type { GlobalResourceDictionary, RequireAtLeastOne } from '@/types/Helpers'

/**
 * Props for {@link OnboardingFlow}.
 *
 * @public
 */
export interface OnboardingFlowProps extends Omit<BaseComponentInterface<never>, 'dictionary'> {
  /** The associated company identifier. */
  companyId: string
  /** Default values for individual flow step components. */
  defaultValues?: RequireAtLeastOne<OnboardingDefaultValues>
  /**
   * When true, enables the Employee Documents step in the onboarding flow,
   * allowing the admin to configure I-9 document requirements. Defaults to
   * `false`.
   */
  withEmployeeI9?: boolean
  /**
   * Controls visibility of the Continue button in the employee list.
   *
   * When `true`, shows a Continue button allowing navigation to the next step.
   * Use this when the employee onboarding flow is embedded as a step within
   * a larger flow (e.g., company onboarding).
   *
   * When `false` (default), hides the Continue button. Use this for standalone
   * employee onboarding where the list is the terminal screen.
   *
   * @defaultValue `false`
   */
  showContinueButton?: boolean
  /**
   * Overrides for the text in this flow, keyed by language and then namespace. Takes the same
   * shape as the `GustoProvider` `dictionary`, so it can reach any screen the flow renders. Every
   * language key is optional; a language left out keeps the SDK's default text.
   */
  dictionary?: Partial<GlobalResourceDictionary>
}

/**
 * Guided flow to onboard multiple employees, one at a time.
 *
 * @remarks
 * Renders a multi-step experience that collects every piece of information
 * required to add an employee to payroll. Begins on the employee list and
 * transitions into the onboarding execution flow when "Add employee" or a
 * row's "Edit"/"Review" action is invoked; returning from the execution flow
 * surfaces the list again. The flow is driven by an internal state machine
 * and wraps each step in error and suspense boundaries.
 *
 * The per-employee steps live in {@link OnboardingExecutionFlow}, which is also
 * exported as a standalone block — along with each individual step — for
 * composing a custom workflow when this orchestration is the wrong fit. See the
 * {@link https://sdk.gusto.com/docs/guides/integration-guide/composition | Composition guide}
 * for how to recompose these blocks into your own flow.
 *
 * The flow forwards every event emitted by its blocks to `onEvent`;
 * see the events table on each block for the full set of events and
 * payloads observable from this flow.
 *
 * @components
 * - {@link EmployeeList}
 * - {@link OnboardingExecutionFlow}
 *
 * @param props - See {@link OnboardingFlowProps}.
 * @returns The multi-step onboarding flow with internal navigation between the employee list and the per-step screens.
 * @public
 * @group Flow components
 *
 * @example
 * ```tsx title="App.tsx"
 * import { EmployeeOnboarding, type EventType } from '@gusto/embedded-react-sdk'
 *
 * function MyApp() {
 *   return (
 *     <EmployeeOnboarding.OnboardingFlow
 *       companyId="a007e1ab-3595-43c2-ab4b-af7a5af2e365"
 *       withEmployeeI9
 *       onEvent={(eventType: EventType) => {
 *         if (eventType === 'employee/onboarding/done') {
 *           // Onboarding complete — navigate to your next screen
 *         }
 *       }}
 *     />
 *   )
 * }
 * ```
 */
export const OnboardingFlow = ({ dictionary, ...props }: OnboardingFlowProps) => {
  useFlowDictionary(dictionary)

  // Remount and reset all state if companyId ever changes.
  return <OnboardingFlowMachine key={props.companyId} {...props} />
}

function OnboardingFlowMachine({
  companyId,
  onEvent,
  defaultValues,
  withEmployeeI9 = false,
  showContinueButton = false,
}: Omit<OnboardingFlowProps, 'dictionary'>) {
  // Built once via a lazy useState initializer. `defaultValues`, `withEmployeeI9` and
  // `showContinueButton` only seed the initial context: reacting to a later change would rebuild
  // the machine and discard the user's current place in the flow.
  const [manageEmployees] = useState(() =>
    createMachine(
      'index',
      employeeOnboardingMachine,
      (initialContext: OnboardingContextInterface) => ({
        ...initialContext,
        component: EmployeeListContextual,
        companyId,
        isAdmin: true,
        defaultValues,
        withEmployeeI9,
        showContinueButton,
      }),
    ),
  )
  return <Flow machine={manageEmployees} onEvent={onEvent} />
}
