import { useTranslation } from 'react-i18next'
import { PayScheduleOverview } from './PayScheduleOverview'
import { PayScheduleAssignment } from './PayScheduleAssignment'
import { PayScheduleEditForm } from './PayScheduleEditForm'
import { PayScheduleCreateForm } from './PayScheduleCreateForm'
import { Flex } from '@/components/Common/Flex'
import { useComponentContext } from '@/contexts/ComponentAdapter/useComponentContext'
import { useFlow, type FlowContextInterface } from '@/components/Flow/useFlow'
import { ensureRequired } from '@/helpers/ensureRequired'
import { componentEvents } from '@/shared/constants'

/** @internal */
export type PayScheduleManagementSuccessAlertCode = 'assignmentUpdated'

/** @internal */
export interface PayScheduleManagementContextInterface extends FlowContextInterface {
  companyId: string
  payScheduleId?: string
  enableAutoPilot?: boolean
  enableMultipleSchedules?: boolean
  successAlert?: PayScheduleManagementSuccessAlertCode | null
  component: React.ComponentType | null
}

/** @internal */
export function PayScheduleOverviewContextual() {
  const { companyId, onEvent, enableAutoPilot, enableMultipleSchedules, successAlert } =
    useFlow<PayScheduleManagementContextInterface>()
  const { t } = useTranslation('Company.Management.PaySchedule')
  const Components = useComponentContext()

  return (
    <Flex flexDirection="column" gap={16}>
      {successAlert ? (
        <Components.Alert
          status="success"
          label={t(`alerts.${successAlert}`)}
          onDismiss={() => {
            onEvent(componentEvents.PAY_SCHEDULE_MANAGEMENT_ALERT_DISMISSED, null)
          }}
        />
      ) : null}
      <PayScheduleOverview
        companyId={ensureRequired(companyId)}
        onEvent={onEvent}
        enableAutoPilot={enableAutoPilot}
        enableMultipleSchedules={enableMultipleSchedules}
      />
    </Flex>
  )
}

/** @internal */
export function PayScheduleAssignmentContextual() {
  const { companyId, onEvent } = useFlow<PayScheduleManagementContextInterface>()

  return <PayScheduleAssignment companyId={ensureRequired(companyId)} onEvent={onEvent} />
}

/** @internal */
export function PayScheduleEditFormContextual() {
  const { companyId, payScheduleId, onEvent } = useFlow<PayScheduleManagementContextInterface>()

  return (
    <PayScheduleEditForm
      companyId={ensureRequired(companyId)}
      payScheduleId={ensureRequired(payScheduleId)}
      onEvent={onEvent}
    />
  )
}

/**
 * The form shown when the company has no pay schedules yet. It is the flow's first screen,
 * so there is no overview for Cancel to return to — and a host embedding this flow (such as
 * the company settings dashboard) cannot act on the generic `CANCEL` without also catching
 * the edit form's. Omitting the action leaves the host's own navigation as the way out.
 *
 * @internal
 */
export function PayScheduleCreateFormContextual() {
  const { companyId, onEvent } = useFlow<PayScheduleManagementContextInterface>()

  return (
    <PayScheduleCreateForm
      companyId={ensureRequired(companyId)}
      showCancelButton={false}
      onEvent={onEvent}
    />
  )
}
