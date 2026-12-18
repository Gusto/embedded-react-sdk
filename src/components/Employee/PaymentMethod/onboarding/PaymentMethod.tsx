import { createMachine } from 'robot3'
import { useState } from 'react'
import type { OnboardingContextInterface } from '../../OnboardingFlow/OnboardingFlowComponents'
import type { PaymentMethodContextInterface } from './PaymentMethodComponents'
import { ListViewContextual } from './PaymentMethodComponents'
import { paymentMethodStateMachine } from './paymentMethodStateMachine'
import { Flow } from '@/components/Flow/Flow'
import { useFlow } from '@/components/Flow/useFlow'
import { BaseBoundaries, type BaseComponentInterface } from '@/components/Base'
import { useComponentDictionary } from '@/i18n/I18n'
import { useI18n } from '@/i18n'
import { ensureRequired } from '@/helpers/ensureRequired'

/**
 * Props for {@link PaymentMethod}.
 *
 * @public
 */
export interface PaymentMethodProps extends BaseComponentInterface<'Employee.PaymentMethod'> {
  /** The associated employee identifier. */
  employeeId: string
  /** Not used — onboarding payment method editing operates on live data. */
  defaultValues?: never
  /** Whether the current viewer is an admin. Defaults to `false`. */
  isAdmin?: boolean
}

function PaymentMethodFlow(props: PaymentMethodProps) {
  useI18n('Employee.PaymentMethod')

  // Remount and reset all state if the employee or the viewer's admin status ever changes.
  return (
    <PaymentMethodFlowMachine key={`${props.employeeId}:${String(props.isAdmin)}`} {...props} />
  )
}

function PaymentMethodFlowMachine({
  employeeId,
  isAdmin = false,
  onEvent,
  LoaderComponent,
}: PaymentMethodProps) {
  // Built once via a lazy useState initializer. `LoaderComponent` only seeds the initial context:
  // a fresh component reference on every render would otherwise rebuild the machine and drop the
  // user back to the payment method list.
  const [machine] = useState(() =>
    createMachine(
      'list',
      paymentMethodStateMachine,
      (initialContext: PaymentMethodContextInterface) => ({
        ...initialContext,
        component: ListViewContextual,
        employeeId,
        isAdmin,
        LoaderComponent,
      }),
    ),
  )

  return <Flow machine={machine} onEvent={onEvent} />
}

/**
 * Onboarding step for setting up an employee's payment method.
 *
 * @remarks
 * Lets the employee (or admin acting on their behalf) choose between Direct
 * Deposit and Check, add bank accounts, and configure split-paycheck
 * allocations across multiple accounts.
 *
 * @events
 * | Event | Description | Data |
 * | ----- | ----------- | ---- |
 * | `employee/paymentMethod/updated` | Fired after the payment method is saved | The updated payment method |
 * | `employee/paymentMethod/done` | Fired when payment method setup is complete and the parent flow can advance | — |
 * | `employee/bankAccount/created` | Fired after a bank account is successfully added | The created bank account |
 * | `employee/bankAccount/deleted` | Fired after a bank account is successfully removed | — |
 *
 * @param props - See {@link PaymentMethodProps}.
 * @returns The payment method onboarding step.
 * @public
 *
 * @example
 * ```tsx
 * import { EmployeeOnboarding } from '@gusto/embedded-react-sdk'
 *
 * function MyComponent() {
 *   return (
 *     <EmployeeOnboarding.PaymentMethod
 *       employeeId="4b3f930f-82cd-48a8-b797-798686e12e5e"
 *       onEvent={() => {}}
 *     />
 *   )
 * }
 * ```
 */
export function PaymentMethod({
  dictionary,
  FallbackComponent,
  LoaderComponent,
  ...props
}: PaymentMethodProps) {
  useComponentDictionary('Employee.PaymentMethod', dictionary)
  return (
    <BaseBoundaries
      componentName="Employee.PaymentMethod"
      FallbackComponent={FallbackComponent}
      LoaderComponent={LoaderComponent}
    >
      <PaymentMethodFlow LoaderComponent={LoaderComponent} {...props} />
    </BaseBoundaries>
  )
}

/** @internal */
export function PaymentMethodContextual() {
  const { employeeId, onEvent, isAdmin, LoaderComponent } = useFlow<OnboardingContextInterface>()
  return (
    <PaymentMethod
      employeeId={ensureRequired(employeeId)}
      onEvent={onEvent}
      isAdmin={isAdmin}
      LoaderComponent={LoaderComponent}
    />
  )
}
