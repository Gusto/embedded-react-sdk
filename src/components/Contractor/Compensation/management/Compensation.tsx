import { createMachine } from 'robot3'
import { useState } from 'react'
import { CardContextual, type CompensationContextInterface } from './CompensationComponents'
import { compensationStateMachine } from './compensationStateMachine'
import { Flow } from '@/components/Flow/Flow'
import { BaseBoundaries, type BaseComponentInterface } from '@/components/Base'
import { useComponentDictionary } from '@/i18n/I18n'
import { useI18n } from '@/i18n'

/**
 * Props for {@link Compensation}.
 *
 * @public
 */
export interface CompensationProps extends BaseComponentInterface<'Contractor.Management.Compensation'> {
  /** The associated contractor identifier. */
  contractorId: string
}

function CompensationFlow(props: CompensationProps) {
  useI18n('Contractor.Management.Compensation')

  // Remount and reset all state if contractorId ever changes.
  return <CompensationFlowMachine key={props.contractorId} {...props} />
}

function CompensationFlowMachine({ contractorId, onEvent, LoaderComponent }: CompensationProps) {
  // Built once via a lazy useState initializer. `LoaderComponent` only seeds the initial context:
  // a partner passing a fresh component reference on every render would otherwise rebuild the
  // machine and drop the user back to the read-view card.
  const [machine] = useState(() =>
    createMachine('card', compensationStateMachine, (ctx: CompensationContextInterface) => ({
      ...ctx,
      component: CardContextual,
      contractorId,
      successAlert: null,
      LoaderComponent,
    })),
  )

  return <Flow machine={machine} onEvent={onEvent} />
}

/**
 * Management surface for viewing and editing a contractor's compensation after onboarding.
 *
 * @remarks
 * Drives the read-view card and edit form via an internal state machine.
 * Emits events on the supplied `onEvent` handler when the user requests an
 * edit, saves changes, or cancels.
 *
 * @events
 * | Event | Description | Data |
 * | ----- | ----------- | ---- |
 * | `contractor/management/compensation/editRequested` | Fired when the user clicks Edit on the read-view card | `{ contractorId: string }` |
 * | `contractor/management/compensation/updated` | Fired after compensation is successfully saved | {@link APIModels.Contractor} |
 * | `contractor/management/compensation/editCancelled` | Fired when the user cancels editing | — |
 *
 * @param props - See {@link CompensationProps}.
 * @returns The contractor compensation management surface.
 * @public
 */
export function Compensation({
  dictionary,
  FallbackComponent,
  LoaderComponent,
  ...props
}: CompensationProps) {
  useComponentDictionary('Contractor.Management.Compensation', dictionary)
  return (
    <BaseBoundaries
      componentName="Contractor.Management.Compensation"
      FallbackComponent={FallbackComponent}
      LoaderComponent={LoaderComponent}
    >
      <CompensationFlow LoaderComponent={LoaderComponent} {...props} />
    </BaseBoundaries>
  )
}
