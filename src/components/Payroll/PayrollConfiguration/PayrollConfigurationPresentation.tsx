import type { ReactNode } from 'react'
import { useRef } from 'react'
import classNames from 'classnames'
import type { PayrollEmployeeCompensationsType } from '@gusto/embedded-api/models/components/payrollemployeecompensationstype'
import type { Employee } from '@gusto/embedded-api/models/components/employee'
import type { PayrollPayPeriodType } from '@gusto/embedded-api/models/components/payrollpayperiodtype'
import type { PayScheduleShow as PayScheduleObject } from '@gusto/embedded-api/models/components/payschedulelistitem'
import { Trans, useTranslation } from 'react-i18next'
import {
  useFormatEmployeePayRate,
  getRegularHours,
  getOvertimeHours,
  getTotalPtoHours,
  getTotalOutstandingPtoHours,
  getAdditionalEarnings,
  getReimbursements,
  formatHoursDisplay,
  calculateGrossPay,
} from '../helpers'
import { PayrollCategory } from '../payrollTypes'
import type { ApiPayrollBlocker } from '../PayrollBlocker/payrollHelpers'
import { PayrollBlockerAlerts } from '../PayrollBlocker/components/PayrollBlockerAlerts'
import styles from './PayrollConfigurationPresentation.module.scss'
import { useI18n } from '@/i18n'
import { DataView, Flex, FlexItem, Grid, PayrollLoading } from '@/components/Common'
import type { PaginationControlProps } from '@/components/Common/PaginationControl/PaginationControlTypes'
import { useComponentContext } from '@/contexts/ComponentAdapter/useComponentContext'
import { HamburgerMenu } from '@/components/Common/HamburgerMenu'
import PencilSvg from '@/assets/icons/pencil.svg?react'
import XCircle from '@/assets/icons/x-circle.svg?react'
import PlusCircle from '@/assets/icons/plus-circle.svg?react'
import CoinsHandSvg from '@/assets/icons/coins-hand.svg?react'
import { firstLastName, formatNumberAsCurrency } from '@/helpers/formattedStrings'
import { useDateFormatter } from '@/hooks/useDateFormatter'
import useContainerBreakpoints from '@/hooks/useContainerBreakpoints/useContainerBreakpoints'
import { useInternalSetting } from '@/contexts/InternalSettingsProvider/useInternalSetting'

interface PayrollConfigurationPresentationProps {
  /** CSS class name applied to the root element. */
  className?: string
  employeeCompensations: PayrollEmployeeCompensationsType[]
  employeeDetails: Employee[]
  payPeriod?: PayrollPayPeriodType
  paySchedule?: PayScheduleObject
  onCalculatePayroll: () => void
  onEdit: (employee: Employee) => void
  onToggleExclude: (employeeCompensation: PayrollEmployeeCompensationsType) => void
  onViewBlockers: () => void
  payrollCategory?: PayrollCategory
  alerts?: ReactNode
  payrollAlert?: {
    label: string
    content?: ReactNode
    variant: 'info' | 'warning'
  }
  isPending?: boolean
  isCalculating?: boolean
  payrollBlockers?: ApiPayrollBlocker[]
  pagination?: PaginationControlProps
  withReimbursements?: boolean
  isCalculateDisabled?: boolean
  grossUpEnabled?: boolean
  onGrossUpSelect?: (employeeUuid: string) => void
}

const getPayrollConfigurationTitle = (
  payPeriod: PayrollPayPeriodType | undefined,
  dateFormatter: ReturnType<typeof useDateFormatter>,
) => {
  if (payPeriod?.startDate && payPeriod.endDate) {
    return dateFormatter.formatPayPeriod(payPeriod.startDate, payPeriod.endDate)
  }
  return { startDate: '', endDate: '' }
}

