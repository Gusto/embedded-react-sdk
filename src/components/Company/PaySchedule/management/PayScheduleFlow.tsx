import { createMachine } from 'robot3'
import { useState } from 'react'
import { usePaySchedulesGetAllSuspense } from '@gusto/embedded-api/react-query/paySchedulesGetAll'
import { payScheduleManagementStateMachine } from './payScheduleManagementStateMachine'
import type { PayScheduleManagementContextInterface } from './PayScheduleManagementComponents'
import {
  PayScheduleOverviewContextual,
  PayScheduleCreateFormContextual,
} from './PayScheduleManagementComponents'
import type { BaseComponentInterface } from '@/components/Base'
import { BaseComponent, useBase } from '@/components/Base'
import type { BaseComponentKeys } from '@/components/Base/Base'
import { useI18n } from '@/i18n'
import { useComponentDictionary } from '@/i18n/I18n'
import { pickNamespaceDictionary } from '@/i18n/pickNamespaceDictionary'
import { Flow } from '@/components/Flow/Flow'
import { useUnstableFeature } from '@/contexts/UnstableFeaturesProvider/useUnstableFeature'
import type { DeepPartial, Resources, SupportedLanguages } from '@/types/Helpers'

/**
 * Translation overrides for {@link PayScheduleFlow}, covering its own namespace,
 * `Company.Management.AutoPilotDialog` — the AutoPilot dialog is rendered by the overview
 * and has no standalone `dictionary` prop of its own — and
 * `Company.Management.PayScheduleAssignment`.
 *
 * @alpha
 */
export type PayScheduleDictionary = {
  [Lang in SupportedLanguages]?: {
    'Company.Management.PaySchedule'?: DeepPartial<Resources['Company.Management.PaySchedule']>
    'Company.Management.AutoPilotDialog'?: DeepPartial<
      Resources['Company.Management.AutoPilotDialog']
    >
    'Company.Management.PayScheduleAssignment'?: DeepPartial<
      Resources['Company.Management.PayScheduleAssignment']
    >
  }
}

/**
 * Props for {@link PayScheduleFlow}.
 *
 * @alpha
 */
export interface PayScheduleFlowProps extends Omit<
  BaseComponentInterface<'Company.Management.PaySchedule'>,
  'dictionary'
> {
  /** Company whose pay schedule is managed. */
  companyId: string
  /** Shows the AutoPilot row and its Edit action. */
  enableAutoPilot?: boolean
  /** Shows the Manage action. */
  enableMultipleSchedules?: boolean
  /** Overrides for this flow's i18n strings, including the AutoPilot dialog's. */
  dictionary?: PayScheduleDictionary
}

/**
 * The pay schedule overview, schedule forms and employee assignment screens as a single
 * management surface.
 *
 * @remarks
 * Does not render `PaySchedulesCard`; mount the card separately and route its
 * `company/management/paySchedule/editRequested` event to this flow, as
 * `CompanyManagement.DashboardFlow` does.
 *
 * The overview is the resting screen. Editing a schedule, adding one, and assigning employees
 * all return to it, and it shows its own success alert after an assignment, so the flow raises
 * no completion event. Leaving the flow is up to the surrounding app. AutoPilot opens as a
 * dialog over the overview and needs no routing of its own.
 *
 * Opens on the create form when the company has no schedule yet, without a Cancel action since
 * there is nothing to return to.
 *
 * Events emitted by the blocks bubble up through the single `onEvent` handler.
 *
 * Requires the `managePaySchedules` unstable feature flag; mounting it without the flag throws.
 *
 * @events
 * | Event | Description | Data |
 * | ----- | ----------- | ---- |
 * | `paySchedule/update` | A schedule's Edit action was used | `{ uuid: string }` |
 * | `paySchedule/updated` | A schedule was saved | `{ paySchedule: PayScheduleShow }` |
 * | `paySchedule/created` | A schedule was created | `{ paySchedule: PayScheduleShow }` |
 * | `CANCEL` | Cancel was used on a schedule form | — |
 * | `paySchedule/management/manageAssignment` | The Manage action was used | — |
 * | `paySchedule/management/assignment/typeSelected` | An assignment type was chosen | `{ type: 'single' \| 'hourly_salaried' \| 'by_department' \| 'by_employee' }` |
 * | `paySchedule/management/assignment/scheduleSelected` | The user continued to review with their picks | The picks for the assignment type |
 * | `paySchedule/create` | The user chose to add a pay schedule while assigning | The current picks plus `assignmentType` |
 * | `paySchedule/management/assignment/back` | The user went back from choosing schedules | The current picks |
 * | `paySchedule/management/assignment/cancel` | The user backed out of choosing a type | — |
 * | `paySchedule/management/assignment/assigned` | The assignment was submitted | The submitted selection (`type` plus its schedule uuids) and `employeeChanges` |
 * | `paySchedule/management/autoPilotEdit` | An AutoPilot Edit action was used and the dialog opened | `{ schedule: PayScheduleShow }` |
 * | `paySchedule/management/autoPilotEnabled` | AutoPilot was enabled from the dialog | Updated `PayScheduleShow` entity |
 * | `paySchedule/management/autoPilotDisabled` | AutoPilot was disabled from the dialog | Updated `PayScheduleShow` entity |
 * | `paySchedule/management/autoPilotDismissed` | The dialog was closed without a change | — |
 * | `paySchedule/management/alertDismissed` | The success alert was dismissed | — |
 *
 * @components
 * {@link PayScheduleOverview} - Lists the schedules, how employees are assigned to them, and the actions to change either.
 * {@link PayScheduleEditForm} - Edits an existing schedule.
 * {@link PayScheduleCreateForm} - Creates a schedule, first or during assignment.
 * {@link PayScheduleAssignmentTypeSelect} - Chooses how employees are grouped for assignment.
 * {@link PayScheduleAssignmentForm} - Picks a schedule per group, then reviews and submits.
 *
 * @param props - See {@link PayScheduleFlowProps}.
 * @returns The pay schedule surface.
 * @alpha
 *
 * @example
 * ```tsx title="App.tsx"
 * import { CompanyManagement, GustoProvider } from '@gusto/embedded-react-sdk'
 *
 * function MyApp() {
 *   return (
 *     <GustoProvider config={{ baseUrl: '/api/gusto/' }} unstableFeatures={{ managePaySchedules: true }}>
 *       <CompanyManagement.PayScheduleFlow
 *         companyId="a007e1ab-3595-43c2-ab4b-af7a5af2e365"
 *         enableMultipleSchedules
 *         onEvent={() => {}}
 *       />
 *     </GustoProvider>
 *   )
 * }
 * ```
 */
