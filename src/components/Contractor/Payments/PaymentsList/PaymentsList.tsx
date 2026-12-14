import { useState, useMemo, useCallback } from 'react'
import { keepPreviousData } from '@tanstack/react-query'
import { useContractorPaymentGroupsGetList } from '@gusto/embedded-api/react-query/contractorPaymentGroupsGetList'
import { useInformationRequestsGetInformationRequestsSuspense } from '@gusto/embedded-api/react-query/informationRequestsGetInformationRequests'
import { InformationRequestStatus } from '@gusto/embedded-api/models/components/informationrequest'
import type { InternalAlert, PaymentsListAlertKey } from '../types'
import { PaymentsListPresentation } from './PaymentsListPresentation'
import { useComponentDictionary } from '@/i18n'
import { BaseComponent, BaseLayout, type BaseComponentInterface } from '@/components/Base'
import { componentEvents } from '@/shared/constants'
import { formatDateToStringDate } from '@/helpers/dateFormatting'
import { usePagination } from '@/hooks/usePagination/usePagination'

/**
 * Props for {@link PaymentsList}.
 *
 * @public
 */
export interface PaymentsListProps extends BaseComponentInterface<'Contractor.Payments.PaymentsList'> {
  /** UUID of the company whose contractor payment groups should be listed. */
  companyId: string
}

/**
 * Props for the flow-internal {@link PaymentsListInternal}, which layers
 * flow-injected alerts on top of the public {@link PaymentsListProps}.
 *
 * @internal
 */
export interface PaymentsListInternalProps extends PaymentsListProps {
  /** Flow-injected alerts (e.g. wire-transfer confirmation, payment cancellation). */
  alerts?: InternalAlert<PaymentsListAlertKey>[]
}

/**
 * Displays a list of contractor payment groups for a company.
 *
 * Supports viewing payment history, creating new payments, recording historical payments, and filtering by date range.
 * Surfaces alerts for pending information requests and wire transfer requirements.
 *
 * @events
 * | Event | Description | Data |
 * | ----- | ----------- | ---- |
 * | `contractor/payments/create` | User chooses to create a new payment | — |
 * | `contractor/historicalPayments/create` | User chooses to record a historical payment | — |
 * | `contractor/payments/view` | User selects a payment group to view | `{ paymentId: string }` |
 * | `contractor/payments/rfi/respond` | User clicks to respond to an information request alert | — |
 *
 * @param props - Component props.
 * @returns The rendered payments list.
 * @public
 */
export function PaymentsList(props: PaymentsListProps) {
  return <PaymentsListInternal {...props} />
}

/**
 * Flow-internal entry point for {@link PaymentsList} that accepts flow-injected
 * alerts. Partners use {@link PaymentsList}; flows render this directly.
 *
 * @internal
 */
export function PaymentsListInternal(props: PaymentsListInternalProps) {
  return (
    <BaseComponent {...props}>
      <Root {...props}>{props.children}</Root>
    </BaseComponent>
  )
}

const calculateDateRange = (months: number = 3) => {
  const endDate = new Date()
  const startDate = new Date()

  startDate.setMonth(startDate.getMonth() - months)
  //Max range allowed by the API is 12 months
  endDate.setMonth(endDate.getMonth() + (12 - months))

  return {
    startDate: formatDateToStringDate(startDate) ?? '',
    endDate: formatDateToStringDate(endDate) ?? '',
  }
}

const Root = ({
  className,
  companyId,
  dictionary,
  onEvent,
  alerts,
  LoaderComponent,
}: PaymentsListInternalProps) => {
  useComponentDictionary('Contractor.Payments.PaymentsList', dictionary)

  const [numberOfMonths, setNumberOfMonths] = useState(3)
  const { currentPage, itemsPerPage, getPaginationProps } = usePagination()

  const { startDate, endDate } = useMemo(() => calculateDateRange(numberOfMonths), [numberOfMonths])

  const { data, isFetching } = useContractorPaymentGroupsGetList(
    {
      companyId,
      startDate,
      endDate,
      page: currentPage,
      per: itemsPerPage,
    },
    { placeholderData: keepPreviousData, throwOnError: true },
  )
  const contractorPayments = data?.contractorPaymentGroupWithBlockers || []

  const { data: informationRequestsData } = useInformationRequestsGetInformationRequestsSuspense({
    companyUuid: companyId,
  })
  const informationRequests = informationRequestsData.informationRequests ?? []

  const hasUnresolvedWireInRequests = useMemo(() => {
    return contractorPayments.some(payment => {
      const creditBlockers = payment.creditBlockers || []
      return creditBlockers.some(blocker => {
        if (blocker.status !== 'unresolved') return false
        const wireOption = blocker.unblockOptions?.find(
          option => option.unblockType === 'submit_wire',
        )
        return wireOption && 'metadata' in wireOption && wireOption.metadata.wireInRequestUuid
      })
    })
  }, [contractorPayments])

  const handleRespondToRfi = useCallback(() => {
    onEvent(componentEvents.CONTRACTOR_PAYMENT_RFI_RESPOND)
  }, [onEvent])

  const rfiAlerts = useMemo(() => {
    const rfiAlertsArray: InternalAlert<PaymentsListAlertKey>[] = []

    const hasPendingResponseRfis = informationRequests.some(
      request => request.status === InformationRequestStatus.PendingResponse,
    )
    const hasPendingReviewRfis = informationRequests.some(
      request => request.status === InformationRequestStatus.PendingReview,
    )

    if (hasPendingResponseRfis) {
      rfiAlertsArray.push({
        type: 'error',
        title: 'rfiPendingResponseTitle',
        content: 'rfiPendingResponseDescription',
        onAction: handleRespondToRfi,
        actionLabel: 'rfiRespondCta',
      })
    } else if (hasPendingReviewRfis) {
      rfiAlertsArray.push({
        type: 'info',
        title: 'rfiPendingReviewTitle',
        content: 'rfiPendingReviewDescription',
      })
    }

    return rfiAlertsArray
  }, [informationRequests, handleRespondToRfi])

  const onCreatePayment = () => {
    onEvent(componentEvents.CONTRACTOR_PAYMENT_CREATE)
  }

  const onCreateHistoricalPayment = () => {
    onEvent(componentEvents.CONTRACTOR_HISTORICAL_PAYMENT_CREATE)
  }

  const handleDateRangeChange = (numberOfMonths: number) => {
    setNumberOfMonths(numberOfMonths)
  }

  const onViewPayment = (paymentId: string) => {
    onEvent(componentEvents.CONTRACTOR_PAYMENT_VIEW, { paymentId })
  }

  const allAlerts = useMemo(() => {
    return [...rfiAlerts, ...(alerts || [])]
  }, [rfiAlerts, alerts])

  if (!data) {
    return <BaseLayout isLoading LoaderComponent={LoaderComponent} />
  }

  const paginationProps = getPaginationProps(data.httpMeta.response.headers, isFetching)

  return (
    <PaymentsListPresentation
      className={className}
      contractorPayments={contractorPayments}
      numberOfMonths={numberOfMonths}
      onCreatePayment={onCreatePayment}
      onCreateHistoricalPayment={onCreateHistoricalPayment}
      onDateRangeChange={handleDateRangeChange}
      onViewPayment={onViewPayment}
      alerts={allAlerts}
      companyId={companyId}
      hasUnresolvedWireInRequests={hasUnresolvedWireInRequests}
      onEvent={onEvent}
      paginationProps={paginationProps}
    />
  )
}
