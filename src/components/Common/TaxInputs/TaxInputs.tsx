import DOMPurify from 'dompurify'
import type { EmployeeStateTaxQuestion } from '@gusto/embedded-api/models/components/employeestatetaxquestion'
import { type TaxRequirement } from '@gusto/embedded-api/models/components/taxrequirement'
import { useTranslation } from 'react-i18next'
import { SelectField } from '../Fields/SelectField/SelectField'
import { TextInputField } from '../Fields/TextInputField/TextInputField'
import { NumberInputField } from '../Fields/NumberInputField/NumberInputField'
import { RadioGroupField } from '../Fields/RadioGroupField/RadioGroupField'
import { DatePickerField } from '../Fields/DatePickerField/DatePickerField'
import { PercentageField } from '../Fields/PercentageField/PercentageField'
import { useComponentContext } from '@/contexts/ComponentAdapter/useComponentContext'
import { useLocale } from '@/contexts/LocaleProvider'
import { useMaskedTransform } from '@/helpers/mask'
import { formatPercentLabel } from '@/helpers/percentageConversion'

const dompurifyConfig = { ALLOWED_TAGS: ['a', 'b', 'strong'], ALLOWED_ATTR: ['target', 'href'] }

interface EmpQ {
  question: NonNullable<EmployeeStateTaxQuestion>
  requirement?: never
  isDisabled?: boolean
  isRequired?: boolean
}
interface CompR {
  requirement: TaxRequirement
  question?: never
  isDisabled?: boolean
  isRequired?: boolean
}

type NumberFieldProps = { isCurrency?: boolean; isPercent?: boolean }

type TextInputProps = { type?: string; isPercent?: boolean }

/**
 * Renders the input that matches a tax question or requirement type.
 *
 * @remarks
 * Inputs are optional unless the caller passes `isRequired`. Company requirements should leave it
 * off: the tax requirements API carries no required/optional metadata and the company state taxes
 * form accepts partial answers, so marking one required would claim something nothing enforces.
 *
 * @internal
 */
export function QuestionInput({
  questionType,
  ...props
}: (EmpQ | CompR) & {
  questionType: string
}) {
  switch (questionType.toLowerCase()) {
    case 'date':
      return <DateField {...props} />
    case 'radio':
      return <RadioInput {...props} />
    case 'text':
    case 'account_number':
      return <TextInput {...props} />
    case 'select':
      return <SelectInput {...props} />
    case 'number':
      return <NumberInput {...props} />
    case 'workers_compensation_rate':
      return (
        <NumberInput {...props} isPercent={props.requirement?.metadata?.rateType === 'percent'} />
      )
    case 'percent':
    case 'tax_rate':
      return <TaxRateInput {...props} />
    case 'currency':
      return <NumberInput {...props} isCurrency />
    default:
      return <TextInput {...props} />
    // return null
  }
}

/** @internal */
export function SelectInput({
  question,
  requirement,
  isDisabled = false,
  isRequired = false,
}: EmpQ | CompR) {
  const { t } = useTranslation('common')
  const { key, label, description } = question ? question : requirement
  const value = question ? question.answers[0]?.value : requirement.value

  const meta = question ? question.inputQuestionFormat : requirement.metadata
  if (!meta?.options) throw new Error('Select input must have options')

  if (!key) return null

  return (
    <SelectField
      isRequired={isRequired}
      name={key}
      defaultValue={value}
      label={label as string}
      description={description}
      placeholder={t('selectPlaceholder')}
      isDisabled={
        key.includes('fileNewHireReport') ? (value === undefined ? false : true) : isDisabled
      }
      options={meta.options.map((item, _) => ({
        value: item.value,
        label: item.label,
      }))}
    />
  )
}

/** @internal */
export function TextInput({
  question,
  requirement,
  isDisabled = false,
  isRequired = false,
  type = 'text',
  isPercent = false,
}: (EmpQ | CompR) & TextInputProps) {
  const { key, label, description } = question ? question : requirement
  const value = question ? question.answers[0]?.value : requirement.value
  const mask = requirement?.metadata?.mask ?? null
  const prefix = requirement?.metadata?.prefix ?? undefined
  const transform = useMaskedTransform(mask)

  if (!key) return null
  return (
    <TextInputField
      isRequired={isRequired}
      name={key}
      label={label}
      // @ts-expect-error HACK value is insufficiently narrowed here
      defaultValue={value}
      description={description}
      isDisabled={isDisabled}
      transform={mask ? transform : undefined}
      placeholder={mask ? mask : undefined}
      type={type}
      adornmentStart={prefix}
      adornmentEnd={isPercent ? '%' : undefined}
    />
  )
}