export const PayScheduleFlow = ({
  companyId,
  enableAutoPilot,
  enableMultipleSchedules,
  dictionary,
  ...props
}: PayScheduleFlowProps) => {
  useUnstableFeature('managePaySchedules', { throwIfDisabled: true })

  return (
    <BaseComponent {...props}>
      <Root
        key={companyId}
        companyId={companyId}
        enableAutoPilot={enableAutoPilot}
        enableMultipleSchedules={enableMultipleSchedules}
        dictionary={dictionary}
      />
    </BaseComponent>
  )
}

function Root({
  companyId,
  enableAutoPilot,
  enableMultipleSchedules,
  dictionary,
}: Omit<PayScheduleFlowProps, BaseComponentKeys>) {
  useI18n('Company.Management.PaySchedule')
  useComponentDictionary(
    'Company.Management.PaySchedule',
    pickNamespaceDictionary(dictionary, 'Company.Management.PaySchedule'),
  )
  // AutoPilotDialog is an internal spoke off PayScheduleOverviewContextual, not standalone-
  // mountable, so PaySchedule's own dictionary covers this namespace too.
  useI18n('Company.Management.AutoPilotDialog')
  useComponentDictionary(
    'Company.Management.AutoPilotDialog',
    pickNamespaceDictionary(dictionary, 'Company.Management.AutoPilotDialog'),
  )
  useI18n('Company.Management.PayScheduleAssignment')
  useComponentDictionary(
    'Company.Management.PayScheduleAssignment',
    pickNamespaceDictionary(dictionary, 'Company.Management.PayScheduleAssignment'),
  )
  // The schedule form contextuals reuse the onboarding PayScheduleForm, whose translations
  // live under its own namespace and are otherwise never loaded from this flow.
  useI18n('Company.PaySchedule')
  const { onEvent } = useBase()
  const { data: paySchedules } = usePaySchedulesGetAllSuspense({ companyId })

  /**
   * Built once. Recomputing the initial routing or the machine after a later refetch (e.g. once
   * the first schedule is created) would re-seat the machine and orphan its interpreter.
   */
  const [machine] = useState(() => {
    const hasSchedules = (paySchedules.payScheduleShowResponse?.length ?? 0) > 0

    return createMachine(
      hasSchedules ? 'overview' : 'createSchedule',
      payScheduleManagementStateMachine,
      (initialContext: PayScheduleManagementContextInterface) => ({
        ...initialContext,
        component: hasSchedules ? PayScheduleOverviewContextual : PayScheduleCreateFormContextual,
        companyId,
        enableAutoPilot,
        enableMultipleSchedules,
        successAlert: null,
      }),
    )
  })

  return <Flow machine={machine} onEvent={onEvent} />
}
