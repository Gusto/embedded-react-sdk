import { useEffect, useMemo, useRef, useState } from 'react'
import { keepPreviousData } from '@tanstack/react-query'
import { usePayrollsList } from '@gusto/embedded-api/react-query/payrollsList'
import { usePaySchedulesGetAll } from '@gusto/embedded-api/react-query/paySchedulesGetAll'
import { usePaySchedulesGetPayPeriods } from '@gusto/embedded-api/react-query/paySchedulesGetPayPeriods'
import { usePayrollsSkipMutation } from '@gusto/embedded-api/react-query/payrollsSkip'
import { usePayrollsDeleteMutation } from '@gusto/embedded-api/react-query/payrollsDelete'
import { usePayrollsGetBlockers } from '@gusto/embedded-api/react-query/payrollsGetBlockers'
import { useWireInRequestsList } from '@gusto/embedded-api/react-query/wireInRequestsList'
import { PayrollType } from '@gusto/embedded-api/models/operations/postcompaniespayrollskipcompanyuuid'
import {
  ProcessingStatuses,
  QueryParamPayrollTypes,
} from '@gusto/embedded-api/models/operations/getv1companiescompanyidpayrolls'
import { PayrollTypes } from '@gusto/embedded-api/models/operations/getv1companiescompanyidpayperiods'
import {
  OffCycleReasonType,
  type Payroll,
} from '@gusto/embedded-api/models/components/unprocessedpayroll'
import type { PayScheduleShow } from '@gusto/embedded-api/models/components/payschedulelistitem'
import type { PayPeriod } from '@gusto/embedded-api/models/components/payperiod'
import type { WireInRequest } from '@gusto/embedded-api/models/components/wireinrequest'
import type { ApiPayrollBlocker } from '../../PayrollBlocker/payrollHelpers'
import { useDeletionPoll } from './useDeletionPoll'
import type { BaseHookReady, HookLoadingResult, HookSubmitResult } from '@/partner-hook-utils/types'
import { composeErrorHandler } from '@/partner-hook-utils/composeErrorHandler'
import { useBaseSubmit } from '@/components/Base/useBaseSubmit'
import { usePagination } from '@/hooks/usePagination/usePagination'
import {
  useDateRangeFilter,
  type UseDateRangeFilterResult,
} from '@/hooks/useDateRangeFilter/useDateRangeFilter'
import type { PaginationControlProps } from '@/components/Common/PaginationControl/PaginationControlTypes'
import { addDays, toRFCDate } from '@/helpers/dateFormatting'

const FUTURE_LOOKAHEAD_MONTHS = 3
const TRANSITION_LOOK_AHEAD_DAYS = 90
const HTTP_ACCEPTED = 202

const getDefaultStartDate = (): Date => new Date()

const getDefaultEndDate = (): Date => {
  const date = new Date()
  date.setMonth(date.getMonth() + FUTURE_LOOKAHEAD_MONTHS)
  return date
}

/**
 * Props for {@link usePayrollList}.
 *
 * @public
 */
export interface UsePayrollListProps {
  /** The associated company identifier. */
  companyId: string
}

/**
 * Outcome of {@link UsePayrollListReady.actions | a skip or delete action} on a payroll.
 *
 * @remarks
 * Neither endpoint returns an entity — skip replies `202 Accepted` and delete replies with an
 * empty body — so there is nothing server-returned to hand back. `payroll` is the record as it
 * appeared in the list when the action ran, which identifies what changed.
 *
 * @public
 */
export interface PayrollListActionResult {
  /** Identifier of the payroll the action applied to. */
  payrollId: string
  /** The payroll record the action applied to, as it appeared in the list beforehand. */
  payroll: Payroll
}

/**
 * Outcome of deleting a payroll with {@link UsePayrollListReady.actions | `actions.onDelete`}.
 *
 * @public
 */
