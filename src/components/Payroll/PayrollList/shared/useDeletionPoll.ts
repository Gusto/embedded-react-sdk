import { useCallback, useRef } from 'react'
import {
  buildPayrollsGetQuery,
  type PayrollsGetQueryData,
} from '@gusto/embedded-api/react-query/payrollsGet'
import { useGustoEmbeddedContext } from '@gusto/embedded-api/react-query/_context'
import { GustoEmbeddedError } from '@gusto/embedded-api/models/errors/gustoembeddederror'
import { useQueryClient } from '@tanstack/react-query'
import {
  usePollingTask,
  isNonRetryablePollError,
  type PollReadOutcome,
  type PollTickResult,
} from '@/hooks/usePollingTask/usePollingTask'

const NOT_FOUND_STATUS = 404

const isNotFoundError = (error: unknown): boolean =>
  error instanceof GustoEmbeddedError && error.httpMeta.response.status === NOT_FOUND_STATUS

const evaluateDeletion = (
  outcome: PollReadOutcome<PayrollsGetQueryData>,
): PollTickResult<'deleted'> => {
  if (outcome.success) return { status: 'polling' }
  if (isNotFoundError(outcome.error)) return { status: 'done', value: 'deleted' }
  return isNonRetryablePollError(outcome.error)
    ? { status: 'error', error: outcome.error }
    : { status: 'polling' }
}

/** @internal */
export interface UseDeletionPollOptions {
  companyId: string
  onDeleted: () => void
  onError: (error: unknown) => void
  onTimeout: () => void
}

/**
 * Polls an asynchronously-deleted payroll until the API reports it no longer exists, via
 * {@link usePollingTask}.
 *
 * @remarks
 * A 202 only means the delete was queued. The payroll is considered deleted once reading it
 * returns not-found. Authentication failures end the poll with `onError`; other read failures are
 * retried. If the payroll still exists at the deadline, `onTimeout` fires — there is no way to
 * tell a slow delete from a failed one.
 *
 * @internal
 */
export function useDeletionPoll({
  companyId,
  onDeleted,
  onError,
  onTimeout,
}: UseDeletionPollOptions) {
  const gustoClient = useGustoEmbeddedContext()
  const queryClient = useQueryClient()
  const payrollIdRef = useRef<string | null>(null)

  const readPayroll = (signal: AbortSignal) => {
    const payrollId = payrollIdRef.current
    if (!payrollId) {
      throw new Error('usePollingTask started without a payroll deletion in flight')
    }
    return queryClient.fetchQuery({
      ...buildPayrollsGetQuery(gustoClient, { companyId, payrollId }, { signal }),
      staleTime: 0,
    })
  }

  const { start: startPoll } = usePollingTask<PayrollsGetQueryData, 'deleted'>({
    fetch: readPayroll,
    evaluate: evaluateDeletion,
    onDone: onDeleted,
    onError,
    onDeadline: onTimeout,
  })

  const start = useCallback(
    (payrollId: string) => {
      payrollIdRef.current = payrollId
      startPoll()
    },
    [startPoll],
  )

  return { start }
}
