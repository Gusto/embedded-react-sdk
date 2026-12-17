import { useEmployeesGetSuspense } from '@gusto/embedded-api/react-query/employeesGet'
import { useEmployeePaymentMethodsGetBankAccountsSuspense } from '@gusto/embedded-api/react-query/employeePaymentMethodsGetBankAccounts'
import { usePayrollsUpdateMutation } from '@gusto/embedded-api/react-query/payrollsUpdate'
import type { PayrollEmployeeCompensationsType } from '@gusto/embedded-api/models/components/payrollemployeecompensationstype'
import type { PayrollUpdateEmployeeCompensations } from '@gusto/embedded-api/models/components/payrollupdate'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import { usePayrollsGetSuspense } from '@gusto/embedded-api/react-query/payrollsGet'
import { usePreparedPayrollData } from '../usePreparedPayrollData'
import { PREPARE_QUERY_KEY } from '../PayrollConfiguration/usePayrollConfigurationData'
import { derivePayrollCategory, isOffCyclePayroll, PayrollCategory } from '../payrollTypes'
import { cleanupReimbursements, getMaxPayPeriodHours } from '../helpers'
import { RropPayrollEditEmployee } from '../RropPayrollEditEmployee/RropPayrollEditEmployee'
import { PayrollEditEmployeePresentation } from './PayrollEditEmployeePresentation'
import { useInternalSetting } from '@/contexts/InternalSettingsProvider/useInternalSetting'
import { componentEvents } from '@/shared/constants'
import type { BaseComponentInterface } from '@/components/Base/Base'
import { BaseComponent } from '@/components/Base/Base'
import { useComponentDictionary, useI18n } from '@/i18n'
import { useComponentContext } from '@/contexts/ComponentAdapter/useComponentContext'
import { EmptyData } from '@/components/Common'
import { useBase } from '@/components/Base/useBase'
import { ensureRequired } from '@/helpers/ensureRequired'

/**
 * Props for {@link PayrollEditEmployee}.
 *
 * @public
 */
export interface PayrollEditEmployeeProps extends BaseComponentInterface<'Payroll.PayrollEditEmployee'> {
  /** The associated employee identifier. */
  employeeId: string
  /** The associated company identifier. */
  companyId: string
  /** The associated payroll identifier. */
  payrollId: string
  /** Whether to show reimbursement fields. Defaults to `true`. */
  withReimbursements?: boolean
}

/**
 * Editor for an individual employee's compensation within a payroll run.
 *
 * Allows modification of pay rates, hours, time off, additional earnings,
 * reimbursements, and payment method for a single employee on the specified payroll.
 *
 * @events
 * | Event | Description | Data |
 * | ----- | ----------- | ---- |
 * | `runPayroll/employee/saved` | Fired when employee payroll compensation changes are saved | `{ payrollPrepared, employee }` |
 * | `runPayroll/employee/cancelled` | Fired when the user cancels editing employee payroll compensation | — |
 *
 * @param props - {@link PayrollEditEmployeeProps} plus base component props.
 * @returns The employee compensation editor.
 * @public
 *
 * @example
 * ```tsx
 * import { Payroll } from '@gusto/embedded-react-sdk'
 *
 * function MyComponent() {
 *   return (
 *     <Payroll.PayrollEditEmployee
 *       employeeId="your-employee-id"
 *       companyId="your-company-id"
 *       payrollId="your-payroll-id"
 *       onEvent={() => {}}
 *     />
 *   )
 * }
 * ```
 */
export function PayrollEditEmployee(props: PayrollEditEmployeeProps) {
  const isLegacyPayrollCompensation = useInternalSetting('legacyPayrollCompensation')

  if (!isLegacyPayrollCompensation) {
    return <RropPayrollEditEmployee {...props} />
  }

  return (
    <BaseComponent {...props}>
      <Root {...props}>{props.children}</Root>
    </BaseComponent>
  )
}