export interface PayrollListDeleteResult extends PayrollListActionResult {
  /**
   * `'deleted'` once the payroll can no longer be read from the API. `'delete-requested'` when
   * the API accepted the delete but the payroll was still readable when polling stopped, or the
   * host unmounted first. A requested delete will still complete, but the payroll may appear in
   * API responses for a short time.
   */
  status: 'deleted' | 'delete-requested'
}

/**
 * Ready state of {@link usePayrollList}.
 *
 * @public
 */
export interface UsePayrollListReady extends BaseHookReady<
  {
    /** Unprocessed regular and off-cycle payrolls on the current page. */
    payrolls: Payroll[]
    /** The company's pay schedules, used to label each row's schedule. */
    paySchedules: PayScheduleShow[]
    /** Issues that must be resolved before any payroll can be run. */
    blockers: ApiPayrollBlocker[]
    /** Open wire-in requests, used to show funding status against a payroll. */
    wireInRequests: WireInRequest[]
  },
  {
    /** Whether the company has an unprocessed transition pay period within the next 90 days. */
    hasUnprocessedTransitions: boolean
    /** Identifier of the payroll currently being skipped, or `null` when no skip is in flight. */
    skippingPayrollId: string | null
    /**
     * Identifier of the payroll currently being deleted, or `null` when no delete is in flight.
     * Stays set after the API accepts the delete, until the payroll is confirmed gone.
     */
    deletingPayrollId: string | null
    /**
     * Whether the most recent delete was accepted but the payroll still existed when polling
     * stopped. The delete may still complete; the API has no deletion-failure signal.
     */
    deletionTimedOut: boolean
  }
> {
  /** Pagination controls for the current page of payrolls. */
  pagination: PaginationControlProps
  /** Date range filter applied to the list; changing it returns pagination to the first page. */
  dateRangeFilter: UseDateRangeFilterResult
  /** Actions that change a payroll's state. */
  actions: {
    /**
     * Skips the payroll's pay period. Resolves to the result, or `undefined` when the payroll
     * has no pay period to skip or the request failed — read `errorHandling.errors` for why.
     */
    onSkip: (payrollId: string) => Promise<HookSubmitResult<PayrollListActionResult> | undefined>
    /**
     * Deletes a cancellable off-cycle payroll. The API deletes asynchronously: once it accepts the
     * request, the payroll will be deleted.
     *
     * Resolves with `status: 'deleted'` once deletion is confirmed, meaning the payroll no longer
     * appears in API responses. Resolves with `status: 'delete-requested'` if the API accepted the
     * request but the payroll still existed when polling stopped (see `status.deletionTimedOut`)
     * or the host unmounted first. The payroll will still be deleted, but may appear in API
     * responses for a short time.
     *
     * Resolves to `undefined` when the payroll is not on the current page, another delete is in
     * progress, or the request or its follow-up check failed (read `errorHandling.errors`).
     */
    onDelete: (payrollId: string) => Promise<HookSubmitResult<PayrollListDeleteResult> | undefined>
  }
}

/**
 * Return type of {@link usePayrollList}.
 *
 * @public
 */
export type UsePayrollListResult = HookLoadingResult | UsePayrollListReady

