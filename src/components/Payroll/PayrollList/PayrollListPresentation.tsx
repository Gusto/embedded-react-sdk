import type { Payroll } from '@gusto/embedded-api/models/components/unprocessedpayroll'
import { OffCycleReasonType } from '@gusto/embedded-api/models/components/unprocessedpayroll'
import type { PayScheduleShow } from '@gusto/embedded-api/models/components/payschedulelistitem'
import type { WireInRequest } from '@gusto/embedded-api/models/components/wireinrequest'
import { useState, useRef, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import classNames from 'classnames'
import type { ApiPayrollBlocker } from '../PayrollBlocker/payrollHelpers'
import { PayrollStatusBadges } from '../PayrollStatusBadges'
import { getPayPeriodOrCheckDateLabel, getPayrollTypeLabel } from '../helpers'
import styles from './PayrollListPresentation.module.scss'
import type { PaginationControlProps } from '@/components/Common/PaginationControl/PaginationControlTypes'
import {
  DataView,
  Flex,
  HamburgerMenu,
  DateRangeFilter,
  EmptyData,
  VisuallyHidden,
} from '@/components/Common'
import { useComponentContext } from '@/contexts/ComponentAdapter/useComponentContext'
import type { UseDateRangeFilterResult } from '@/hooks/useDateRangeFilter/useDateRangeFilter'
import { useI18n } from '@/i18n'
import { formatDateToStringDate } from '@/helpers/dateFormatting'
import { useDateFormatter } from '@/hooks/useDateFormatter'
import useContainerBreakpoints from '@/hooks/useContainerBreakpoints/useContainerBreakpoints'
import { ensureRequired } from '@/helpers/ensureRequired'

const CANCELLABLE_OFF_CYCLE_REASONS = new Set<string>([
  OffCycleReasonType.Bonus,
  OffCycleReasonType.Correction,
  OffCycleReasonType.DismissedEmployee,
])

function hasKebabActions(
  payroll: Payroll,
  blockers: ApiPayrollBlocker[],
  todayAtMidnight: Date | null,
): boolean {
  if (payroll.processed) return false

  const payPeriodStartDate = payroll.payPeriod?.startDate
    ? new Date(payroll.payPeriod.startDate)
    : null

  const isSkippablePayroll =
    !payroll.offCycle || payroll.offCycleReason === OffCycleReasonType.TransitionFromOldPaySchedule

  const canSkipPayroll =
    blockers.length === 0 &&
    isSkippablePayroll &&
    todayAtMidnight &&
    payPeriodStartDate &&
    todayAtMidnight >= payPeriodStartDate

  const canDeletePayroll =
    payroll.offCycle &&
    !!payroll.offCycleReason &&
    CANCELLABLE_OFF_CYCLE_REASONS.has(payroll.offCycleReason)

  return !!(canSkipPayroll || canDeletePayroll)
}

interface PayrollListPresentationProps {
  /** CSS class name applied to the root element. */
  className?: string
  onRunPayroll: ({ payrollUuid, payPeriod }: Pick<Payroll, 'payrollUuid' | 'payPeriod'>) => void
  onSubmitPayroll: ({ payrollUuid, payPeriod }: Pick<Payroll, 'payrollUuid' | 'payPeriod'>) => void
  onSkipPayroll: ({ payrollUuid }: Pick<Payroll, 'payrollUuid'>) => void
  onDeletePayroll: ({ payrollUuid }: Pick<Payroll, 'payrollUuid'>) => void
  onRunOffCyclePayroll: () => void
  payrolls: Payroll[]
  pagination?: PaginationControlProps
  paySchedules: PayScheduleShow[]
  showSkipSuccessAlert: boolean
  onDismissSkipSuccessAlert: () => void
  showDeleteSuccessAlert: boolean
  onDismissDeleteSuccessAlert: () => void
  skippingPayrollId: string | null
  deletingPayrollId: string | null
  blockers: ApiPayrollBlocker[]
  wireInRequests: WireInRequest[]
  dateRangeFilter: UseDateRangeFilterResult
  hasUnprocessedTransitions?: boolean
  withOffcyclePayroll?: boolean
}

/** @internal */
export const PayrollListPresentation = ({
  className,
  onRunPayroll,
  onSubmitPayroll,
  onSkipPayroll,
  onDeletePayroll,
  onRunOffCyclePayroll,
  payrolls,
  pagination,
  paySchedules,
  showSkipSuccessAlert,
  onDismissSkipSuccessAlert,
  showDeleteSuccessAlert,
  onDismissDeleteSuccessAlert,
  skippingPayrollId,
  deletingPayrollId,
  blockers,
  wireInRequests,
  dateRangeFilter,
  hasUnprocessedTransitions = false,
  withOffcyclePayroll = true,
}: PayrollListPresentationProps) => {
  const { Box, BoxHeader, Button, ButtonIcon, Dialog, Heading, Text, Alert } = useComponentContext()
  useI18n('Payroll.PayrollList')
  const { t } = useTranslation('Payroll.PayrollList')
  const dateFormatter = useDateFormatter()
  const containerRef = useRef<HTMLDivElement>(null)
  const breakpoints = useContainerBreakpoints({ ref: containerRef })
  const isDesktop = breakpoints.includes('lg')

  const todayAtMidnight = useMemo(() => {
    const todayDateString = formatDateToStringDate(new Date())
    return todayDateString ? new Date(todayDateString) : null
  }, [])

  const anyPayrollHasKebabActions = useMemo(
    () => payrolls.some(payroll => hasKebabActions(payroll, blockers, todayAtMidnight)),
    [payrolls, blockers, todayAtMidnight],
  )

  const [skipPayrollDialogState, setSkipPayrollDialogState] = useState<{
    isOpen: boolean
    payrollId: string | null
    payPeriod: string | null
  }>({
    isOpen: false,
    payrollId: null,
    payPeriod: null,
  })

  const handleOpenSkipDialog = (payrollId: string, payPeriod: string) => {
    setSkipPayrollDialogState({
      isOpen: true,
      payrollId,
      payPeriod,
    })
  }

  const handleCloseSkipDialog = () => {
    setSkipPayrollDialogState({
      isOpen: false,
      payrollId: null,
      payPeriod: null,
    })
  }

  const handleConfirmSkipPayroll = () => {
    if (skipPayrollDialogState.payrollId) {
      onSkipPayroll({ payrollUuid: skipPayrollDialogState.payrollId })
      handleCloseSkipDialog()
    }
  }

  const [deletePayrollDialogState, setDeletePayrollDialogState] = useState<{
    isOpen: boolean
    payrollId: string | null
    payPeriod: string | null
  }>({
    isOpen: false,
    payrollId: null,
    payPeriod: null,
  })

  const handleOpenDeleteDialog = (payrollId: string, payPeriod: string) => {
    setDeletePayrollDialogState({
      isOpen: true,
      payrollId,
      payPeriod,
    })
  }

  const handleCloseDeleteDialog = () => {
    setDeletePayrollDialogState({
      isOpen: false,
      payrollId: null,
      payPeriod: null,
    })
  }

  const handleConfirmDeletePayroll = () => {
    if (deletePayrollDialogState.payrollId) {
      onDeletePayroll({ payrollUuid: deletePayrollDialogState.payrollId })
      handleCloseDeleteDialog()
    }
  }

  const formatPayPeriod = (
    startDate: string | null | undefined,
    endDate: string | null | undefined,
  ) => {
    const formattedStartDate = dateFormatter.formatShort(startDate)
    const formattedEndDate = dateFormatter.formatShortWithYear(endDate)

    return {
      startDate: formattedStartDate,
      endDate: formattedEndDate,
      fullPeriod: dateFormatter.formatPayPeriodRange(startDate, endDate, { useShortMonth: true }),
    }
  }

  const renderActionButton = (payroll: Payroll) => {
    const { payrollUuid, calculatedAt, processed, payPeriod } = payroll

    if (processed) {
      return null
    }

    const paySchedule = paySchedules.find(schedule => schedule.uuid === payPeriod?.payScheduleUuid)
    const payrollContext = [
      getPayPeriodOrCheckDateLabel(payroll, dateFormatter),
      getPayrollTypeLabel(payroll),
      paySchedule?.name || paySchedule?.customName,
    ]
      .filter(Boolean)
      .join(', ')
    const actionLabelOptions = {
      payPeriod: payrollContext,
      interpolation: { escapeValue: false },
    }
    const isProcessingSkipPayroll = skippingPayrollId === payrollUuid
    const isRegular = !payroll.offCycle
    const isDisabledByTransition = isRegular && hasUnprocessedTransitions

    return calculatedAt ? (
      <Button
        isLoading={isProcessingSkipPayroll}
        isDisabled={isDisabledByTransition}
        onClick={() => {
          onSubmitPayroll({ payrollUuid, payPeriod })
        }}
        title={t('submitPayrollCta')}
        aria-label={t('submitPayrollLabel', actionLabelOptions)}
        variant="secondary"
      >
        {t('submitPayrollCta')}
      </Button>
    ) : (
      <Button
        isLoading={isProcessingSkipPayroll}
        isDisabled={isDisabledByTransition}
        onClick={() => {
          onRunPayroll({ payrollUuid, payPeriod })
        }}
        title={t('runPayrollTitle')}
        aria-label={t('runPayrollLabel', actionLabelOptions)}
        variant="secondary"
      >
        {t('runPayrollTitle')}
      </Button>
    )
  }

  return (
    <div ref={containerRef} className={classNames(styles.container, className)}>
      <Flex flexDirection="column" gap={16} alignItems="stretch">
        {showSkipSuccessAlert && (
          <div className={styles.alertContainer}>
            <Alert
              status="info"
              label={t('skipSuccessAlert')}
              onDismiss={onDismissSkipSuccessAlert}
            />
          </div>
        )}
        {showDeleteSuccessAlert && (
          <div className={styles.alertContainer}>
            <Alert
              status="info"
              label={t('deleteSuccessAlert')}
              onDismiss={onDismissDeleteSuccessAlert}
            />
          </div>
        )}
        <Flex justifyContent="space-between" alignItems="center">
          <Heading as="h2">{t('title')}</Heading>
          <DateRangeFilter
            startDate={dateRangeFilter.startDate}
            endDate={dateRangeFilter.endDate}
            onStartDateChange={dateRangeFilter.handleStartDateChange}
            onEndDateChange={dateRangeFilter.handleEndDateChange}
            onClear={dateRangeFilter.handleClearFilter}
            startDateLabel={t('dateFilter.startDate')}
            endDateLabel={t('dateFilter.endDate')}
            applyLabel={t('dateFilter.apply')}
            cancelLabel={t('dateFilter.cancel')}
            resetLabel={t('dateFilter.reset')}
            selectDatesLabel={t('dateFilter.selectDates')}
            getTriggerLabel={selection => t('dateFilter.triggerLabel', { selection })}
            maxEndDate={dateRangeFilter.getMaxEndDate()}
            minStartDate={dateRangeFilter.getMinStartDate()}
          />
        </Flex>

        <DataView
          breakAt="lg"
          pagination={pagination}
          isFetching={pagination?.isFetching}
          emptyState={() =>
            dateRangeFilter.isModified ? (
              <EmptyData
                title={t('emptyState.filtered.title')}
                description={t('emptyState.filtered.description')}
              />
            ) : (
              <EmptyData title={t('emptyState.default.title')} />
            )
          }
          data={payrolls}
          columns={[
            {
              render: ({ payPeriod }) => {
                const { startDate, endDate } = formatPayPeriod(
                  payPeriod?.startDate,
                  payPeriod?.endDate,
                )

                return (
                  <div className={styles.payPeriodCell}>
                    {startDate} - {endDate}
                    <Text variant="supporting" size="sm">
                      {paySchedules.find(schedule => schedule.uuid === payPeriod?.payScheduleUuid)
                        ?.name ||
                        paySchedules.find(schedule => schedule.uuid === payPeriod?.payScheduleUuid)
                          ?.customName}
                    </Text>
                  </div>
                )
              },
              title: t('tableHeaders.0'),
            },
            {
              render: payroll => getPayrollTypeLabel(payroll),
              title: t('tableHeaders.1'),
            },
            {
              render: ({ checkDate }) => dateFormatter.formatShortWithWeekdayAndYear(checkDate),
              title: t('tableHeaders.2'),
            },
            {
              title: t('tableHeaders.3'),
              render: ({ payrollDeadline }) =>
                dateFormatter.formatShortWithWeekdayAndYear(payrollDeadline),
            },
            {
              title: <VisuallyHidden>{t('tableHeaders.4')}</VisuallyHidden>,
              render: payroll => {
                const wireInRequest = wireInRequests.find(
                  wire => wire.paymentUuid === payroll.payrollUuid,
                )
                return <PayrollStatusBadges payroll={payroll} wireInRequest={wireInRequest} />
              },
            },
            ...(!isDesktop
              ? [
                  {
                    title: '',
                    render: (payroll: Payroll) => {
                      const button = renderActionButton(payroll)
                      if (!button) return null
                      return (
                        <Flex flexDirection="column" alignItems="stretch" gap={12}>
                          {button}
                        </Flex>
                      )
                    },
                  },
                ]
              : []),
          ]}
          label={t('payrollsListLabel')}
          itemMenu={payroll => {
            const { payrollUuid, processed, payPeriod } = payroll

            const isProcessingSkipPayroll = skippingPayrollId === payrollUuid
            const isProcessingDeletePayroll = deletingPayrollId === payrollUuid

            const button = isDesktop ? renderActionButton(payroll) : null

            if (processed) {
              return (
                <div className={styles.actionsContainer}>
                  {anyPayrollHasKebabActions && (
                    <ButtonIcon
                      aria-label=""
                      aria-hidden={true}
                      tabIndex={-1}
                      isDisabled={true}
                      className={styles.menuPlaceholder}
                    />
                  )}
                </div>
              )
            }

            const { fullPeriod: payPeriodString } = formatPayPeriod(
              payPeriod?.startDate,
              payPeriod?.endDate,
            )

            const payPeriodStartDate = payPeriod?.startDate ? new Date(payPeriod.startDate) : null

            const isSkippablePayroll =
              !payroll.offCycle ||
              payroll.offCycleReason === OffCycleReasonType.TransitionFromOldPaySchedule

            const canSkipPayroll =
              blockers.length === 0 &&
              isSkippablePayroll &&
              todayAtMidnight &&
              payPeriodStartDate &&
              todayAtMidnight >= payPeriodStartDate

            const canDeletePayroll =
              payroll.offCycle &&
              !!payroll.offCycleReason &&
              CANCELLABLE_OFF_CYCLE_REASONS.has(payroll.offCycleReason)

            const menuItems = canSkipPayroll
              ? [
                  {
                    label: t('skipPayrollCta'),
                    onClick: () => {
                      handleOpenSkipDialog(ensureRequired(payrollUuid), payPeriodString)
                    },
                  },
                ]
              : canDeletePayroll
                ? [
                    {
                      label: t('deletePayrollCta'),
                      onClick: () => {
                        handleOpenDeleteDialog(ensureRequired(payrollUuid), payPeriodString)
                      },
                    },
                  ]
                : null

            const hasMenuActions = menuItems !== null

            return (
              <div className={styles.actionsContainer}>
                {button}
                {hasMenuActions ? (
                  <HamburgerMenu
                    isLoading={canSkipPayroll ? isProcessingSkipPayroll : isProcessingDeletePayroll}
                    triggerLabel={t('payrollTriggerLabel', { payPeriod: payPeriodString })}
                    menuLabel={t('payrollMenuLabel')}
                    items={menuItems}
                  />
                ) : (
                  anyPayrollHasKebabActions && (
                    <ButtonIcon
                      aria-label=""
                      aria-hidden={true}
                      tabIndex={-1}
                      isDisabled={true}
                      className={styles.menuPlaceholder}
                    />
                  )
                )}
              </div>
            )
          }}
        />
        <Dialog
          isOpen={skipPayrollDialogState.isOpen}
          onClose={handleCloseSkipDialog}
          onPrimaryActionClick={handleConfirmSkipPayroll}
          isDestructive={true}
          title={t('skipPayrollDialog.title', { payPeriod: skipPayrollDialogState.payPeriod })}
          primaryActionLabel={t('skipPayrollDialog.confirmCta')}
          closeActionLabel={t('skipPayrollDialog.cancelCta')}
        >
          {t('skipPayrollDialog.body')}
        </Dialog>
        <Dialog
          isOpen={deletePayrollDialogState.isOpen}
          onClose={handleCloseDeleteDialog}
          onPrimaryActionClick={handleConfirmDeletePayroll}
          isDestructive={true}
          title={t('deletePayrollDialog.title', {
            payPeriod: deletePayrollDialogState.payPeriod,
          })}
          primaryActionLabel={t('deletePayrollDialog.confirmCta')}
          closeActionLabel={t('deletePayrollDialog.cancelCta')}
        >
          {t('deletePayrollDialog.body')}
        </Dialog>
        {withOffcyclePayroll && (
          <div className={styles.offCycleCta}>
            <Box
              header={
                <BoxHeader
                  title={t('offCycleCta.title')}
                  description={t('offCycleCta.description')}
                />
              }
              footer={
                <Button variant="secondary" onClick={onRunOffCyclePayroll}>
                  {t('offCycleCta.button')}
                </Button>
              }
            />
          </div>
        )}
      </Flex>
    </div>
  )
}
