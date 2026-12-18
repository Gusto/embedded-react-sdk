import { Trans, useTranslation } from 'react-i18next'
import classNames from 'classnames'
import type {
  PayrollShowEmployeeCompensations as EmployeeCompensations,
  PayrollShow,
} from '@gusto/embedded-api/models/components/unprocessedpayroll'
import type { CompanyBankAccount } from '@gusto/embedded-api/models/components/companybankaccount'
import { useState, useRef } from 'react'
import type {
  PayrollSubmissionBlockerType,
  UnblockOptions,
} from '@gusto/embedded-api/models/components/payrollsubmissionblockertype'
import type { PaymentSpeed } from '@gusto/embedded-api/models/components/paymentconfigs'
import type { PayrollFlowAlert } from '../PayrollFlow/PayrollFlowComponents'
import { getPayrollDisplayDates } from '../payrollDates'
import {
  calculateTotalPayroll,
  getCancelDeadlineValues,
  getPayPeriodOrCheckDateLabel,
  getPayrollTypeLabel,
  getReimbursements,
  getTotalOutstandingPtoHours,
  isDismissalPayroll,
} from '../helpers'
import { PayrollOverviewStatus } from './PayrollOverviewTypes'
import { FastAchSubmissionBlockerBanner, GenericBlocker } from './SubmissionBlockers'
import styles from './PayrollOverviewPresentation.module.scss'
import { DataView, Flex, Grid, PayrollLoading } from '@/components/Common'
import { useContainerBreakpoints } from '@/hooks/useContainerBreakpoints/useContainerBreakpoints'
import { useComponentContext } from '@/contexts/ComponentAdapter/useComponentContext'
import { useI18n } from '@/i18n'
import { useDateFormatter } from '@/hooks/useDateFormatter'
import useNumberFormatter from '@/hooks/useNumberFormatter'
import { firstLastName } from '@/helpers/formattedStrings'
import {
  compensationTypeLabels,
  FlsaStatus,
  PAYROLL_RESOLVABLE_SUBMISSION_BLOCKER_TYPES,
} from '@/shared/constants'
import type { PaginationControlProps } from '@/components/Common/PaginationControl/PaginationControlTypes'
import DownloadIcon from '@/assets/icons/download-cloud.svg?react'

interface PayrollOverviewProps {
  className?: string
  payrollData: PayrollShow
  employeeFlsaStatusByUuid?: Record<string, string | undefined>
  bankAccount?: CompanyBankAccount
  taxes: Record<string, { employee: number; employer: number }>
  status?: PayrollOverviewStatus
  isProcessed: boolean
  canCancel?: boolean
  canEdit?: boolean
  alerts?: PayrollFlowAlert[]
  submissionBlockers?: PayrollSubmissionBlockerType[]
  selectedUnblockOptions?: Record<string, string>
  wireInConfirmationRequest?: React.ReactNode
  printChecksBanner?: React.ReactNode
  pagination?: PaginationControlProps
  onEdit: () => void
  onSubmit: () => void
  onCancel: () => void
  onPayrollReceipt: () => void
  onPaystubDownload: (employeeId: string) => void
  onUnblockOptionChange?: (blockerType: string, value: string) => void
  withReimbursements?: boolean
  paymentSpeed?: PaymentSpeed
  downloadingEmployeeIds?: ReadonlySet<string>
}

