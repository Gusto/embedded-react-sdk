import { createMachine } from 'robot3'
import { useState } from 'react'
import { contractorListStateMachine } from './contractorListStateMachine'
import {
  ContractorListContextual,
  type ContractorListFlowContextInterface,
  type ContractorListFlowProps,
} from './ContractorListFlowComponents'
import { Flow } from '@/components/Flow/Flow'
import { useFlowDictionary } from '@/i18n/useFlowDictionary'

/**
 * Hub for viewing and managing a company's contractors, including onboarding new ones.
 *
 * @remarks
 * Drop-in entry point for browsing a company's contractors. Begins on the
 * management contractor list and routes into {@link DashboardFlow} when the
 * admin selects "View details" on a row, or directly into the Profile step
 * of contractor onboarding — the same Profile → Address → Payment Method →
 * New Hire Report → Submit sequence used by
 * {@link ContractorOnboarding.OnboardingFlow | OnboardingFlow} — when the
 * admin clicks "Add contractor" or selects "Continue"/"Review" on an
 * onboarding-tab row. A "Back to contractors" header is added above the
 * dashboard; the onboarding steps show their own progress header instead,
 * matching `OnboardingFlow`'s own screens exactly. Submitting, or cancelling
 * from any step, returns to this list.
 *
 * "Dismiss" routes into {@link Dismissal}, a standalone form for scheduling
 * the contractor's dismissal date, and "Rehire" routes into {@link Rehire},
 * the equivalent form for scheduling a dismissed contractor's start date.
 * Submitting either returns to the list with a success banner; cancelling
 * returns with none.
 *
 *
 * Handling `contractor/rehire` in the host app is no longer necessary, and doing so now
 * double-handles it: before this flow gained a Rehire step the event passed straight
 * through for the host to act on, so an app that opened its own rehire screen on it will
 * open that screen alongside this one. Drop that handler, or mount
 * {@link ContractorManagement.ContractorList | ContractorList} directly instead of this
 * flow to keep owning the step.
 *
 * The flow forwards every event emitted by its blocks to `onEvent`;
 * see the events table on each block for the full set of events and
 * payloads observable from this flow.
 *
 * @components
 * - {@link ContractorList}
 * - {@link DashboardFlow}
 * - {@link Dismissal}
 * - {@link Rehire}
 * - {@link ContractorOnboarding.ContractorProfile | ContractorProfile}
 * - {@link ContractorOnboarding.Address | Address}
 * - {@link ContractorOnboarding.PaymentMethod | PaymentMethod}
 * - {@link ContractorOnboarding.NewHireReport | NewHireReport}
 * - {@link ContractorOnboarding.ContractorSubmit | ContractorSubmit}
 *
 * @param props - See {@link ContractorListFlowProps}.
 * @returns The contractor list workflow with internal navigation to the dashboard and onboarding steps.
 * @public
 * @group Flow components
 *
 * @example
 * ```tsx title="App.tsx"
 * import { ContractorManagement } from '@gusto/embedded-react-sdk'
 *
 * function MyApp() {
 *   return (
 *     <ContractorManagement.ContractorListFlow
 *       companyId="a007e1ab-3595-43c2-ab4b-af7a5af2e365"
 *       onEvent={() => {}}
 *     />
 *   )
 * }
 * ```
 */
export const ContractorListFlow = ({ dictionary, ...props }: ContractorListFlowProps) => {
  useFlowDictionary(dictionary)
  return <ContractorListFlowMachine key={props.companyId} {...props} />
}

function ContractorListFlowMachine({
  companyId,
  onEvent,
}: Omit<ContractorListFlowProps, 'dictionary'>) {
  const [machine] = useState(() =>
    createMachine(
      'list',
      contractorListStateMachine,
      (initialContext: ContractorListFlowContextInterface) => ({
        ...initialContext,
        component: ContractorListContextual,
        companyId,
        selfOnboarding: false,
      }),
    ),
  )
  return <Flow machine={machine} onEvent={onEvent} />
}
