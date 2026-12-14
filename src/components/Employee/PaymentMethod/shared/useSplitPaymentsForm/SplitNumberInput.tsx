import type { NumberInputProps } from '@/components/Common/UI/NumberInput/NumberInputTypes'
import { useComponentContext } from '@/contexts/ComponentAdapter/useComponentContext'

/**
 * Uses standard currency rounding while preserving fractional percentages for validation.
 *
 * @param props - Bound allocation input properties.
 * @returns The number input with the split mode's precision settings.
 * @internal
 */
export function SplitNumberInput(props: NumberInputProps) {
  const Components = useComponentContext()

  return (
    <Components.NumberInput
      {...props}
      maximumFractionDigits={props.format === 'currency' ? 2 : 20}
    />
  )
}