const Root = ({
  employeeId,
  companyId,
  payrollId,
  onEvent,
  dictionary,
  withReimbursements = true,
  className,
}: PayrollEditEmployeeProps) => {
  useComponentDictionary('Payroll.PayrollEditEmployee', dictionary)
  useI18n('Payroll.PayrollEditEmployee')
  const { t } = useTranslation('Payroll.PayrollEditEmployee')
  const { Button } = useComponentContext()

  const queryClient = useQueryClient()
  const { LoadingIndicator, baseSubmitHandler } = useBase()

  const { data: employeeData } = useEmployeesGetSuspense({ employeeId })
  const { data: bankAccountsList } = useEmployeePaymentMethodsGetBankAccountsSuspense({
    employeeId,
  })
  const memoizedEmployeeId = useMemo(() => [employeeId], [employeeId])
  const { data: payrollData } = usePayrollsGetSuspense({ companyId, payrollId })
  const isTransitionPayroll =
    derivePayrollCategory(payrollData.payrollShow ?? {}) === PayrollCategory.Transition
  const { preparedPayroll, paySchedule, isLoading, isPayrollAlreadySubmitted } =
    usePreparedPayrollData({
      companyId,
      payrollId,
      employeeUuids: memoizedEmployeeId,
      isTransitionPayroll,
    })

  const { mutateAsync: updatePayroll, isPending } = usePayrollsUpdateMutation()

  const employee = ensureRequired(employeeData.employeeShow)
  const employeeCompensation = preparedPayroll?.employeeCompensations?.find(
    comp => comp.employeeUuid === employeeId,
  )
  const bankAccounts = bankAccountsList.employeeBankAccounts || []
  const hasDirectDepositSetup = bankAccounts.length > 0
  const payrollCategory = derivePayrollCategory(preparedPayroll ?? {})
  const usesItemizedReimbursements = !isOffCyclePayroll(payrollCategory)

  const transformEmployeeCompensation = ({
    paymentMethod,
    reimbursements,
    customWithholdings,
    ...compensation
  }: PayrollEmployeeCompensationsType): PayrollUpdateEmployeeCompensations => {
    return {
      ...compensation,
      // The legacy editor edits hours, not per-workweek breakdowns, so omit
      // breakdowns and let the API use the hours we send.
      hourlyCompensations: compensation.hourlyCompensations?.map(hourlyCompensation => {
        const { breakdowns, ...hourlyCompensationWithoutBreakdowns } = hourlyCompensation
        return hourlyCompensationWithoutBreakdowns
      }),
      fixedCompensations: compensation.fixedCompensations?.map(fixedCompensation => {
        const { breakdowns, ...fixedCompensationWithoutBreakdowns } = fixedCompensation
        return fixedCompensationWithoutBreakdowns
      }),
      ...(paymentMethod && paymentMethod !== 'Historical' ? { paymentMethod } : {}),
      memo: compensation.memo || undefined,
      // Off-cycle payrolls write reimbursements via the legacy fixed_compensations field; the
      // itemized array gets rejected by the `emb_off_cycle_disable_named_reimbursements` backend
      // flag (default-on globally, expected removal 2026-09-01).
      // TODO(post-2026-09-01): drop the branch once the flag is gone.
      ...(usesItemizedReimbursements && reimbursements
        ? { reimbursements: cleanupReimbursements(reimbursements) }
        : {}),
    }
  }

  const onSave = async (updatedCompensation: PayrollEmployeeCompensationsType) => {
    const transformedCompensation = transformEmployeeCompensation(updatedCompensation)
    await baseSubmitHandler(null, async () => {
      const result = await updatePayroll({
        request: {
          companyId,
          payrollId,
          payrollUpdate: {
            employeeCompensations: [transformedCompensation],
          },
        },
      })

      await queryClient.invalidateQueries({
        queryKey: [PREPARE_QUERY_KEY, payrollId],
      })

      onEvent(componentEvents.RUN_PAYROLL_EMPLOYEE_SAVED, {
        payrollPrepared: result.payrollPrepared,
        employee,
      })
    })
  }

  const onCancel = () => {
    onEvent(componentEvents.RUN_PAYROLL_EMPLOYEE_CANCELLED)
  }

  if (isLoading) {
    return <LoadingIndicator />
  }

  if (isPayrollAlreadySubmitted) {
    return (
      <EmptyData
        title={t('alreadySubmitted.title')}
        description={t('alreadySubmitted.description')}
      >
        <Button variant="secondary" onClick={onCancel}>
          {t('alreadySubmitted.backCta')}
        </Button>
      </EmptyData>
    )
  }

  return (
    <PayrollEditEmployeePresentation
      className={className}
      onSave={onSave}
      onCancel={onCancel}
      employee={employee}
      isPending={isPending}
      employeeCompensation={employeeCompensation}
      fixedCompensationTypes={preparedPayroll?.fixedCompensationTypes || []}
      payPeriodStartDate={preparedPayroll?.payPeriod?.startDate ?? undefined}
      maxPayPeriodHours={getMaxPayPeriodHours(preparedPayroll?.payPeriod)}
      paySchedule={paySchedule}
      payrollCategory={payrollCategory}
      withReimbursements={withReimbursements}
      hasDirectDepositSetup={hasDirectDepositSetup}
    />
  )
}
