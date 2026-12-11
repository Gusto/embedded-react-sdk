import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { FormProvider, useForm, type Resolver } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useTranslation } from 'react-i18next'
import { usePayrollsCreateOffCycleMutation } from '@gusto/embedded-api/react-query/payrollsCreateOffCycle'
import { usePayrollsPrepareMutation } from '@gusto/embedded-api/react-query/payrollsPrepare'
import { usePayrollsGetBlockersSuspense } from '@gusto/embedded-api/react-query/payrollsGetBlockers'
import { OffCycleReason as ApiOffCycleReason } from '@gusto/embedded-api/models/operations/postv1companiescompanyidpayrolls'
import { usePaySchedulesGetAllSuspense } from '@gusto/embedded-api/react-query/paySchedulesGetAll'
import { useEmployeesListSuspense } from '@gusto/embedded-api/react-query/employeesList'
import { getDefaultWithholdingPayPeriod } from '../OffCycleTaxWithholdingTable/getDefaultWithholdingPayPeriod'
import { OFF_CYCLE_REASON_DEFAULTS, type OffCycleReason } from '../OffCycleReasonSelection'
import type { ApiPayrollBlocker } from '../PayrollBlocker/payrollHelpers'
import { createOffCyclePayPeriodDateFormSchema } from '../OffCyclePayPeriodDateForm/OffCyclePayPeriodDateFormTypes'
import { useOffCyclePayPeriodDateValidation } from '../OffCyclePayPeriodDateForm/useOffCyclePayPeriodDateValidation'
import type { OffCycleTaxWithholdingConfig } from '../OffCycleTaxWithholdingTable/OffCycleTaxWithholdingTableTypes'
import { chunkEmployeeUuids } from '../prepareEmployeeUuidChunks'
import type { OffCycleCreationFormData, OffCycleCreationProps } from './OffCycleCreationTypes'
import { OffCycleCreationPresentation } from './OffCycleCreationPresentation'
import { useCompanyPaymentSpeed } from '@/hooks/useCompanyPaymentSpeed'
import { BaseComponent } from '@/components/Base/Base'
import { useBase } from '@/components/Base/useBase'
import { useComponentDictionary, useI18n } from '@/i18n'
import { componentEvents } from '@/shared/constants'
import { SDKInternalError } from '@/types/sdkError'
import { Form } from '@/components/Common/Form'
import { toRFCDate } from '@/helpers/dateFormatting'
import type { MultiSelectComboBoxOption } from '@/components/Common/UI/MultiSelectComboBox/MultiSelectComboBoxTypes'

const LOCAL_TO_API_REASON: Record<OffCycleReason, ApiOffCycleReason> = {
  bonus: ApiOffCycleReason.Bonus,
  correction: ApiOffCycleReason.Correction,
}

/**
 * Creation form for off-cycle (bonus or correction) payrolls.
 *
 * Walks the user through configuring pay period dates, selecting a reason, choosing
 * employees, and setting deduction and tax withholding preferences, then submits the
 * resulting payroll for execution.
 *
 * @events
 * | Event | Description | Data |
 * | ----- | ----------- | ---- |
 * | `offCycle/created` | The off-cycle payroll has been created | `{ payrollUuid: string }` |
 * | `offCycle/blockers/viewAll` | The user chose to view the company's payroll blockers from the blocker alert | none |
 *
 * Changing the reason updates the deduction and withholding defaults — `'bonus'` skips
 * regular deductions and uses the supplemental withholding rate; `'correction'` includes
 * regular deductions and uses the regular rate.
 *
 * @param props - {@link OffCycleCreationProps} plus base component props.
 * @returns The off-cycle payroll creation form.
 * @public
 */
export function OffCycleCreation(props: OffCycleCreationProps) {
  return (
    <BaseComponent {...props}>
      <Root {...props} />
    </BaseComponent>
  )
}