/**
 * Fetches a company's upcoming (unprocessed) payrolls along with the pay schedules, blockers, and
 * wire-in requests needed to present them, and skips or deletes individual payrolls.
 *
 * @remarks
 * Queries unprocessed regular and off-cycle payrolls, including transition payrolls, which the API
 * returns as off-cycle with an `offCycleReason` of `Transition from old pay schedule`. The date
 * range is seeded with today through three months ahead and the end date cannot be moved past that
 * point; changing the range returns pagination to the first page. Previous rows stay rendered
 * while a new page or range loads, and `pagination.isFetching` flips to `true` during the request.
 *
 * `status.hasUnprocessedTransitions` reports whether a transition pay period falls within the next
 * 90 days. While one does, a regular payroll should not be run until the transition is resolved —
 * run or skip it through the off-cycle path first.
 *
 * Both actions resolve to `undefined` on failure rather than throwing; the error is added to
 * `errorHandling.errors`, which also carries any query error.
 *
 * @param props - See {@link UsePayrollListProps}.
 * @returns A {@link HookLoadingResult} while the first page is in flight, or a {@link UsePayrollListReady} once data has arrived.
 * @public
 *
 * @example
 * ```tsx
 * import { usePayrollList } from '@gusto/embedded-react-sdk'
 *
 * function UpcomingPayrolls({ companyId }: { companyId: string }) {
 *   const payrollList = usePayrollList({ companyId })
 *
 *   if (payrollList.isLoading) return <div>Loading...</div>
 *
 *   return (
 *     <ul>
 *       {payrollList.data.payrolls.map(({ payrollUuid, checkDate }) => {
 *         if (!payrollUuid) return null
 *
 *         return (
 *           <li key={payrollUuid}>
 *             {checkDate}
 *             <button
 *               disabled={payrollList.status.skippingPayrollId === payrollUuid}
 *               onClick={() => payrollList.actions.onSkip(payrollUuid)}
 *             >
 *               Skip
 *             </button>
 *           </li>
 *         )
 *       })}
 *     </ul>
 *   )
 * }
 * ```
 */
