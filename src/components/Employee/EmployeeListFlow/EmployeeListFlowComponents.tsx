import type { OnboardingStatus } from '@gusto/embedded-api/models/operations/putv1employeesemployeeidonboardingstatus'
import { ManagementEmployeeList } from '../EmployeeList/management/ManagementEmployeeList'
import { DashboardFlow } from '../Dashboard'
import { TerminationFlow } from '../Terminations/TerminationFlow/TerminationFlow'
import { OnboardingExecutionFlow } from '../OnboardingExecutionFlow/OnboardingExecutionFlow'
import { useFlow, type FlowContextInterface } from '@/components/Flow/useFlow'
import type { BaseComponentInterface } from '@/components/Base'
import { ensureRequired } from '@/helpers/ensureRequired'
import type { GlobalResourceDictionary } from '@/types/Helpers'

/**
 * Props for {@link EmployeeListFlow}.
 *
 * @public
 */
export interface EmployeeListFlowProps extends Omit<BaseComponentInterface<never>, 'dictionary'> {
  /** The associated company identifier. */
  companyId: string
  /** When true, enables the Employee Documents step in the onboarding flow, allowing the admin to configure I-9 document requirements. Defaults to `false`. */
  withEmployeeI9?: boolean
  /**
   * Overrides for the text in this flow, keyed by language and then namespace. Takes the same
   * shape as the `GustoProvider` `dictionary`, so it can reach any screen the flow renders. Every
   * language key is optional; a language left out keeps the SDK's default text.
   */
  dictionary?: Partial<GlobalResourceDictionary>
}

/** @internal */
export interface EmployeeListFlowContextInterface extends FlowContextInterface {
  companyId: string
  employeeId?: string
  onboardingStatus?: OnboardingStatus
  withEmployeeI9?: boolean
}

/** @internal */
export function EmployeeListContextual() {
  const { companyId, onEvent } = useFlow<EmployeeListFlowContextInterface>()
  return <ManagementEmployeeList companyId={ensureRequired(companyId)} onEvent={onEvent} />
}

/** @internal */
export function DashboardFlowContextual() {
  const { employeeId, onEvent } = useFlow<EmployeeListFlowContextInterface>()
  return <DashboardFlow employeeId={ensureRequired(employeeId)} onEvent={onEvent} />
}

/** @internal */
export function TerminationFlowContextual() {
  const { companyId, employeeId, onEvent } = useFlow<EmployeeListFlowContextInterface>()
  return (
    <TerminationFlow
      companyId={ensureRequired(companyId)}
      employeeId={ensureRequired(employeeId)}
      onEvent={onEvent}
    />
  )
}

/** @internal */
export function OnboardingExecutionFlowContextual() {
  const { companyId, employeeId, onboardingStatus, onEvent, withEmployeeI9 } =
    useFlow<EmployeeListFlowContextInterface>()
  return (
    <OnboardingExecutionFlow
      companyId={ensureRequired(companyId)}
      initialEmployeeId={employeeId}
      initialOnboardingStatus={onboardingStatus}
      onEvent={onEvent}
      withEmployeeI9={withEmployeeI9}
    />
  )
}