/** @internal */
export function NumberInput({
  question,
  requirement,
  isCurrency,
  isPercent,
  isDisabled = false,
  isRequired = false,
}: (EmpQ | CompR) & NumberFieldProps) {
  const { t } = useTranslation('common')
  const { key, label, description } = question ? question : requirement
  const value = question ? question.answers[0]?.value : requirement.value

  if (!key) return null

  const wcDescription =
    requirement?.metadata?.type === 'workers_compensation_rate' &&
    requirement.metadata.riskClassCode !== undefined
      ? `${requirement.metadata.riskClassCode}: ${requirement.metadata.riskClassDescription}`
      : null
  const adornmentEnd =
    requirement?.metadata?.rateType === 'currency_per_hour'
      ? t('inputs.workersCompensationRatePerHourAdornment')
      : undefined

  return (
    <NumberInputField
      isRequired={isRequired}
      name={key}
      label={label}
      description={description ?? wcDescription}
      defaultValue={value !== undefined && value !== null ? Number(value) : undefined}
      format={isCurrency ? 'currency' : isPercent ? 'percent' : 'decimal'}
      isDisabled={isDisabled}
      maximumFractionDigits={isPercent ? 4 : undefined}
      adornmentEnd={adornmentEnd}
    />
  )
}

/** @internal */
export function RadioInput({
  question,
  requirement,
  isDisabled = false,
  isRequired = false,
}: EmpQ | CompR) {
  const { key, label, description } = question ? question : requirement
  const value = question ? question.answers[0]?.value : requirement.value
  const { Text } = useComponentContext()

  const meta = question ? question.inputQuestionFormat : requirement.metadata
  if (!meta?.options) throw new Error(`RadioInput must have options:${JSON.stringify(question)}`)

  if (!key) return null

  return (
    <RadioGroupField
      isRequired={isRequired}
      name={key}
      //File new hire report setting cannot be changed after it has been configured.
      isDisabled={
        key.includes('fileNewHireReport') ? (value === undefined ? false : true) : isDisabled
      }
      description={
        description && (
          <Text as="span">
            <span
              dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(description, dompurifyConfig) }}
            />
          </Text>
        )
      }
      label={label as string}
      options={meta.options.map(item => ({
        value: item.value,
        label: item.label,
      }))}
    />
  )
}
//TODO: This type is untested as of yet
/** @internal */
export function DateField({
  question,
  requirement,
  isDisabled = false,
  isRequired = false,
}: (EmpQ | CompR) & NumberFieldProps) {
  const { key, label, description } = question ? question : requirement
  const value = question ? question.answers[0]?.value : requirement.value
  if (typeof value !== 'string' && typeof value !== 'undefined')
    throw new Error('Expecting value to be string for DateInput')

  if (!key) return null

  return (
    <DatePickerField
      isRequired={isRequired}
      name={key}
      defaultValue={value ? new Date(value) : null}
      label={label as string}
      description={description}
      isDisabled={isDisabled}
    />
  )
}

/** @internal */
export function TaxRateInput({
  requirement,
  question,
  isRequired = false,
  ...props
}: EmpQ | CompR) {
  const { locale } = useLocale()
  const { t } = useTranslation('common')

  if (requirement) {
    const { key, metadata, label, description } = requirement
    const { validation } = metadata || {}

    if (validation?.type === 'one_of') {
      return (
        <SelectField
          isRequired={isRequired}
          name={key || ''}
          label={label || ''}
          description={description}
          placeholder={t('selectPlaceholder')}
          options={
            validation.rates?.map(rate => ({
              value: rate,
              label: formatPercentLabel(rate, locale),
            })) || []
          }
        />
      )
    }

    return (
      <PercentageField
        isRequired={isRequired}
        name={key || ''}
        label={label || ''}
        description={description}
        decimalValue={requirement.value}
        decimalMin={validation?.min}
        decimalMax={validation?.max}
        isDisabled={props.isDisabled}
      />
    )
  }

  const { key, label, description, answers } = question
  return (
    <PercentageField
      isRequired={isRequired}
      name={key || ''}
      label={label || ''}
      description={description}
      decimalValue={answers[0]?.value}
      isDisabled={props.isDisabled}
    />
  )
}
