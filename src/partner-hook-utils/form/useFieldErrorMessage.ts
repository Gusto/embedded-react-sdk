import { useFormContext } from 'react-hook-form'
import type { ValidationMessages } from '../types'
import { useFormFieldsMetadataContext } from './FormFieldsMetadataContext'
import { resolveFieldError } from './resolveFieldError'

/**
 * Resolves the display string for a field's current error from either client-side validation or server-side `SDKError`s.
 *
 * @remarks
 * Use inside a custom field component rendered under a form hook's
 * provider to surface the same error message the built-in `Fields` would
 * render. Looks up the field's error in this order:
 *
 * 1. The react-hook-form error for `fieldName`. If its message matches a
 *    key in `validationMessages`, returns that mapped string.
 * 2. Any matching field-level error attached to a server-side error
 *    available on the form provider.
 * 3. `undefined` when no error applies.
 *
 * Must be called from a component rendered inside the form hook's
 * `FormProvider`.
 *
 * @typeParam TErrorCode - Error codes the field always produces; each needs a key in `validationMessages`.
 * @typeParam TOptionalErrorCode - Error codes the field produces only in some configurations; keys are optional.
 * @param fieldName - Name of the field as registered with react-hook-form.
 * @param validationMessages - Map of validation error codes to display strings. When omitted, only server-side errors are returned.
 * @returns The display message for the field's current error, or `undefined` when the field is valid.
 * @internal
 *
 * @example
 * ```tsx
 * function StreetAddressField() {
 *   const errorMessage = useFieldErrorMessage('street1', {
 *     REQUIRED: 'Street address is required',
 *   })
 *   return (
 *     <label>
 *       Street
 *       <input name="street1" aria-invalid={errorMessage ? true : undefined} />
 *       {errorMessage ? <span role="alert">{errorMessage}</span> : null}
 *     </label>
 *   )
 * }
 * ```
 */
export function useFieldErrorMessage<
  TErrorCode extends string,
  TOptionalErrorCode extends string = never,
>(
  fieldName: string,
  validationMessages?: ValidationMessages<TErrorCode, TOptionalErrorCode>,
): string | undefined {
  const {
    formState: { errors },
  } = useFormContext()
  const context = useFormFieldsMetadataContext()

  return resolveFieldError(fieldName, errors, context?.errors ?? [], validationMessages)
}