/** @internal */
export const PayrollOverviewPresentation = ({
  className,
  onEdit,
  onSubmit,
  onCancel,
  onPayrollReceipt,
  onPaystubDownload,
  payrollData,
  employeeFlsaStatusByUuid = {},
  bankAccount,
  taxes,
  status = PayrollOverviewStatus.Viewing,
  isProcessed,
  canCancel = false,
  canEdit = true,
  alerts = [],
  submissionBlockers = [],
  selectedUnblockOptions = {},
  onUnblockOptionChange,
  wireInConfirmationRequest,
  printChecksBanner,
  withReimbursements = true,
  paymentSpeed,
  pagination,
  downloadingEmployeeIds = new Set<string>(),
}: PayrollOverviewProps) => {
  const { Alert, Badge, Button, ButtonIcon, Dialog, Heading, Text, Tabs } = useComponentContext()
  useI18n('Payroll.PayrollOverview')
  const dateFormatter = useDateFormatter()
  const { t } = useTranslation('Payroll.PayrollOverview')
  const formatCurrency = useNumberFormatter('currency')
  const [selectedTab, setSelectedTab] = useState('companyPays')
  const [isCancelDialogOpen, setIsCancelDialogOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const breakpoints = useContainerBreakpoints({ ref: containerRef })
  const isDesktop = breakpoints.includes('sm')

  const isLoading =
    status === PayrollOverviewStatus.Submitting ||
    status === PayrollOverviewStatus.Recalculating ||
    status === PayrollOverviewStatus.Cancelling

  const pageHeading = (
    <Heading as="h1">{isProcessed ? t('summaryTitle') : t('overviewTitle')}</Heading>
  )
  const isDismissal = isDismissalPayroll(payrollData.offCycleReason)

  const pageSubtitle = (
    <Text>
      <Trans
        i18nKey={isDismissal ? 'pageSubtitleDismissal' : 'pageSubtitle'}
        t={t}
        components={{ dateWrapper: <Text weight="bold" as="span" /> }}
        values={{
          payPeriod: getPayPeriodOrCheckDateLabel(payrollData, dateFormatter),
          payrollType: getPayrollTypeLabel(payrollData),
        }}
      />
    </Text>
  )

  if (status === PayrollOverviewStatus.Cancelled) {
    return (
      <div ref={containerRef} className={classNames(styles.container, className)}>
        <Flex flexDirection="column" alignItems="stretch">
          <Flex justifyContent="space-between" alignItems="flex-start" gap={16}>
            <Flex flexDirection="column" gap={4}>
              {pageHeading}
              {pageSubtitle}
            </Flex>
          </Flex>
          <Alert status="info" label={t('cancelledEmptyState')} />
        </Flex>
      </div>
    )
  }

  const totalPayroll = calculateTotalPayroll(payrollData)

  const expectedDebitDate =
    payrollData.payrollStatusMeta?.expectedDebitTime ?? payrollData.payrollDeadline
  const { checkDate: displayCheckDate } = getPayrollDisplayDates(payrollData)

  const getCompanyTaxes = (employeeCompensation: EmployeeCompensations) => {
    return (
      employeeCompensation.taxes?.reduce(
        (acc, tax) => (tax.employer ? acc + Number(tax.amount) : acc),
        0,
      ) ?? 0
    )
  }
  const getCompanyBenefits = (employeeCompensation: EmployeeCompensations) => {
    return (
      employeeCompensation.benefits?.reduce(
        (acc, benefit) =>
          benefit.companyContribution ? acc + Number(benefit.companyContribution) : acc,
        0,
      ) ?? 0
    )
  }
  const getCompanyCost = (employeeCompensation: EmployeeCompensations) => {
    return (
      Number(employeeCompensation.grossPay) +
      getReimbursements(employeeCompensation) +
      getCompanyTaxes(employeeCompensation) +
      getCompanyBenefits(employeeCompensation)
    )
  }

  const fastAchBlocker = submissionBlockers.find(
    blocker =>
      blocker.blockerType === 'fast_ach_threshold_exceeded' ||
      blocker.blockerType === 'needs_earned_access_for_fast_ach',
  )
  const selectedUnblockType = fastAchBlocker
    ? selectedUnblockOptions[fastAchBlocker.blockerType || '']
    : undefined
  const selectedUnblockOption = fastAchBlocker?.unblockOptions?.find(
    (option: UnblockOptions) => option.unblockType === selectedUnblockType,
  )

  const isWireFunds = selectedUnblockType === 'wire_in'
  const isFourDayDirectDeposit = selectedUnblockType === 'move_to_four_day'

  const getEmployeeHours = (
    employeeCompensations: EmployeeCompensations,
  ): Record<string, number> => {
    return (
      employeeCompensations.hourlyCompensations?.reduce(
        (acc, hourlyCompensation) => {
          if (typeof hourlyCompensation.name === 'undefined') {
            return acc
          }
          const name = hourlyCompensation.name.toLowerCase()
          const currentHours = acc[name] ?? 0
          acc[name] = currentHours + Number(hourlyCompensation.hours || 0)
          return acc
        },
        {} as Record<string, number>,
      ) || {}
    )
  }
  const getEmployeePtoHours = (employeeCompensations: EmployeeCompensations) => {
    return (
      employeeCompensations.paidTimeOff?.reduce((acc, paidTimeOff) => {
        return acc + Number(paidTimeOff.hours || 0)
      }, 0) ?? 0
    )
  }

  const companyPaysColumns: Array<{
    key: string
    title: string
    justify?: 'start' | 'end'
    render: (item: EmployeeCompensations) => React.ReactNode
  }> = [
    {
      key: 'employeeName',
      title: t('tableHeaders.employees'),
      render: (employeeCompensations: EmployeeCompensations) => (
        <Flex flexDirection="column" gap={0}>
          {firstLastName({
            first_name: employeeCompensations.firstName,
            last_name: employeeCompensations.lastName,
          })}
          {employeeCompensations.excluded && <Badge status="warning">{t('skippedBadge')}</Badge>}
        </Flex>
      ),
    },
    {
      key: 'grossPay',
      title: t('tableHeaders.grossPay'),
      justify: 'end',
      render: (employeeCompensations: EmployeeCompensations) =>
        formatCurrency(Number(employeeCompensations.grossPay)),
    },
    ...(withReimbursements
      ? [
          {
            key: 'reimbursements',
            title: t('tableHeaders.reimbursements'),
            justify: 'end' as const,
            render: (employeeCompensation: EmployeeCompensations) =>
              formatCurrency(getReimbursements(employeeCompensation)),
          },
        ]
      : []),
    {
      key: 'companyTaxes',
      title: t('tableHeaders.companyTaxes'),
      justify: 'end',
      render: (employeeCompensation: EmployeeCompensations) =>
        formatCurrency(getCompanyTaxes(employeeCompensation)),
    },
    {
      key: 'companyBenefits',
      title: t('tableHeaders.companyBenefits'),
      justify: 'end',
      render: (employeeCompensation: EmployeeCompensations) =>
        formatCurrency(getCompanyBenefits(employeeCompensation)),
    },
    {
      key: 'companyPays',
      title: t('tableHeaders.companyPays'),
      justify: 'end',
      render: (employeeCompensation: EmployeeCompensations) =>
        formatCurrency(getCompanyCost(employeeCompensation)),
    },
  ]
  if (isProcessed && isDesktop) {
    companyPaysColumns.push({
      key: 'paystubs',
      title: t('tableHeaders.paystub'),
      justify: 'end',
      render: (employeeCompensations: EmployeeCompensations) => {
        const isDownloading =
          !!employeeCompensations.employeeUuid &&
          downloadingEmployeeIds.has(employeeCompensations.employeeUuid)
        return (
          <Flex justifyContent="flex-end">
            <ButtonIcon
              aria-label={t('downloadPaystubLabel', {
                name: firstLastName({
                  first_name: employeeCompensations.firstName,
                  last_name: employeeCompensations.lastName,
                }),
                interpolation: { escapeValue: false },
              })}
              variant="tertiary"
              isLoading={isDownloading}
              onClick={() => {
                if (employeeCompensations.employeeUuid) {
                  onPaystubDownload(employeeCompensations.employeeUuid)
                }
              }}
            >
              <DownloadIcon />
            </ButtonIcon>
          </Flex>
        )
      },
    })
  }
  const tabs = [
    {
      id: 'companyPays',
      label: t('dataViews.companyPaysTab'),
      content: (
        <DataView
          label={t('dataViews.companyPaysTable')}
          columns={companyPaysColumns}
          data={payrollData.employeeCompensations ?? []}
          pagination={pagination}
          itemMenu={
            isProcessed && !isDesktop
              ? (employeeCompensations: EmployeeCompensations) => {
                  const isDownloading =
                    !!employeeCompensations.employeeUuid &&
                    downloadingEmployeeIds.has(employeeCompensations.employeeUuid)
                  return (
                    <ButtonIcon
                      aria-label={t('downloadPaystubLabel', {
                        name: firstLastName({
                          first_name: employeeCompensations.firstName,
                          last_name: employeeCompensations.lastName,
                        }),
                        interpolation: { escapeValue: false },
                      })}
                      variant="tertiary"
                      isLoading={isDownloading}
                      onClick={() => {
                        if (employeeCompensations.employeeUuid) {
                          onPaystubDownload(employeeCompensations.employeeUuid)
                        }
                      }}
                    >
                      <DownloadIcon />
                    </ButtonIcon>
                  )
                }
              : undefined
          }
          footer={() => ({
            employeeName: (
              <>
                {t('tableHeaders.footerTotalsLabel')}
                <Text variant="supporting" size="sm">
                  {t('tableHeaders.footerTotalsDescription')}
                </Text>
              </>
            ),
            grossPay: formatCurrency(Number(payrollData.totals?.grossPay ?? 0)),
            ...(withReimbursements
              ? {
                  reimbursements: formatCurrency(Number(payrollData.totals?.reimbursements ?? 0)),
                }
              : {}),
            companyTaxes: formatCurrency(Number(payrollData.totals?.employerTaxes ?? 0)),
            companyBenefits: formatCurrency(Number(payrollData.totals?.benefits ?? 0)),
            companyPays: formatCurrency(totalPayroll),
          })}
        />
      ),
    },
    {
      id: 'hoursWorked',
      label: t('dataViews.hoursWorkedTab'),
      content: (
        <DataView
          label={t('dataViews.hoursWorkedTable')}
          columns={[
            {
              title: t('tableHeaders.employees'),
              render: (employeeCompensations: EmployeeCompensations) => (
                <Flex flexDirection="column" gap={0}>
                  {firstLastName({
                    first_name: employeeCompensations.firstName,
                    last_name: employeeCompensations.lastName,
                  })}
                  {employeeCompensations.excluded && (
                    <Badge status="warning">{t('skippedBadge')}</Badge>
                  )}
                </Flex>
              ),
            },
            {
              title: t('tableHeaders.compensationType'),
              render: (employeeCompensations: EmployeeCompensations) => {
                const flsaStatus = employeeCompensations.employeeUuid
                  ? employeeFlsaStatusByUuid[employeeCompensations.employeeUuid]
                  : undefined

                switch (flsaStatus) {
                  case FlsaStatus.EXEMPT:
                    return t('compensationTypeLabels.exempt')
                  case FlsaStatus.NONEXEMPT:
                    return t('compensationTypeLabels.nonexempt')
                  default:
                    return flsaStatus ?? ''
                }
              },
            },
            {
              title: t('tableHeaders.regular'),
              render: (employeeCompensations: EmployeeCompensations) =>
                getEmployeeHours(employeeCompensations)[
                  compensationTypeLabels.REGULAR_HOURS_NAME
                ] || 0,
            },
            {
              title: t('tableHeaders.overtime'),
              render: (employeeCompensations: EmployeeCompensations) =>
                getEmployeeHours(employeeCompensations)[compensationTypeLabels.OVERTIME_NAME] || 0,
            },
            {
              title: t('tableHeaders.doubleOT'),
              render: (employeeCompensations: EmployeeCompensations) =>
                getEmployeeHours(employeeCompensations)[
                  compensationTypeLabels.DOUBLE_OVERTIME_NAME
                ] || 0,
            },
            {
              title: t('tableHeaders.timeOff'),
              render: (employeeCompensations: EmployeeCompensations) =>
                getEmployeePtoHours(employeeCompensations),
            },
            ...(isDismissal
              ? [
                  {
                    title: t('tableHeaders.unusedHours'),
                    render: (employeeCompensations: EmployeeCompensations) =>
                      getTotalOutstandingPtoHours(employeeCompensations),
                  },
                ]
              : []),
            {
              title: t('tableHeaders.totalHours'),
              render: (employeeCompensations: EmployeeCompensations) =>
                Object.values(getEmployeeHours(employeeCompensations)).reduce(
                  (acc, hours) => acc + hours,
                  0,
                ) +
                getEmployeePtoHours(employeeCompensations) +
                (isDismissal ? getTotalOutstandingPtoHours(employeeCompensations) : 0),
            },
          ]}
          data={payrollData.employeeCompensations ?? []}
          pagination={pagination}
        />
      ),
    },
    {
      id: 'employeeTakeHome',
      label: t('dataViews.employeeTakeHomeTab'),
      content: (
        <DataView
          label={t('dataViews.employeeTakeHomeTable')}
          columns={[
            {
              title: t('tableHeaders.employees'),
              render: (employeeCompensations: EmployeeCompensations) => (
                <Flex flexDirection="column" gap={0}>
                  {firstLastName({
                    first_name: employeeCompensations.firstName,
                    last_name: employeeCompensations.lastName,
                  })}
                  {employeeCompensations.excluded && (
                    <Badge status="warning">{t('skippedBadge')}</Badge>
                  )}
                </Flex>
              ),
            },
            {
              title: t('tableHeaders.paymentType'),
              render: (employeeCompensations: EmployeeCompensations) =>
                employeeCompensations.paymentMethod ?? '',
            },
            {
              title: t('tableHeaders.grossPay'),
              render: (employeeCompensations: EmployeeCompensations) =>
                formatCurrency(Number(employeeCompensations.grossPay ?? 0)),
            },
            {
              title: t('tableHeaders.deductions'),
              render: (employeeCompensations: EmployeeCompensations) =>
                formatCurrency(
                  employeeCompensations.deductions?.reduce(
                    (acc, deduction) => acc + Number(deduction.amount),
                    0,
                  ) ?? 0,
                ),
            },
            ...(withReimbursements
              ? [
                  {
                    title: t('tableHeaders.reimbursements'),
                    render: (employeeCompensations: EmployeeCompensations) =>
                      formatCurrency(getReimbursements(employeeCompensations)),
                  },
                ]
              : []),
            {
              title: t('tableHeaders.employeeTaxes'),
              render: (employeeCompensations: EmployeeCompensations) =>
                formatCurrency(
                  employeeCompensations.taxes?.reduce(
                    (acc, tax) => (tax.employer ? acc : acc + Number(tax.amount)),
                    0,
                  ) ?? 0,
                ),
            },
            {
              title: t('tableHeaders.employeeBenefits'),
              render: (employeeCompensations: EmployeeCompensations) =>
                formatCurrency(
                  employeeCompensations.benefits?.reduce(
                    (acc, benefit) => acc + Number(benefit.employeeDeduction ?? 0),
                    0,
                  ) ?? 0,
                ),
            },
            {
              title: t('tableHeaders.payment'),
              render: (employeeCompensations: EmployeeCompensations) =>
                formatCurrency(
                  Number(employeeCompensations.netPay ?? 0) +
                    getReimbursements(employeeCompensations),
                ),
            },
          ]}
          data={payrollData.employeeCompensations ?? []}
          pagination={pagination}
        />
      ),
    },
    {
      id: 'taxes',
      label: t('dataViews.taxesTab'),
      content: (
        <Flex flexDirection="column" gap={32}>
          <DataView
            label={t('dataViews.taxesTable')}
            columns={[
              {
                key: 'taxDescription',
                title: t('tableHeaders.taxDescription'),
                render: taxKey => taxKey,
              },
              {
                key: 'byYourEmployees',
                title: t('tableHeaders.byYourEmployees'),
                render: taxKey => formatCurrency(taxes[taxKey]?.employee ?? 0),
              },
              {
                key: 'byYourCompany',
                title: t('tableHeaders.byYourCompany'),
                render: taxKey => formatCurrency(taxes[taxKey]?.employer ?? 0),
              },
            ]}
            footer={() => ({
              taxDescription: (
                <Text weight="semibold" size="sm">
                  {t('totalsLabel')}
                </Text>
              ),
              byYourEmployees: formatCurrency(Number(payrollData.totals?.employeeTaxes ?? 0)),
              byYourCompany: formatCurrency(Number(payrollData.totals?.employerTaxes ?? 0)),
            })}
            data={Object.keys(taxes)}
          />

          <DataView
            label={t('dataViews.debitedTable')}
            columns={[
              {
                title: t('tableHeaders.debitedByGusto'),
                render: ({ label }) => label,
              },
              {
                title: t('tableHeaders.taxesTotal'),
                render: ({ value }) => formatCurrency(Number(value)),
              },
            ]}
            data={[
              { label: t('directDepositLabel'), value: payrollData.totals?.netPayDebit || '0' },
              ...(withReimbursements
                ? [
                    {
                      label: t('reimbursementLabel'),
                      value: payrollData.totals?.reimbursementDebit || '0',
                    },
                  ]
                : []),
              {
                label: t('garnishmentsLabel'),
                value: payrollData.totals?.childSupportDebit || '0',
              },
              { label: t('taxesLabel'), value: payrollData.totals?.taxDebit || '0' },
            ]}
          />
        </Flex>
      ),
    },
  ]

  const actions = isProcessed ? (
    <>
      <Button onClick={onPayrollReceipt} variant="secondary" isDisabled={isLoading}>
        {t('payrollReceiptCta')}
      </Button>
      {canCancel && (
        <Button
          onClick={() => {
            setIsCancelDialogOpen(true)
          }}
          variant="error"
          isDisabled={isLoading}
        >
          {t('cancelCta')}
        </Button>
      )}
    </>
  ) : (
    <>
      {canEdit && (
        <Button onClick={onEdit} variant="secondary" isDisabled={isLoading}>
          {t('editCta')}
        </Button>
      )}
      <Button
        onClick={onSubmit}
        isDisabled={
          isLoading ||
          (submissionBlockers.length > 0 &&
            (submissionBlockers.some(
              blocker =>
                !PAYROLL_RESOLVABLE_SUBMISSION_BLOCKER_TYPES.includes(blocker.blockerType || ''),
            ) ||
              submissionBlockers.some(
                blocker => !selectedUnblockOptions[blocker.blockerType || ''],
              )))
        }
      >
        {t('submitCta')}
      </Button>
    </>
  )

  return (
    <div ref={containerRef} className={classNames(styles.container, className)}>
      <Flex flexDirection="column" alignItems="stretch">
        <Flex justifyContent="space-between" alignItems="flex-start" gap={16}>
          <Flex flexDirection="column" gap={4}>
            {pageHeading}
            {pageSubtitle}
          </Flex>
          {isDesktop && (
            <Flex gap={8} justifyContent="flex-end">
              {actions}
            </Flex>
          )}
        </Flex>
        {!isDesktop && (
          <Grid
            gridTemplateColumns={
              !isProcessed && canEdit ? ['minmax(0, 1fr)', 'minmax(0, 1fr)'] : '1fr'
            }
            gap={8}
          >
            {actions}
          </Grid>
        )}
        {status === PayrollOverviewStatus.Cancelling ? (
          <PayrollLoading title={t('cancellingTitle')} />
        ) : status === PayrollOverviewStatus.Submitting ? (
          <PayrollLoading title={t('loadingTitle')} description={t('loadingDescription')} />
        ) : status === PayrollOverviewStatus.Recalculating ? (
          <PayrollLoading
            title={t('recalculatingTitle')}
            description={t('recalculatingDescription')}
          />
        ) : (
          <>
            {wireInConfirmationRequest}
            {alerts.length > 0 && (
              <Flex flexDirection={'column'} gap={16}>
                {alerts.map(alert => (
                  <Alert
                    key={`${alert.type}-${alert.title}`}
                    label={alert.title}
                    status={alert.type}
                    onDismiss={alert.onDismiss}
                  >
                    {alert.content ?? null}
                  </Alert>
                ))}
              </Flex>
            )}
            {submissionBlockers.length > 0 &&
              onUnblockOptionChange &&
              submissionBlockers.map(blocker => {
                const blockerType = blocker.blockerType || ''

                if (PAYROLL_RESOLVABLE_SUBMISSION_BLOCKER_TYPES.includes(blockerType)) {
                  return (
                    <FastAchSubmissionBlockerBanner
                      key={blockerType}
                      blocker={blocker}
                      selectedValue={selectedUnblockOptions[blockerType]}
                      onUnblockOptionChange={onUnblockOptionChange}
                      paymentSpeed={paymentSpeed}
                    />
                  )
                }

                return <GenericBlocker key={blockerType} blocker={blocker} />
              })}
            <Heading as="h2" styledAs="h3">
              {isWireFunds
                ? t('payrollSummaryTitleWire')
                : isFourDayDirectDeposit
                  ? t('payrollSummaryTitleFourDay')
                  : t('payrollSummaryTitle')}
            </Heading>

            {isWireFunds ? (
              <DataView
                label={t('payrollSummaryLabel')}
                columns={[
                  {
                    title: t('tableHeaders.totalPayroll'),
                    render: () => formatCurrency(totalPayroll),
                  },
                  {
                    title: t('tableHeaders.wireAmount'),
                    render: () => {
                      const metadata = selectedUnblockOption?.metadata as
                        { wire_in_amount?: string } | undefined
                      const wireAmount = metadata?.wire_in_amount
                      return wireAmount ? formatCurrency(Number(wireAmount)) : '-'
                    },
                  },
                  {
                    title: t('tableHeaders.wireTransferDeadline'),
                    render: () => {
                      const metadata = selectedUnblockOption?.metadata as
                        { wire_in_deadline?: string } | undefined
                      const wireDeadline = metadata?.wire_in_deadline
                      const formattedTime = dateFormatter.formatWithTime(wireDeadline)
                      const formattedDate = dateFormatter.formatShortWithYear(wireDeadline)
                      return wireDeadline ? `${formattedTime.time} on ${formattedDate}` : '-'
                    },
                  },
                  {
                    title: t('tableHeaders.employeePayDate'),
                    render: () =>
                      selectedUnblockOption?.checkDate
                        ? dateFormatter.formatShortWithYear(selectedUnblockOption.checkDate)
                        : '-',
                  },
                ]}
                data={[{}]}
              />
            ) : isFourDayDirectDeposit ? (
              <DataView
                label={t('payrollSummaryLabel')}
                columns={[
                  {
                    title: t('tableHeaders.totalPayroll'),
                    render: () => formatCurrency(totalPayroll),
                  },
                  {
                    title: t('tableHeaders.debitAmount'),
                    render: () => {
                      const debitAmount = payrollData.totals?.companyDebit
                      return formatCurrency(Number(debitAmount ?? 0))
                    },
                  },
                  {
                    title: t('tableHeaders.debitAccount'),
                    render: () => bankAccount?.hiddenAccountNumber ?? '',
                  },
                  {
                    title: t('tableHeaders.debitDate'),
                    render: () => {
                      const metadata = selectedUnblockOption?.metadata as
                        { debit_date?: string } | undefined
                      const debitDate = metadata?.debit_date
                      return dateFormatter.formatShortWithYear(debitDate)
                    },
                  },
                  {
                    title: t('tableHeaders.employeePayDate'),
                    render: () =>
                      selectedUnblockOption?.checkDate
                        ? dateFormatter.formatShortWithYear(selectedUnblockOption.checkDate)
                        : '-',
                  },
                ]}
                data={[{}]}
              />
            ) : (
              <DataView
                label={t('payrollSummaryLabel')}
                columns={[
                  {
                    title: t('tableHeaders.totalPayroll'),
                    render: () => formatCurrency(totalPayroll),
                  },
                  {
                    title: t('tableHeaders.debitAmount'),
                    render: () => formatCurrency(Number(payrollData.totals?.companyDebit ?? 0)),
                  },
                  {
                    title: t('tableHeaders.debitAccount'),
                    render: () => bankAccount?.hiddenAccountNumber ?? '',
                  },
                  {
                    title: t('tableHeaders.debitDate'),
                    render: () => dateFormatter.formatShortWithYear(expectedDebitDate),
                  },
                  {
                    title: t('tableHeaders.employeePayDate'),
                    render: () => dateFormatter.formatShortWithYear(displayCheckDate),
                  },
                ]}
                data={[{}]}
              />
            )}
            {printChecksBanner}
            <Tabs
              onSelectionChange={setSelectedTab}
              selectedId={selectedTab}
              aria-label={t('dataViews.label')}
              tabs={tabs}
            />
            {isCancelDialogOpen && (
              <Dialog
                isOpen={isCancelDialogOpen}
                onClose={() => {
                  setIsCancelDialogOpen(false)
                }}
                onPrimaryActionClick={onCancel}
                shouldCloseOnBackdropClick={true}
                primaryActionLabel={t('confirmCancelCta')}
                isDestructive={true}
                closeActionLabel={t('declineCancelCta')}
                title={t(isDismissal ? 'cancelDialogTitleDismissal' : 'cancelDialogTitle', {
                  payPeriod: getPayPeriodOrCheckDateLabel(payrollData, dateFormatter),
                })}
              >
                <Flex gap={14} flexDirection="column">
                  <Text>{t('cancelDialogDescription')}</Text>
                  {Number(payrollData.totals?.netPayDebit ?? 0) > 0 && (
                    <Text>
                      {t(
                        'cancelDialogDescriptionDeadline',
                        getCancelDeadlineValues(payrollData, dateFormatter),
                      )}
                    </Text>
                  )}
                </Flex>
              </Dialog>
            )}
          </>
        )}
      </Flex>
    </div>
  )
}
