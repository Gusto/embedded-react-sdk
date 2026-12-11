import type { NumberInputProps } from '@/components/Common/UI/NumberInput/NumberInputTypes'
import { useComponentContext } from '@/contexts/ComponentAdapter/useComponentContext'
import { useLocale } from '@/contexts/LocaleProvider'

/**
 * Preserves allocation precision until the split form validates it.
 *
 * @param props - Bound allocation input properties.
 * @returns The number input with currency or percentage adornments.
 * @internal
 */
export function SplitNumberInput(props: NumberInputProps) {
  const Components = useComponentContext()
  const { locale, currency } = useLocale()
  const isAmount = props.format === 'currency'
  const currencySymbol = new Intl.NumberFormat(locale, { style: 'currency', currency })
    .formatToParts(0)
    .find(part => part.type === 'currency')?.value

  return (
    <Components.NumberInput
      {...props}
      format={isAmount ? 'decimal' : props.format}
      minimumFractionDigits={isAmount ? 2 : undefined}
      maximumFractionDigits={20}
      adornmentStart={isAmount ? currencySymbol : props.adornmentStart}
    />
  )
}
