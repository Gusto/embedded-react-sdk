import type { ChangeEvent } from 'react'
import { Input } from '../Input'
import { useFieldIds } from '../hooks/useFieldIds'
import type { TextInputProps } from './TextInputTypes'
import { TextInputDefaults } from './TextInputTypes'
import { applyMissingDefaults } from '@/helpers/applyMissingDefaults'
import { FieldLayout } from '@/components/Common/FieldLayout'

/**
 * Renders a single-line text input with a label, optional description, error message, and adornments.
 *
 * @param rawProps - The {@link TextInputProps} controlling the input's value, label, validation state, and surrounding layout.
 * @returns The rendered text input wrapped in its field layout.
 * @internal
 */
export function TextInput(rawProps: TextInputProps) {
  const resolvedProps = applyMissingDefaults(rawProps, TextInputDefaults)
  const {
    name,
    label,
    description,
    errorMessage,
    isRequired,
    type,
    inputRef,
    isInvalid,
    isDisabled,
    id,
    value,
    placeholder,
    onChange,
    onBlur,
    className,
    shouldVisuallyHideLabel,
    adornmentEnd,
    adornmentStart,
    min,
    max,
    maxLength,
    autoComplete,
    'aria-describedby': ariaDescribedByFromProps,
    'aria-labelledby': ariaLabelledBy,
    ...otherProps
  } = resolvedProps
  const { inputId, errorMessageId, descriptionId, ariaDescribedBy } = useFieldIds({
    inputId: id,
    errorMessage,
    description,
    ariaDescribedBy: ariaDescribedByFromProps,
  })

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    onChange?.(event.target.value)
  }

  return (
    <FieldLayout
      label={label}
      description={description}
      errorMessage={errorMessage}
      isRequired={isRequired}
      htmlFor={inputId}
      errorMessageId={errorMessageId}
      descriptionId={descriptionId}
      className={className}
      shouldVisuallyHideLabel={shouldVisuallyHideLabel}
      withErrorIcon={false}
      {...otherProps}
    >
      <Input
        id={inputId}
        inputRef={inputRef}
        name={name}
        type={type}
        value={value ?? ''}
        placeholder={placeholder}
        onChange={handleChange}
        onBlur={onBlur}
        aria-describedby={ariaDescribedBy}
        aria-labelledby={ariaLabelledBy}
        aria-invalid={isInvalid}
        isDisabled={isDisabled}
        adornmentStart={adornmentStart}
        adornmentEnd={adornmentEnd}
        min={min}
        max={max}
        maxLength={maxLength}
        autoComplete={autoComplete}
      />
    </FieldLayout>
  )
}