export function usePayrollList({ companyId }: UsePayrollListProps): UsePayrollListResult {
  const {
    error: submitError,
    setError: setSubmitError,
    baseSubmitHandler,
  } = useBaseSubmit('PayrollList')
  const { currentPage, itemsPerPage, getPaginationProps, resetPage } = usePagination()
  const [skippingPayrollId, setSkippingPayrollId] = useState<string | null>(null)
  const [deletingPayrollId, setDeletingPayrollId] = useState<string | null>(null)
  const [deletionTimedOut, setDeletionTimedOut] = useState(false)
  // ANTI-PATTERN: awaiting a polling task through a Promise. Normally track whether the task is
  // running in state, and let the `usePollingTask` callbacks update that state or call functions.
  // This bridge exists only so `onDelete` keeps resolving once the payroll is gone, preserving this
  // hook's public contract and its `baseSubmitHandler` error path. The unmount cleanup below settles
  // it too, because `usePollingTask` stops calling back once unmounted.
  const deletionSettleRef = useRef<{
    resolve: (outcome: 'deleted' | 'timedOut') => void
    reject: (error: unknown) => void
  } | null>(null)

  useEffect(() => {
    return () => {
      deletionSettleRef.current?.resolve('timedOut')
    }
  }, [])

  const dateRangeFilter = useDateRangeFilter({
    initialStartDate: getDefaultStartDate(),
    initialEndDate: getDefaultEndDate(),
    latestAllowedEndDate: getDefaultEndDate(),
    onFilterChange: resetPage,
  })

  const transitionLookAheadEndDate = useMemo(
    () => toRFCDate(addDays(new Date(), TRANSITION_LOOK_AHEAD_DAYS)),
    [],
  )

  const payrollsQuery = usePayrollsList(
    {
      companyId,
      processingStatuses: [ProcessingStatuses.Unprocessed],
      payrollTypes: [QueryParamPayrollTypes.Regular, QueryParamPayrollTypes.OffCycle],
      includeOffCycle: true,
      ...dateRangeFilter.getApiDateParams(),
      page: currentPage,
      per: itemsPerPage,
    },
    { placeholderData: keepPreviousData },
  )
  const paySchedulesQuery = usePaySchedulesGetAll({ companyId })
  const blockersQuery = usePayrollsGetBlockers({ companyUuid: companyId })
  const wiresQuery = useWireInRequestsList({ companyUuid: companyId })
  const transitionPayPeriodsQuery = usePaySchedulesGetPayPeriods({
    companyId,
    payrollTypes: PayrollTypes.Transition,
    endDate: transitionLookAheadEndDate,
  })

  const skipMutation = usePayrollsSkipMutation()
  const deleteMutation = usePayrollsDeleteMutation()

  const deletionPoll = useDeletionPoll({
    companyId,
    onDeleted: () => deletionSettleRef.current?.resolve('deleted'),
    onTimeout: () => deletionSettleRef.current?.resolve('timedOut'),
    onError: error => deletionSettleRef.current?.reject(error),
  })

  const errorHandling = composeErrorHandler(
    [payrollsQuery, paySchedulesQuery, blockersQuery, wiresQuery, transitionPayPeriodsQuery],
    { submitError, setSubmitError },
  )

  const payrolls = payrollsQuery.data?.payrollList ?? []

  const onSkip = async (payrollId: string) => {
    const payroll = payrolls.find(item => item.payrollUuid === payrollId)
    if (!payroll?.payPeriod) return undefined

    const payrollType =
      payroll.offCycleReason === OffCycleReasonType.TransitionFromOldPaySchedule
        ? PayrollType.TransitionFromOldPaySchedule
        : PayrollType.Regular

    let result: HookSubmitResult<PayrollListActionResult> | undefined
    setSkippingPayrollId(payrollId)
    try {
      await baseSubmitHandler(payroll, async target => {
        await skipMutation.mutateAsync({
          request: {
            companyUuid: companyId,
            requestBody: {
              payrollType,
              startDate: target.payPeriod?.startDate ?? undefined,
              endDate: target.payPeriod?.endDate ?? undefined,
              payScheduleUuid: target.payPeriod?.payScheduleUuid ?? undefined,
            },
          },
        })
        result = { mode: 'update', data: { payrollId, payroll: target } }
      })
    } finally {
      setSkippingPayrollId(null)
    }
    return result
  }

  const onDelete = async (payrollId: string) => {
    const payroll = payrolls.find(item => item.payrollUuid === payrollId)
    if (!payroll || deletingPayrollId !== null) return undefined

    let result: HookSubmitResult<PayrollListDeleteResult> | undefined
    setDeletingPayrollId(payrollId)
    setDeletionTimedOut(false)
    try {
      await baseSubmitHandler(payroll, async target => {
        let status: PayrollListDeleteResult['status'] = 'deleted'
        const response = await deleteMutation.mutateAsync({
          request: { companyId, payrollId, async: true },
        })
        if (response.httpMeta.response.status === HTTP_ACCEPTED) {
          const outcome = await new Promise<'deleted' | 'timedOut'>((resolve, reject) => {
            deletionSettleRef.current = { resolve, reject }
            deletionPoll.start(payrollId)
          })
          if (outcome === 'timedOut') {
            setDeletionTimedOut(true)
            status = 'delete-requested'
          } else {
            // The mutation's automatic invalidation ran at the 202, while the payroll still existed.
            await payrollsQuery.refetch()
          }
        }
        result = { mode: 'update', data: { payrollId, payroll: target, status } }
      })
    } finally {
      setDeletingPayrollId(null)
    }
    return result
  }

  if (
    !payrollsQuery.data ||
    !paySchedulesQuery.data ||
    !blockersQuery.data ||
    !wiresQuery.data ||
    !transitionPayPeriodsQuery.data
  ) {
    return { isLoading: true, errorHandling }
  }

  const blockers: ApiPayrollBlocker[] = (blockersQuery.data.payrollBlockers ?? []).map(
    (blocker: { key?: string; message?: string }) => ({
      key: blocker.key ?? 'unknown',
      message: blocker.message,
    }),
  )
  const hasUnprocessedTransitions = (transitionPayPeriodsQuery.data.payPeriods ?? []).some(
    (payPeriod: PayPeriod) => !payPeriod.payroll?.processed,
  )

  return {
    isLoading: false,
    data: {
      payrolls,
      paySchedules: paySchedulesQuery.data.payScheduleShowResponse ?? [],
      blockers,
      wireInRequests: wiresQuery.data.wireInRequestList ?? [],
    },
    status: { hasUnprocessedTransitions, skippingPayrollId, deletingPayrollId, deletionTimedOut },
    pagination: getPaginationProps(
      payrollsQuery.data.httpMeta.response.headers,
      payrollsQuery.isFetching,
    ),
    dateRangeFilter,
    actions: { onSkip, onDelete },
    errorHandling,
  }
}
