import { createMachine } from 'robot3'
import { useState } from 'react'
import {
  DeductionsListContextual,
  type DeductionsContextInterface,
} from './deductionsContextualComponents'
import { deductionsMachine } from './stateMachine'
import { Flow } from '@/components/Flow/Flow'
import { BaseBoundaries, type BaseComponentInterface } from '@/components/Base/Base'
import { useComponentDictionary, useI18n } from '@/i18n'

/**
 * Props for {@link Deductions}.
 *
 * @public
 */
export interface DeductionsProps extends BaseComponentInterface<'Employee.Deductions'> {
  /** The associated employee identifier. */
  employeeId: string
}

/**
 * Onboarding step for collecting an employee's post-tax deductions and court-ordered garnishments.
 *
 * @remarks
 * Renders the employee's current deductions as a list, with an empty state when none exist. Users add or edit deductions inline — post-tax custom deductions or court-ordered garnishments — and can complete the step with or without any active deductions.
 *
 * @events
 * | Event | Description | Data |
 * | ----- | ----------- | ---- |
 * | `employee/deductions/add` | Fired when the user opens the form to add a new deduction | — |
 * | `employee/deductions/edit` | Fired when the user opens the form to edit an existing deduction | The matching `Garnishment` |
 * | `employee/deductions/created` | Fired after a new deduction is saved | The created `Garnishment` |
 * | `employee/deductions/updated` | Fired after an existing deduction is updated | The updated `Garnishment` |
 * | `employee/deductions/deleted` | Fired after a deduction is deleted and others remain | The deleted `Garnishment` |
 * | `employee/deductions/deletedEmpty` | Fired after the last deduction is deleted, leaving none | — |
 * | `employee/deductions/cancel` | Fired when the user cancels the form while other deductions exist | — |
 * | `employee/deductions/cancelEmpty` | Fired when the user cancels the form and no deductions remain | — |
 * | `employee/deductions/done` | Fired when the step is complete and the parent flow can advance | — |
 *
 * @param props - See {@link DeductionsProps}.
 * @returns The deductions onboarding step.
 * @public
 * @group Block components
 *
 * @example
 * ```tsx
 * import { EmployeeOnboarding } from '@gusto/embedded-react-sdk'
 *
 * function MyComponent() {
 *   return (
 *     <EmployeeOnboarding.Deductions
 *       employeeId="4b3f930f-82cd-48a8-b797-798686e12e5e"
 *       onEvent={() => {}}
 *     />
 *   )
 * }
 * ```
 */
export function Deductions({ employeeId, dictionary, onEvent, LoaderComponent }: DeductionsProps) {
  return (
    <BaseBoundaries componentName="Employee.Deductions" LoaderComponent={LoaderComponent}>
      <DeductionsRoot
        employeeId={employeeId}
        dictionary={dictionary}
        onEvent={onEvent}
        LoaderComponent={LoaderComponent}
      />
    </BaseBoundaries>
  )
}

function DeductionsRoot(props: DeductionsProps) {
  useComponentDictionary('Employee.Deductions', props.dictionary)
  useI18n('Employee.Deductions')

  // Remount and reset all state if employeeId ever changes.
  return <DeductionsFlowMachine key={props.employeeId} {...props} />
}

function DeductionsFlowMachine({ employeeId, onEvent, LoaderComponent }: DeductionsProps) {
  // Built once via a lazy useState initializer. `LoaderComponent` only seeds the initial context:
  // a fresh component reference on every render would otherwise rebuild the machine and drop the
  // user back to the deductions list.
  const [machine] = useState(() =>
    createMachine('list', deductionsMachine, (initialContext: DeductionsContextInterface) => ({
      ...initialContext,
      component: DeductionsListContextual,
      employeeId,
      LoaderComponent,
    })),
  )

  return <Flow machine={machine} onEvent={onEvent} />
}
