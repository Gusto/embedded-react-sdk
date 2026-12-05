import {
  DatePicker as AriaDatePicker,
  Button,
  Calendar,
  CalendarCell,
  CalendarGrid,
  DateInput,
  DateSegment,
  Dialog,
  Group,
  Heading,
  Popover,
  type DateValue,
} from 'react-aria-components'
import { useRef, useState, type KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import classNames from 'classnames'
import { parseDate, type CalendarDate } from '@internationalized/date'
import { useFieldIds } from '../hooks/useFieldIds'
import styles from './DatePicker.module.scss'
import type { DatePickerProps } from './DatePickerTypes'
import { FieldLayout } from '@/components/Common/FieldLayout'
import { useTheme } from '@/contexts/ThemeProvider'
import CaretDown from '@/assets/icons/caret-down.svg?react'
import CaretRight from '@/assets/icons/caret-right.svg?react'
import CaretLeft from '@/assets/icons/caret-left.svg?react'
import AlertCircle from '@/assets/icons/alert-circle.svg?react'
import { formatDateToStringDate } from '@/helpers/dateFormatting'

function dateToCalendarDate(date: Date): CalendarDate | undefined {
  if (!(date instanceof Date) || isNaN(date.getTime())) {
    return undefined
  }

  // Use local date parts to avoid UTC timezone shift from toISOString()
  const dateString = [
    String(date.getFullYear()).padStart(4, '0'),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-')

  return parseDate(dateString)
}

function calendarDateValueToDate(dateValue: DateValue | null): Date | null {
  if (!dateValue) return null

  const date = new Date(
    dateValue.year,
    dateValue.month - 1, // DateValue months are 1-indexed
    dateValue.day,
  )

  return date
}

/**
 * Renders a date input with an attached calendar popover for selecting a single date.
 *
 * @param props - The {@link DatePickerProps} controlling the field's label, value, and date constraints.
 * @returns The rendered date picker field.
 * @internal
 */
export const DatePicker = ({
  className,
  description,
  errorMessage,
  id,
  inputRef,
  isDisabled,
  isInvalid,
  isRequired,
  label,
  onChange,
  onBlur,
  value,
  portalContainer,
  minDate,
  maxDate,
  isDateDisabled,
  ...props
}: DatePickerProps) => {
  const { t } = useTranslation()
  const { inputId, errorMessageId, descriptionId, ariaDescribedBy } = useFieldIds({
    inputId: id,
    errorMessage,
    description,
  })
  const { container } = useTheme()

  // Convert JavaScript Date to DateValue for internal use
  // Format the date as YYYY-MM-DD for parseDate
  const formattedDate = value ? formatDateToStringDate(value) : ''
  const lastEmittedDate = useRef(formattedDate)
  const [previousFormattedDate, setPreviousFormattedDate] = useState(formattedDate)
  const [internalValue, setInternalValue] = useState<DateValue | null>(() =>
    formattedDate ? parseDate(formattedDate) : null,
  )

  if (formattedDate !== previousFormattedDate) {
    setPreviousFormattedDate(formattedDate)
    if (formattedDate || formattedDate !== lastEmittedDate.current) {
      setInternalValue(formattedDate ? parseDate(formattedDate) : null)
    }
  }

  // Convert date constraint props to react-aria DateValue format
  const minValue = minDate ? dateToCalendarDate(minDate) : undefined
  const maxValue = maxDate ? dateToCalendarDate(maxDate) : undefined
  const isDateUnavailable = isDateDisabled
    ? (dateValue: DateValue) => {
        const jsDate = calendarDateValueToDate(dateValue)
        return jsDate ? isDateDisabled(jsDate) : false
      }
    : undefined

  // Handle internal onChange to convert DateValue back to Date
  const handleChange = (dateValue: DateValue | null) => {
    const nextDate = calendarDateValueToDate(dateValue)
    lastEmittedDate.current = nextDate ? formatDateToStringDate(nextDate) || '' : ''
    onChange?.(nextDate)
  }

  const handleIncompleteInput = (event: KeyboardEvent<HTMLElement>) => {
    if (
      (event.key === 'Backspace' || event.key === 'Delete') &&
      event.currentTarget.querySelector('[data-placeholder]') &&
      lastEmittedDate.current
    ) {
      lastEmittedDate.current = ''
      onChange?.(null)
    }
  }

  return (
    <FieldLayout
      label={label}
      htmlFor={inputId}
      errorMessage={errorMessage}
      errorMessageId={errorMessageId}
      descriptionId={descriptionId}
      isRequired={isRequired}
      description={description}
      className={classNames(styles.root, className)}
      withErrorIcon={false}
    >
      <div className={styles.container}>
        <AriaDatePicker
          aria-label={label}
          aria-describedby={ariaDescribedBy}
          id={inputId}
          isDisabled={isDisabled}
          isInvalid={isInvalid}
          value={internalValue}
          onChange={handleChange}
          minValue={minValue}
          maxValue={maxValue}
          isDateUnavailable={isDateUnavailable}
          {...props}
        >
          <Group onKeyUp={handleIncompleteInput}>
            <DateInput ref={inputRef}>{segment => <DateSegment segment={segment} />}</DateInput>

            <div className={styles.icons}>
              {isInvalid && <AlertCircle aria-hidden="true" fontSize={16} />}
              <Button onBlur={onBlur}>
                <CaretDown title={t('icons.calendarArrow')} />
              </Button>
            </div>
          </Group>
          <Popover
            className={classNames(styles.popover, 'react-aria-Popover')}
            UNSTABLE_portalContainer={portalContainer ?? container.current ?? undefined}
          >
            <Dialog>
              <Calendar>
                <header>
                  <Button slot="previous">
                    <CaretLeft title={t('icons.previousMonth')} />
                  </Button>
                  <Heading />
                  <Button slot="next">
                    <CaretRight title={t('icons.nextMonth')} />
                  </Button>
                </header>
                <CalendarGrid>{date => <CalendarCell date={date} />}</CalendarGrid>
              </Calendar>
            </Dialog>
          </Popover>
        </AriaDatePicker>
      </div>
    </FieldLayout>
  )
}
