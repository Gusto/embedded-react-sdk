import { createMachine } from 'robot3'
import { useMemo } from 'react'
import type { CompensationContextInterface } from '../CompensationComponents'
import {
  compensationFlowBlockComponents,
  compensationFlowStateMachine,
  type CompensationFlowBlock,
} from './compensationFlowStateMachine'
import { Flow } from '@/components/Flow/Flow'
import { BaseBoundaries, type BaseComponentInterface } from '@/components/Base'
import { useComponentDictionary } from '@/i18n/I18n'
import { useI18n } from '@/i18n'

/**
 * Props shared by every {@link CompensationFlow} starting block.
 *
 * @public
 */
export interface CompensationFlowBaseProps extends BaseComponentInterface<'Employee.Management.Compensation'> {
  /** The associated employee identifier. */
  employeeId: string
}

/**
 * Props for {@link CompensationFlow}.
 *
 * @remarks
 * `initialBlock` picks the block the flow opens on. `'edit'` also needs the `jobId` of the job to
 * edit, such as the `jobId` from the {@link CompensationCard}
 * `employee/management/compensation/card/editRequested` payload.
 *
 * @public
 */
export type CompensationFlowProps = CompensationFlowBaseProps &
  (
    | {
        /** Opens the edit-compensation form for `jobId`. */
        initialBlock: Extract<CompensationFlowBlock, 'edit'>
        /** The id of the job whose compensation is being edited. */
        jobId: string
      }
    | {
        /** The block the flow opens on. `'history'` requires the `compensationHistory` unstable feature flag. */
        initialBlock: Exclude<CompensationFlowBlock, 'edit'>
      }
  )

function CompensationFlowMachine(props: CompensationFlowProps) {
  useI18n('Employee.Management.Compensation')
  const { employeeId, initialBlock, onEvent, LoaderComponent } = props
  const jobId = props.initialBlock === 'edit' ? props.jobId : null

  const machine = useMemo(
    () =>
      createMachine(
        initialBlock,
        compensationFlowStateMachine,
        (ctx: CompensationContextInterface) => ({
          ...ctx,
          component: compensationFlowBlockComponents[initialBlock],
          employeeId,
          currentJobId: jobId,
          LoaderComponent,
        }),
      ),
    [initialBlock, employeeId, jobId, LoaderComponent],
  )

  return <Flow machine={machine} onEvent={onEvent} />
}

/**
 * Flow for the compensation blocks a {@link CompensationCard} leads to: editing a job's
 * compensation, adding a first job, adding another job, and viewing compensation history.
 *
 * @remarks
 * The flow renders the destination blocks only, never the card. It opens on `initialBlock`, so
 * pair it with {@link CompensationCard} by mapping the card's `*Requested` event to the matching
 * block. Every event the blocks emit is forwarded to `onEvent`. The flow stays on the block after
 * a submit or cancel, so listen for those events to navigate away.
 *
 * | Card event | `initialBlock` |
 * | ---------- | -------------- |
 * | `employee/management/compensation/card/editRequested` | `'edit'`, with the payload's `jobId` |
 * | `employee/management/compensation/card/addRequested` | `'addJob'` |
 * | `employee/management/compensation/card/addAnotherRequested` | `'addAnotherJob'` |
 * | `employee/management/compensation/card/historyRequested` | `'history'` |
 *
 * The `'history'` block requires the `compensationHistory` unstable feature flag.
 *
 * Each block is also exported on its own: {@link CompensationEditForm},
 * {@link CompensationAddJobForm}, {@link CompensationAddAnotherJobForm}, and
 * {@link CompensationHistory}.
 *
 * @events
 * | Event | Description | Data |
 * | ----- | ----------- | ---- |
 * | `employee/management/compensation/editForm/submitted` | Fired after an edit-compensation save completes | Updated `Compensation` entity |
 * | `employee/management/compensation/editForm/cancelled` | Fired when the user cancels the edit form | — |
 * | `employee/management/compensation/addJobForm/submitted` | Fired after the first job and compensation are saved | Updated `Compensation` entity |
 * | `employee/management/compensation/addJobForm/cancelled` | Fired when the user cancels the add-job form | — |
 * | `employee/management/compensation/addAnotherJobForm/submitted` | Fired after a secondary job and compensation are saved | Updated `Compensation` entity |
 * | `employee/management/compensation/addAnotherJobForm/cancelled` | Fired when the user cancels the add-another-job form | — |
 * | `employee/management/compensation/history/closed` | Fired when the user clicks "Back" in the compensation history view | `{ employeeId: string }` |
 *
 * @components
 * - {@link CompensationEditForm}
 * - {@link CompensationAddJobForm}
 * - {@link CompensationAddAnotherJobForm}
 * - {@link CompensationHistory}
 *
 * @param props - See {@link CompensationFlowProps}.
 * @returns The compensation block named by `initialBlock`.
 * @public
 * @group Flow components
 *
 * @example
 * ```tsx title="App.tsx"
 * import { EmployeeManagement } from '@gusto/embedded-react-sdk'
 *
 * function EditCompensationPage({ employeeId, jobId }: { employeeId: string; jobId: string }) {
 *   return (
 *     <EmployeeManagement.CompensationFlow
 *       employeeId={employeeId}
 *       initialBlock="edit"
 *       jobId={jobId}
 *       onEvent={() => {}}
 *     />
 *   )
 * }
 * ```
 */
export function CompensationFlow({
  dictionary,
  FallbackComponent,
  ...props
}: CompensationFlowProps) {
  useComponentDictionary('Employee.Management.Compensation', dictionary)
  return (
    <BaseBoundaries
      componentName="Employee.Management.CompensationFlow"
      FallbackComponent={FallbackComponent}
      LoaderComponent={props.LoaderComponent}
    >
      <CompensationFlowMachine {...props} />
    </BaseBoundaries>
  )
}
