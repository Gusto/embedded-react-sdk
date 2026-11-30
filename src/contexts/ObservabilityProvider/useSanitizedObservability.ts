import { useCallback, useMemo } from 'react'
import { sanitizeError, sanitizeMetric } from './sanitization'
import type {
  ObservabilityError,
  ObservabilityMetric,
  ObservabilityHook,
} from '@/types/observability'

/**
 * Wraps an observability hook so its `onError` and `onMetric` callbacks receive sanitized payloads.
 *
 * @remarks
 * Returns `undefined` when no observability hook is configured. Otherwise returns an object with
 * memoized `onError` / `onMetric` callbacks that route through {@link sanitizeError} and
 * {@link sanitizeMetric} using the hook's `sanitization` config. Each wrapped callback is only
 * present when the underlying hook defines its counterpart, so partners can opt into error
 * tracking, metric tracking, or both independently. The returned object is referentially stable
 * until the hook or its `sanitization` config changes, so it is safe as an effect or callback
 * dependency only if the host passes a referentially stable hook object. The SDK cannot detect or
 * compensate for a hook object recreated on every render (e.g. `config={{ observability: { onError } }}`
 * built inline in a component body): each render yields a new result, and any effect depending on
 * it, such as the ones behind `baseSubmitHandler`, refires on every render, which can cause
 * request loops.
 *
 * @param observability - The partner-supplied observability hook, if any.
 * @returns A wrapped hook with sanitizing callbacks, or `undefined` when no hook is supplied.
 * @internal
 */
export function useSanitizedObservability(observability?: ObservabilityHook) {
  const sanitizationConfig = observability?.sanitization

  const onError = useCallback(
    (error: ObservabilityError) => {
      if (!observability?.onError) return

      const sanitized = sanitizeError(error, sanitizationConfig)
      observability.onError(sanitized)
    },
    [observability, sanitizationConfig],
  )

  const onMetric = useCallback(
    (metric: ObservabilityMetric) => {
      if (!observability?.onMetric) return

      const sanitized = sanitizeMetric(metric, sanitizationConfig)
      observability.onMetric(sanitized)
    },
    [observability, sanitizationConfig],
  )

  return useMemo(
    () =>
      observability
        ? {
            onError: observability.onError ? onError : undefined,
            onMetric: observability.onMetric ? onMetric : undefined,
          }
        : undefined,
    [observability, onError, onMetric],
  )
}
