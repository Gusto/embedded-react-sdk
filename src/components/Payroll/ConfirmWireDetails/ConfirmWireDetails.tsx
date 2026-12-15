import { createMachine } from 'robot3'
import { useMachine } from 'react-robot'
import { Suspense, useRef, useState } from 'react'
import { useWireInRequestsListSuspense } from '@gusto/embedded-api/react-query/wireInRequestsList'
import { ConfirmWireDetailsBanner } from './ConfirmWireDetailsBanner'
import { confirmWireDetailsMachine } from './confirmWireDetailsStateMachine'
import {
  WireInstructionsContextual,
  type ConfirmWireDetailsContextInterface,
} from './ConfirmWireDetailsComponents'
import type { ConfirmationAlert, ConfirmWireDetailsProps } from './types'
export type { ConfirmWireDetailsComponentType } from './types'
import styles from './ConfirmWireDetails.module.scss'
import { BaseComponent, BaseBoundaries } from '@/components/Base'
import { useComponentContext } from '@/contexts/ComponentAdapter/useComponentContext'
import { FlowContext } from '@/components/Flow/useFlow'
import { payrollWireEvents, type EventType } from '@/shared/constants'

/**
 * Wire transfer confirmation workflow for payroll funding.
 *
 * Displays a banner when wire transfers are awaiting funds and walks the user
 * through viewing wire instructions and confirming transfer details via a modal.
 *
 * @events
 * | Event | Description | Data |
 * | ----- | ----------- | ---- |
 * | `payroll/wire/startTransfer` | User initiates the wire transfer flow | — |
 * | `payroll/wire/instructions/select` | User selects a wire-in request from the instructions screen | `{ selectedWireInId: string }` |
 * | `payroll/wire/instructions/done` | User completes viewing wire instructions | `{ selectedWireInId: string }` |
 * | `payroll/wire/instructions/cancel` | User cancels viewing wire instructions | — |
 * | `payroll/wire/form/done` | User completes the wire confirmation form | `{ wireInRequest: WireInRequest }` |
 * | `payroll/wire/form/cancel` | User cancels the wire confirmation form | — |
 *
 * @param props - {@link ConfirmWireDetailsProps}
 * @returns The wire confirmation banner and modal flow.
 * @public
 *
 * @example
 * ```tsx
 * import { Payroll } from '@gusto/embedded-react-sdk'
 *
 * function MyComponent() {
 *   return (
 *     <Payroll.ConfirmWireDetails
 *       companyId="your-company-id"
 *       wireInId="your-wire-in-id"
 *       onEvent={() => {}}
 *     />
 *   )
 * }
 * ```
 */
export function ConfirmWireDetails({ onEvent, ...props }: ConfirmWireDetailsProps) {
  return (
    <BaseComponent {...props} onEvent={onEvent}>
      <Root {...props} onEvent={onEvent} />
    </BaseComponent>
  )
}

function isConfirmationAlertPayload(
  data: unknown,
): data is { confirmationAlert: ConfirmationAlert } {
  return (
    typeof data === 'object' &&
    data !== null &&
    'confirmationAlert' in data &&
    typeof data.confirmationAlert === 'object' &&
    data.confirmationAlert !== null &&
    'title' in data.confirmationAlert &&
    typeof data.confirmationAlert.title === 'string'
  )
}

function Root({ companyId, wireInId, onEvent, LoaderComponent }: ConfirmWireDetailsProps) {
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [sessionCount, setSessionCount] = useState(0)
  const [confirmationAlert, setConfirmationAlert] = useState<ConfirmationAlert>()

  function handleEvent(type: EventType, data?: unknown) {
    if (type === payrollWireEvents.PAYROLL_WIRE_START_TRANSFER) {
      setConfirmationAlert(undefined)
      setSessionCount(count => count + 1)
      setIsModalOpen(true)
    }

    if (
      type === payrollWireEvents.PAYROLL_WIRE_INSTRUCTIONS_CANCEL ||
      type === payrollWireEvents.PAYROLL_WIRE_FORM_CANCEL
    ) {
      setIsModalOpen(false)
    }

    if (type === payrollWireEvents.PAYROLL_WIRE_FORM_DONE) {
      if (isConfirmationAlertPayload(data)) {
        setConfirmationAlert(data.confirmationAlert)
      }
      setIsModalOpen(false)
    }

    onEvent(type, data)
  }

  return (
    <>
      <ConfirmWireDetailsBanner
        companyId={companyId}
        wireInId={wireInId}
        onStartWireTransfer={() => {
          handleEvent(payrollWireEvents.PAYROLL_WIRE_START_TRANSFER)
        }}
        onEvent={onEvent}
        confirmationAlert={confirmationAlert}
        LoaderComponent={LoaderComponent}
      />
      {sessionCount > 0 && (
        <WireSession
          key={sessionCount}
          isOpen={isModalOpen}
          companyId={companyId}
          wireInId={wireInId}
          onEvent={handleEvent}
          onClose={() => {
            setIsModalOpen(false)
          }}
        />
      )}
    </>
  )
}

interface WireSessionProps {
  isOpen: boolean
  companyId: string
  wireInId?: string
  onEvent: (type: EventType, data?: unknown) => void
  onClose: () => void
}

function WireSession({ isOpen, companyId, wireInId, onEvent, onClose }: WireSessionProps) {
  const { Modal, LoadingSpinner } = useComponentContext()
  const modalContainerRef = useRef<HTMLDivElement>(null)

  const { data: wireInRequestsData } = useWireInRequestsListSuspense({
    companyUuid: companyId,
  })
  const firstWaitingRequestId = (wireInRequestsData.wireInRequestList || []).find(
    request => request.status === 'awaiting_funds',
  )?.uuid

  const [machine] = useState(() =>
    createMachine(
      'wireInstructions',
      confirmWireDetailsMachine,
      (): ConfirmWireDetailsContextInterface => ({
        component: WireInstructionsContextual,
        companyId,
        wireInId,
        selectedWireInId: wireInId ?? firstWaitingRequestId,
        onEvent,
        modalContainerRef,
      }),
    ),
  )
  const [current, send] = useMachine(machine)

  function handleEvent(type: EventType, data?: unknown) {
    send({ type, payload: data })
    onEvent(type, data)
  }

  const flowContext: ConfirmWireDetailsContextInterface = {
    ...current.context,
    onEvent: handleEvent,
  }

  const CurrentComponent = current.context.component
  const Footer = CurrentComponent?.Footer || undefined

  return (
    <FlowContext.Provider value={flowContext}>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        containerRef={modalContainerRef}
        footer={
          Footer && (
            <BaseBoundaries>
              <Suspense
                fallback={
                  <div className={styles.footer}>
                    <LoadingSpinner size="sm" />
                  </div>
                }
              >
                <Footer onEvent={handleEvent} />
              </Suspense>
            </BaseBoundaries>
          )
        }
      >
        {CurrentComponent && <CurrentComponent />}
      </Modal>
    </FlowContext.Provider>
  )
}