function Root({ dictionary, companyId, payrollType = 'bonus', className }: OffCycleCreationProps) {
  useComponentDictionary('Payroll.OffCycleCreation', dictionary)
  useI18n('Payroll.OffCycleCreation')
  useI18n('Payroll.OffCycleReasonSelection')
  useI18n('Payroll.OffCyclePayPeriodDateForm')
  useI18n('Payroll.OffCycleDeductionsSetting')
  useI18n('Payroll.EmployeeSelection')

  const { t } = useTranslation('Payroll.OffCyclePayPeriodDateForm')
  const { t: tCreation } = useTranslation('Payroll.OffCycleCreation')
  const { onEvent, baseSubmitHandler } = useBase()

  const { paymentSpeedDays } = useCompanyPaymentSpeed(companyId)

  const { minCheckDate, minCheckOnlyDate, maxDate, minPayPeriodDate } =
    useOffCyclePayPeriodDateValidation(paymentSpeedDays)
  const { mutateAsync: createOffCyclePayroll, isPending: isCreating } =
    usePayrollsCreateOffCycleMutation()
  const { mutateAsync: preparePayroll, isPending: isPreparing } = usePayrollsPrepareMutation()
  const isPending = isCreating || isPreparing
  const pendingBatchesRef = useRef<{
    submissionKey: string
    payrollUuid: string
    batches: string[][]
  } | null>(null)

  const { data: paySchedulesData } = usePaySchedulesGetAllSuspense({ companyId })
  const paySchedule = paySchedulesData.payScheduleShowResponse?.find(schedule => schedule.active)

  const [taxWithholdingConfig, setTaxWithholdingConfig] = useState<OffCycleTaxWithholdingConfig>({
    withholdingPayPeriod: getDefaultWithholdingPayPeriod(paySchedule?.frequency),
    withholdingRate: OFF_CYCLE_REASON_DEFAULTS[payrollType].withholdingType,
  })
  const [isTaxWithholdingModalOpen, setIsTaxWithholdingModalOpen] = useState(false)

  const handleTaxWithholdingEditClick = useCallback(() => {
    setIsTaxWithholdingModalOpen(true)
  }, [])

  const handleTaxWithholdingModalDone = useCallback((config: OffCycleTaxWithholdingConfig) => {
    setTaxWithholdingConfig(config)
    setIsTaxWithholdingModalOpen(false)
  }, [])

  const handleTaxWithholdingModalCancel = useCallback(() => {
    setIsTaxWithholdingModalOpen(false)
  }, [])

  const handleViewBlockers = useCallback(() => {
    onEvent(componentEvents.OFF_CYCLE_BLOCKERS_VIEW_ALL)
  }, [onEvent])

  const { data: employeesData } = useEmployeesListSuspense({
    companyId,
    onboardedActive: true,
  })

  const { data: blockersData } = usePayrollsGetBlockersSuspense({
    companyUuid: companyId,
  })

  const blockers: ApiPayrollBlocker[] = (blockersData.payrollBlockers ?? []).map(blocker => ({
    key: blocker.key,
    message: blocker.message,
  }))

  const employees: MultiSelectComboBoxOption[] = useMemo(() => {
    const employeeList = employeesData.showEmployees ?? []
    return [...employeeList]
      .sort((a, b) => {
        const lastNameComparison = a.lastName.localeCompare(b.lastName)
        if (lastNameComparison !== 0) return lastNameComparison
        return a.firstName.localeCompare(b.firstName)
      })
      .map(employee => {
        const fullName = [employee.firstName, employee.lastName].filter(Boolean).join(' ')
        const primaryJob = employee.jobs?.find(job => job.primary) ?? employee.jobs?.[0]
        return {
          label: fullName,
          value: employee.uuid,
          description: primaryJob?.title || undefined,
        }
      })
  }, [employeesData])

  const translateValidation = (key: string, options?: Record<string, unknown>): string =>
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    t(key as any, options as any) as string

  const dynamicResolver: Resolver<OffCycleCreationFormData> = (values, context, options) => {
    const isCheckOnly = values.isCheckOnly

    const dateSchema = createOffCyclePayPeriodDateFormSchema(
      translateValidation,
      isCheckOnly ? minCheckOnlyDate : minCheckDate,
      paymentSpeedDays,
    )
    const schema = z
      .object({
        reason: z.enum(['bonus', 'correction']),
        skipRegularDeductions: z.boolean(),
        includeAllEmployees: z.boolean(),
        selectedEmployeeUuids: z.array(z.string()),
      })
      .and(dateSchema)
      .superRefine((data, ctx) => {
        if (!data.includeAllEmployees && data.selectedEmployeeUuids.length === 0) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['selectedEmployeeUuids'],
            message: tCreation('errors.noEmployeesSelected'),
          })
        }
      })

    return zodResolver(schema)(values, context, options)
  }

  const methods = useForm<OffCycleCreationFormData>({
    resolver: dynamicResolver,
    defaultValues: {
      reason: payrollType,
      isCheckOnly: false,
      startDate: null,
      endDate: null,
      checkDate: null,
      skipRegularDeductions: OFF_CYCLE_REASON_DEFAULTS[payrollType].skipDeductions,
      includeAllEmployees: false,
      selectedEmployeeUuids: [],
    },
  })

  const watchedReason = methods.watch('reason')

  useEffect(() => {
    methods.setValue(
      'skipRegularDeductions',
      OFF_CYCLE_REASON_DEFAULTS[watchedReason].skipDeductions,
    )
    setTaxWithholdingConfig(prev => ({
      ...prev,
      withholdingRate: OFF_CYCLE_REASON_DEFAULTS[watchedReason].withholdingType,
    }))
  }, [watchedReason, methods])

  const onSubmit = async (data: OffCycleCreationFormData) => {
    const { reason, checkDate, startDate, endDate } = data
    if (!checkDate || !startDate || !endDate) return
    const employeeUuids = data.includeAllEmployees
      ? employees.map(e => e.value)
      : data.selectedEmployeeUuids.length > 0
        ? data.selectedEmployeeUuids
        : undefined

    const submissionKey = JSON.stringify({
      reason,
      startDate: toRFCDate(startDate),
      endDate: toRFCDate(endDate),
      checkDate: toRFCDate(checkDate),
      skipRegularDeductions: data.skipRegularDeductions,
      isCheckOnly: data.isCheckOnly,
      employeeUuids,
      taxWithholdingConfig,
    })

    await baseSubmitHandler(data, async () => {
      if (pendingBatchesRef.current?.submissionKey !== submissionKey) {
        const [createBatch = [], ...prepareBatches] = chunkEmployeeUuids(employeeUuids ?? [])
        const response = await createOffCyclePayroll({
          request: {
            companyId,
            requestBody: {
              offCycle: true,
              offCycleReason: LOCAL_TO_API_REASON[reason],
              startDate: toRFCDate(startDate),
              endDate: toRFCDate(endDate),
              checkDate: toRFCDate(checkDate),
              skipRegularDeductions: data.skipRegularDeductions,
              isCheckOnlyPayroll: data.isCheckOnly,
              employeeUuids: employeeUuids && createBatch,
              withholdingPayPeriod: taxWithholdingConfig.withholdingPayPeriod,
              fixedWithholdingRate: taxWithholdingConfig.withholdingRate === 'supplemental',
            },
          },
        })

        const createdPayrollUuid =
          response.payrollUnprocessed?.payrollUuid ?? response.payrollUnprocessed?.uuid

        if (!createdPayrollUuid) {
          throw new SDKInternalError(tCreation('errors.missingPayrollId'))
        }

        pendingBatchesRef.current = {
          submissionKey,
          payrollUuid: createdPayrollUuid,
          batches: prepareBatches,
        }
      }

      const pending = pendingBatchesRef.current
      const { payrollUuid } = pending
      while (pending.batches.length > 0) {
        await preparePayroll({
          request: {
            companyId,
            payrollId: payrollUuid,
            requestBody: { employeeUuids: pending.batches[0] },
          },
        })
        pending.batches.shift()
      }

      pendingBatchesRef.current = null
      onEvent(componentEvents.OFF_CYCLE_CREATED, { payrollUuid })
    })
  }

  return (
    <FormProvider {...methods}>
      <Form onSubmit={methods.handleSubmit(onSubmit)}>
        <OffCycleCreationPresentation
          employees={employees}
          blockers={blockers}
          onViewBlockersClick={handleViewBlockers}
          isPending={isPending}
          minCheckDate={minCheckDate}
          minCheckOnlyDate={minCheckOnlyDate}
          maxDate={maxDate}
          minPayPeriodDate={minPayPeriodDate}
          taxWithholdingConfig={taxWithholdingConfig}
          isTaxWithholdingModalOpen={isTaxWithholdingModalOpen}
          onTaxWithholdingEditClick={handleTaxWithholdingEditClick}
          onTaxWithholdingModalDone={handleTaxWithholdingModalDone}
          onTaxWithholdingModalCancel={handleTaxWithholdingModalCancel}
          className={className}
        />
      </Form>
    </FormProvider>
  )
}
