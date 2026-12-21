import { useState, useRef, useCallback, useMemo } from 'react'
import { Dialog, Popover } from 'react-aria-components'
import styles from './DateRangeFilter.module.scss'
import { OverlayPortalProvider } from '@/components/Common/UI/hooks/OverlayPortalProvider'
import type { DateRange } from '@/components/Common/UI/DateRangePicker/DateRangePickerTypes'
import { Flex } from '@/components/Common/Flex/Flex'
import { useComponentContext } from '@/contexts/ComponentAdapter/useComponentContext'
import FilterFunnelIcon from '@/assets/icons/filter-funnel.svg?react'
import { formatDateToStringDate } from '@/helpers/dateFormatting'

const formatFilterDate = (date: Date): string =>
  date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

const isBeforeDay = (date: Date, other: Date): boolean =>
  (formatDateToStringDate(date) ?? '') < (formatDateToStringDate(other) ?? '')

const isSameDay = (date: Date, other: Date): boolean =>
  formatDateToStringDate(date) === formatDateToStringDate(other)

const isSameRange = (range: DateRange, other: DateRange): boolean =>
  isSameDay(range.start, other.start) && isSameDay(range.end, other.end)

interface DateRangeFilterProps {
  startDate: Date | null
  endDate: Date | null
  onStartDateChange: (date: Date | null) => void
  onEndDateChange: (date: Date | null) => void
  onClear: () => void
  startDateLabel: string
  endDateLabel: string
  applyLabel: string
  cancelLabel: string
  resetLabel: string
  selectDatesLabel: string
  getTriggerLabel: (selection: string) => string
  invalidRangeMessage: string
  getMaxEndDate: (startDate: Date | null) => Date | undefined
  defaultRange?: DateRange | null
}

/** @internal */
export const DateRangeFilter = ({
  startDate,
  endDate,
  onStartDateChange,
  onEndDateChange,
  onClear,
  startDateLabel,
  endDateLabel,
  applyLabel,
  cancelLabel,
  resetLabel,
  selectDatesLabel,
  getTriggerLabel,
  invalidRangeMessage,
  getMaxEndDate,
  defaultRange = null,
}: DateRangeFilterProps) => {
  const { Button, DateRangePicker } = useComponentContext()
  const [isOpen, setIsOpen] = useState(false)
  const [draftRange, setDraftRange] = useState<DateRange | null>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)

  const handleOpen = useCallback(() => {
    const range = startDate && endDate ? { start: startDate, end: endDate } : null
    setDraftRange(range)
    setIsOpen(true)
  }, [startDate, endDate])

  const handleClose = useCallback(() => {
    setIsOpen(false)
  }, [])

  const handleApply = useCallback(() => {
    if (draftRange && !(defaultRange && isSameRange(draftRange, defaultRange))) {
      onStartDateChange(draftRange.start)
      onEndDateChange(draftRange.end)
    } else {
      onClear()
    }
    setIsOpen(false)
  }, [draftRange, defaultRange, onStartDateChange, onEndDateChange, onClear])

  const handleReset = useCallback(() => {
    setDraftRange(defaultRange)
  }, [defaultRange])

  const handleRangeChange = useCallback((range: DateRange | null) => {
    // A custom DateRangePicker adapter could emit a one-sided range at runtime
    // even though the type guarantees both sides -- never apply a partial one.
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
    setDraftRange(range?.start && range.end ? range : null)
  }, [])

  const filterDateLabel = useMemo(() => {
    if (!startDate || !endDate) return null
    return `${formatFilterDate(startDate)} – ${formatFilterDate(endDate)}`
  }, [startDate, endDate])

  const triggerText = filterDateLabel ?? selectDatesLabel

  const draftMaxEndDate = draftRange ? getMaxEndDate(draftRange.start) : undefined
  const isDraftInvalid =
    draftRange !== null &&
    (isBeforeDay(draftRange.end, draftRange.start) ||
      (draftMaxEndDate !== undefined && isBeforeDay(draftMaxEndDate, draftRange.end)))

  const triggerButton = (
    <Button
      buttonRef={triggerRef}
      aria-label={getTriggerLabel(triggerText)}
      aria-haspopup="dialog"
      aria-expanded={isOpen}
      onClick={handleOpen}
      variant="secondary"
      icon={<FilterFunnelIcon />}
      className={styles.triggerButton}
    >
      {triggerText}
    </Button>
  )

  return (
    <>
      {triggerButton}

      <OverlayPortalProvider>
        <Popover
          isOpen={isOpen}
          onOpenChange={open => {
            if (!open) handleClose()
          }}
          triggerRef={triggerRef}
          placement="bottom end"
          offset={8}
          shouldUpdatePosition
        >
          <Dialog className={styles.dialog} aria-label={selectDatesLabel}>
            <div className={styles.popoverContent}>
              <DateRangePicker
                label={`${startDateLabel} – ${endDateLabel}`}
                shouldVisuallyHideLabel
                value={draftRange}
                onChange={handleRangeChange}
                startDateLabel={startDateLabel}
                endDateLabel={endDateLabel}
                maxValue={getMaxEndDate(null)}
                isInvalid={isDraftInvalid}
                errorMessage={invalidRangeMessage}
              />
            </div>

            <div className={styles.popoverFooter}>
              <Flex gap={8} justifyContent="space-between">
                <Button variant="tertiary" onClick={handleReset}>
                  {resetLabel}
                </Button>
                <Flex gap={8} justifyContent="flex-end">
                  <Button variant="secondary" onClick={handleClose}>
                    {cancelLabel}
                  </Button>
                  <Button variant="primary" onClick={handleApply} isDisabled={isDraftInvalid}>
                    {applyLabel}
                  </Button>
                </Flex>
              </Flex>
            </div>
          </Dialog>
        </Popover>
      </OverlayPortalProvider>
    </>
  )
}