/** @internal */
export const PayrollConfigurationPresentation = ({
  className,
  employeeCompensations,
  employeeDetails,
  payPeriod,
  paySchedule,
  onEdit,
  onToggleExclude,
  onCalculatePayroll,
  onViewBlockers,
  payrollCategory = PayrollCategory.Regular,
  alerts,
  payrollAlert,
  isPending,
  isCalculating,
  payrollBlockers = [],
  pagination,
  withReimbursements = true,
  isCalculateDisabled = false,
  grossUpEnabled = false,
  onGrossUpSelect,
}: PayrollConfigurationPresentationProps) => {
  const { Button, Heading, Text, Badge, Alert } = useComponentContext()
  useI18n('Payroll.PayrollConfiguration')
  const { t } = useTranslation('Payroll.PayrollConfiguration')
  const dateFormatter = useDateFormatter()
  const formatEmployeePayRate = useFormatEmployeePayRate()
  const isLegacyPayrollCompensation = useInternalSetting('legacyPayrollCompensation')
  const containerRef = useRef<HTMLDivElement>(null)
  const breakpoints = useContainerBreakpoints({ ref: containerRef })
  const isDesktop = breakpoints.includes('small')

  const employeeMap = new Map(employeeDetails.map(employee => [employee.uuid, employee]))

  const getEmployeeName = (employeeUuid: string) => {
    const employee = employeeMap.get(employeeUuid)
    const name = employee
      ? firstLastName({ first_name: employee.firstName, last_name: employee.lastName })
      : ''
    return name || t('unknownEmployeeFallback')
  }

  return (
    <div ref={containerRef} className={classNames(styles.container, className)}>
      <Flex flexDirection="column" gap={32}>
        <Flex
          flexDirection={isDesktop ? 'row' : 'column'}
          justifyContent={isDesktop ? 'space-between' : 'normal'}
          alignItems={isDesktop ? 'center' : 'stretch'}
          gap={isDesktop ? 0 : 16}
        >
          <FlexItem>
            <Heading as="h1">{t('pageTitle')}</Heading>
            {payPeriod && (
              <Text variant="supporting">
                <Trans
                  i18nKey={
                    payrollCategory === PayrollCategory.Dismissal
                      ? 'descriptionDismissal'
                      : 'description'
                  }
                  t={t}
                  components={{ dateWrapper: <Text weight="bold" as="span" /> }}
                  values={{
                    ...getPayrollConfigurationTitle(payPeriod, dateFormatter),
                    payrollType: payrollCategory,
                  }}
                />
              </Text>
            )}
          </FlexItem>
          <FlexItem flexGrow={isDesktop ? 0 : 0}>
            {isDesktop ? (
              <Button
                title={t('calculatePayrollTitle')}
                onClick={onCalculatePayroll}
                isDisabled={isCalculateDisabled || isPending || isCalculating}
              >
                {isCalculating ? t('calculatingPayroll') : t('calculatePayroll')}
              </Button>
            ) : (
              <Flex flexDirection="column" justifyContent="normal" alignItems="stretch" gap={12}>
                <Button
                  title={t('calculatePayrollTitle')}
                  onClick={onCalculatePayroll}
                  isDisabled={isCalculateDisabled || isPending || isCalculating}
                >
                  {isCalculating ? t('calculatingPayroll') : t('calculatePayroll')}
                </Button>
              </Flex>
            )}
          </FlexItem>
        </Flex>

        {(alerts || payrollAlert) && (
          <Grid gap={16} gridTemplateColumns="1fr">
            {payrollAlert && (
              <Alert label={payrollAlert.label} status={payrollAlert.variant}>
                {payrollAlert.content}
              </Alert>
            )}
            {alerts}
          </Grid>
        )}

        {isPending ? (
          <PayrollLoading
            title={isCalculating ? t('calculatingTitle') : t('loadingTitle')}
            description={isCalculating ? t('calculatingDescription') : t('loadingDescription')}
          />
        ) : (
          <>
            {payrollBlockers.length > 0 && (
              <PayrollBlockerAlerts
                blockers={payrollBlockers}
                onViewBlockersClick={onViewBlockers}
              />
            )}
            <Flex flexDirection="column" gap={20}>
              <FlexItem>
                <Heading as="h2" styledAs="h3">
                  {t('hoursAndEarningsTitle')}
                </Heading>
                <Text variant="supporting">{t('hoursAndEarningsDescription')}</Text>
              </FlexItem>

              <DataView
                label={t('employeeCompensationsTitle')}
                columns={[
                  {
                    title: t('tableColumns.employees'),
                    render: (item: PayrollEmployeeCompensationsType) => {
                      const employee = employeeMap.get(item.employeeUuid || '')
                      const payRateDisplay = formatEmployeePayRate(employee)
                      return (
                        <Flex flexDirection="column" gap={0}>
                          {getEmployeeName(item.employeeUuid || '')}
                          {payRateDisplay && (
                            <Text size="xs" variant="supporting">
                              {payRateDisplay}
                            </Text>
                          )}
                          {item.excluded && <Badge status="warning">{t('skippedBadge')}</Badge>}
                        </Flex>
                      )
                    },
                  },
                  {
                    title: t('tableColumns.hours'),
                    justify: 'end',
                    render: (item: PayrollEmployeeCompensationsType) => {
                      const hours = getRegularHours(item)
                      const overtimeHours = getOvertimeHours(item)
                      return formatHoursDisplay(hours + overtimeHours)
                    },
                  },
                  {
                    title: t('tableColumns.timeOff'),
                    justify: 'end',
                    render: (item: PayrollEmployeeCompensationsType) => {
                      const additionalHours = getTotalPtoHours(item)
                      const approvedHours = (item.paidTimeOff ?? []).reduce(
                        (total, timeOff) => total + parseFloat(timeOff.approvedRequestHours || '0'),
                        0,
                      )
                      return formatHoursDisplay(additionalHours + approvedHours)
                    },
                  },
                  ...(payrollCategory === PayrollCategory.Dismissal
                    ? [
                        {
                          title: t('tableColumns.unusedHours'),
                          justify: 'end' as const,
                          render: (item: PayrollEmployeeCompensationsType) =>
                            formatHoursDisplay(getTotalOutstandingPtoHours(item)),
                        },
                      ]
                    : []),
                  {
                    title: t('tableColumns.additionalEarnings'),
                    justify: 'end',
                    render: (item: PayrollEmployeeCompensationsType) => {
                      const earnings = getAdditionalEarnings(item)
                      return formatNumberAsCurrency(earnings)
                    },
                  },
                  ...(withReimbursements
                    ? [
                        {
                          title: t('tableColumns.reimbursements'),
                          justify: 'end' as const,
                          render: (item: PayrollEmployeeCompensationsType) => {
                            const reimbursements = getReimbursements(item)
                            return formatNumberAsCurrency(reimbursements)
                          },
                        },
                      ]
                    : []),
                  {
                    title: t('tableColumns.totalPay'),
                    justify: 'end',
                    render: (item: PayrollEmployeeCompensationsType) => {
                      // TODO: The API leaves the grossPay key out of unprocessed payrolls until
                      // regular rate of pay is enabled for the partner, so fall back to the client
                      // estimate only when the key is absent. Remove the fallback once it's enabled
                      // for every partner and the legacyPayrollCompensation setting is removed.
                      if (!isLegacyPayrollCompensation && 'grossPay' in item) {
                        return formatNumberAsCurrency(
                          Number(item.grossPay ?? 0) + getReimbursements(item),
                        )
                      }
                      const employee = employeeMap.get(item.employeeUuid || '')
                      const calculatedGrossPay = employee
                        ? calculateGrossPay(
                            item,
                            employee,
                            payPeriod?.startDate ?? undefined,
                            paySchedule,
                            payrollCategory,
                          )
                        : 0
                      return formatNumberAsCurrency(calculatedGrossPay + getReimbursements(item))
                    },
                  },
                ]}
                data={employeeCompensations}
                itemMenu={(item: PayrollEmployeeCompensationsType) => (
                  <HamburgerMenu
                    items={[
                      {
                        label: t('editMenu.edit'),
                        icon: <PencilSvg aria-hidden />,
                        onClick: () => {
                          const employee = employeeMap.get(item.employeeUuid || '')
                          if (employee) {
                            onEdit(employee)
                          }
                        },
                      },
                      {
                        label: t(item.excluded ? 'editMenu.unskip' : 'editMenu.skip'),
                        icon: item.excluded ? <PlusCircle aria-hidden /> : <XCircle aria-hidden />,
                        onClick: () => {
                          const employee = employeeMap.get(item.employeeUuid || '')
                          if (employee) {
                            onToggleExclude(item)
                          }
                        },
                      },
                      ...(grossUpEnabled
                        ? [
                            {
                              label: t('editMenu.setNetEarnings'),
                              icon: <CoinsHandSvg aria-hidden />,
                              onClick: () => {
                                if (item.employeeUuid) {
                                  onGrossUpSelect?.(item.employeeUuid)
                                }
                              },
                            },
                          ]
                        : []),
                    ]}
                    triggerLabel={t('editMenu.triggerLabel', {
                      name: getEmployeeName(item.employeeUuid || ''),
                      interpolation: { escapeValue: false },
                    })}
                  />
                )}
                pagination={pagination}
              />
            </Flex>
          </>
        )}
      </Flex>
    </div>
  )
}
