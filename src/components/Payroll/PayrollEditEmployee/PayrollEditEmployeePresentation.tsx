import { FormProvider, useFieldArray, useForm, useWatch } from 'react-hook-form'
import { useMemo, useRef, useState } from 'react'
import classNames from 'classnames'
import type { Employee } from '@gusto/embedded-api/models/components/employee'
import type {
  FixedCompensations,
  PayrollEmployeeCompensationsType,
  PayrollEmployeeCompensationsTypePaidTimeOff,
  Reimbursements as Reimbursement,
} from '@gusto/embedded-api/models/components/payrollemployeecompensationstype'
import { PayrollEmployeeCompensationsTypePaymentMethod } from '@gusto/embedded-api/models/components/payrollemployeecompensationstype'
import type { PayrollFixedCompensationTypesType } from '@gusto/embedded-api/models/components/payrollfixedcompensationtypestype'
import type { PayScheduleShow as PayScheduleObject } from '@gusto/embedded-api/models/components/payschedulelistitem'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import styles from './PayrollEditEmployeePresentation.module.scss'
import { TimeOffField, PayoutTimeOffField } from './TimeOffField'
import {
  Flex,
  Grid,
  TextInputField,
  RadioGroupField,
  DataView,
  useDataView,
  EmptyData,
} from '@/components/Common'
import { useComponentContext } from '@/contexts/ComponentAdapter/useComponentContext'
import { useI18n } from '@/i18n'
import { Form } from '@/components/Common/Form'
import {
  formatNumberAsCurrency,
  firstLastName,
  stripLeadingZeros,
} from '@/helpers/formattedStrings'
import {
  getAdditionalEarningsCompensations,
  calculateGrossPay,
  getEntriesExceedingMaxPayPeriodHours,
  isWorkedHoursCompensationName,
} from '@/components/Payroll/helpers'
import { PayrollCategory, isOffCyclePayroll } from '@/components/Payroll/payrollTypes'
import {
  COMPENSATION_NAME_DOUBLE_OVERTIME,
  COMPENSATION_NAME_OVERTIME,
  COMPENSATION_NAME_REGULAR_HOURS,
  HOURS_COMPENSATION_NAMES,
  EXCLUDED_ADDITIONAL_EARNINGS,
  COMPENSATION_NAME_REIMBURSEMENT,
  COMPENSATION_NAME_BONUS,
  COMPENSATION_NAME_PAYCHECK_TIPS,
  COMPENSATION_NAME_CORRECTION_PAYMENT,
  COMPENSATION_NAME_COMMISSION,
  COMPENSATION_NAME_CASH_TIPS,
} from '@/shared/constants'
import useContainerBreakpoints from '@/hooks/useContainerBreakpoints/useContainerBreakpoints'
import PlusCircleIcon from '@/assets/icons/plus-circle.svg?react'
import TrashCanSvg from '@/assets/icons/trashcan.svg?react'

interface PayrollEditEmployeeProps {
  /** CSS class name applied to the root element. */
  className?: string
  onSave: (updatedCompensation: PayrollEmployeeCompensationsType) => void
  onCancel: () => void
  employee: Employee
  employeeCompensation?: PayrollEmployeeCompensationsType
  isPending?: boolean
  fixedCompensationTypes: PayrollFixedCompensationTypesType[]
  payPeriodStartDate?: string
  /** The pay period's worked-hours cap (see `getMaxPayPeriodHours`); the check is skipped when omitted. */
  maxPayPeriodHours?: number
  paySchedule?: PayScheduleObject
  payrollCategory?: PayrollCategory
  withReimbursements?: boolean
  hasDirectDepositSetup?: boolean
}

const ReimbursementFormSchema = z.object({
  uuid: z.string().nullable().optional(),
  description: z.string(),
  amount: z.string(),
  recurring: z.boolean().optional(),
})

// Mirrors the server's fixed reimbursement cap (payroll_core_data's
// Reimbursements::MAX_AMOUNT) so an over-limit value is caught inline instead
// of round-tripping to a 422.
const MAX_REIMBURSEMENT_AMOUNT = 1_000_000

const DraftReimbursementSchema = z.object({
  description: z.string(),
  amount: z
    .string()
    .refine(
      val => {
        const num = parseFloat(val)
        return !Number.isNaN(num) && num > 0
      },
      { error: 'validations.reimbursementAmount' },
    )
    .refine(val => parseFloat(val) <= MAX_REIMBURSEMENT_AMOUNT, {
      error: 'validations.maxReimbursementAmount',
    }),
})

// A native `min={0}` only constrains the stepper: it does not stop a typed "-50", and the
// SDK's <form> is noValidate so the browser never enforces it either. Negative amounts
// therefore reached the platform and came back only as a submit-time error (SDK-1285).
// Applied via z.record below, this covers every additional earning -- correction payment
// included -- because they all share the fixedCompensations record.
const nonNegativeAmountSchema = z
  .string()
  .optional()
  .refine(val => !val || parseFloat(val) >= 0, { error: 'validations.negativeAmount' })

// Mirrors the server's fixed hours cap (draft_payrolls' MAX_HOURS) so an
// over-limit value is caught inline instead of round-tripping to a 422.
const MAX_HOURS = 99_999

const hoursAmountSchema = z
  .string()
  .optional()
  .refine(val => !val || parseFloat(val) <= MAX_HOURS, { error: 'validations.maxHours' })

const PayrollEditEmployeeFormSchema = z.object({
  hourlyCompensations: z.record(z.string(), z.record(z.string(), hoursAmountSchema)),
  timeOffCompensations: z.record(z.string(), z.string().optional()),
  finalPayoutCompensations: z.record(z.string(), z.string().optional()),
  fixedCompensations: z.record(z.string(), nonNegativeAmountSchema),
  reimbursements: z.array(ReimbursementFormSchema),
  paymentMethod: z.enum(PayrollEmployeeCompensationsTypePaymentMethod).optional(),
})

const createPayrollEditEmployeeFormSchema = (maxPayPeriodHours: number | undefined) =>
  PayrollEditEmployeeFormSchema.superRefine((data, ctx) => {
    if (maxPayPeriodHours === undefined) return
    const workedHours = Object.entries(data.hourlyCompensations).flatMap(
      ([jobUuid, compensations]) =>
        Object.entries(compensations)
          .filter(([name]) => isWorkedHoursCompensationName(name))
          .map(([name, hours]) => ({ path: ['hourlyCompensations', jobUuid, name], hours })),
    )
    for (const { path } of getEntriesExceedingMaxPayPeriodHours(workedHours, maxPayPeriodHours)) {
      ctx.addIssue({ code: 'custom', message: 'validations.maxPayPeriodHours', path })
    }
  })

/** @internal */
export type PayrollEditEmployeeFormValues = z.infer<typeof PayrollEditEmployeeFormSchema>

type NamedPaidTimeOff = PayrollEmployeeCompensationsTypePaidTimeOff & { name: string }

const getNamedPaidTimeOff = (
  employeeCompensation: PayrollEmployeeCompensationsType | undefined,
): NamedPaidTimeOff[] =>
  (employeeCompensation?.paidTimeOff || []).flatMap(entry =>
    entry.name ? [{ ...entry, name: entry.name }] : [],
  )

const buildCompensationFromFormData = (
  formData: PayrollEditEmployeeFormValues,
  employeeCompensation: PayrollEmployeeCompensationsType | undefined,
  timeOff: NamedPaidTimeOff[],
  primaryJobUuid?: string,
  payrollCategory: PayrollCategory = PayrollCategory.Regular,
): PayrollEmployeeCompensationsType => {
  const updatedCompensation = {
    ...employeeCompensation,
    paymentMethod: formData.paymentMethod,
  }

  updatedCompensation.hourlyCompensations = employeeCompensation?.hourlyCompensations?.map(
    compensation => {
      const hours =
        compensation.jobUuid && compensation.name
          ? formData.hourlyCompensations[compensation.jobUuid]?.[compensation.name]
          : undefined
      return hours
        ? {
            ...compensation,
            hours,
          }
        : compensation
    },
  )

  updatedCompensation.paidTimeOff = timeOff.map(timeOffEntry => {
    const isDismissal = payrollCategory === PayrollCategory.Dismissal
    const { finalPayoutUnusedHoursInput: _, ...timeOffWithoutPayout } = timeOffEntry

    if (isDismissal) {
      const finalPayout =
        formData.finalPayoutCompensations[timeOffEntry.name] ??
        timeOffEntry.finalPayoutUnusedHoursInput
      return {
        ...timeOffEntry,
        hours: formData.timeOffCompensations[timeOffEntry.name] || '0',
        ...(finalPayout != null ? { finalPayoutUnusedHoursInput: finalPayout || '0' } : {}),
      }
    }

    return {
      ...timeOffWithoutPayout,
      hours: formData.timeOffCompensations[timeOffEntry.name] || '0',
    }
  })

  // Off-cycle payrolls today use the legacy single Reimbursement field in fixed_compensations
  // because the backend feature flag `emb_off_cycle_disable_named_reimbursements` (default: true,
  // expected removal 2026-09-01) rejects named entries in the itemized `reimbursements[]` array.
  // TODO(post-2026-09-01): once that flag is removed, unify on the itemized path for all categories.
  const usesItemizedReimbursements = !isOffCyclePayroll(payrollCategory)

  const updatedFixedCompensations: FixedCompensations[] = []

  Object.entries(formData.fixedCompensations).forEach(([fixedCompensationName, formAmount]) => {
    const isReimbursementEntry =
      fixedCompensationName.toLowerCase() === COMPENSATION_NAME_REIMBURSEMENT.toLowerCase()

    // Regular payrolls write reimbursements via the itemized array; never let the legacy
    // fixed_compensations entry slip through (the backend rejects it on v2025-11-15+).
    if (isReimbursementEntry && usesItemizedReimbursements) {
      return
    }

    const existingFixedCompensation = employeeCompensation?.fixedCompensations?.find(
      fixedCompensation =>
        fixedCompensation.name?.toLowerCase() === fixedCompensationName.toLowerCase(),
    )

    // Clearing the field means "no additional earning". For an entry that already has a
    // saved amount we have to send an explicit 0: omitting it leaves the previously saved
    // value in place server-side, so the box looked empty while the old amount survived
    // the save (SDK-1284). This makes clearing behave exactly like typing 0. An entry with
    // no saved compensation stays omitted -- there is nothing to zero out.
    const resolvedAmount = formAmount === '' && existingFixedCompensation ? '0' : formAmount

    if (resolvedAmount !== undefined && resolvedAmount !== '') {
      if (existingFixedCompensation) {
        updatedFixedCompensations.push({
          name: existingFixedCompensation.name,
          jobUuid: existingFixedCompensation.jobUuid,
          amount: resolvedAmount,
        })
      } else if (parseFloat(resolvedAmount) !== 0) {
        updatedFixedCompensations.push({
          name: fixedCompensationName,
          jobUuid: primaryJobUuid,
          amount: resolvedAmount,
        })
      }
    }
  })

  updatedCompensation.fixedCompensations = updatedFixedCompensations

  if (usesItemizedReimbursements) {
    updatedCompensation.reimbursements = formData.reimbursements.map(reimbursement => ({
      amount: reimbursement.amount,
      description:
        reimbursement.description.trim() === '' ? null : reimbursement.description.trim(),
      uuid: reimbursement.uuid ?? null,
      recurring: reimbursement.recurring,
    }))
  } else {
    // Off-cycle: ensure no itemized array leaks through. The container also strips this defensively.
    updatedCompensation.reimbursements = []
  }

  return updatedCompensation
}

/** @internal */
export const PayrollEditEmployeePresentation = ({
  className,
  onSave,
  onCancel,
  employee,
  employeeCompensation,
  isPending = false,
  fixedCompensationTypes,
  payPeriodStartDate,
  maxPayPeriodHours,
  paySchedule,
  payrollCategory = PayrollCategory.Regular,
  withReimbursements = true,
  hasDirectDepositSetup = true,
}: PayrollEditEmployeeProps) => {
  const { Button, ButtonIcon, Heading, Text } = useComponentContext()

  const { t } = useTranslation('Payroll.PayrollEditEmployee')
  useI18n('Payroll.PayrollEditEmployee')

  const primaryJob = employee.jobs?.find(job => job.primary)
  const primaryJobHasHourlyCompensations = employeeCompensation?.hourlyCompensations?.some(
    c => c.jobUuid === primaryJob?.uuid,
  )
  const hourlyJobs = primaryJob && primaryJobHasHourlyCompensations ? [primaryJob] : []

  const containerRef = useRef<HTMLDivElement>(null)
  const breakpoints = useContainerBreakpoints({
    ref: containerRef,
  })
  const isSmallOrGreater = breakpoints.includes('sm')

  employeeCompensation?.hourlyCompensations?.forEach(compensation => {
    const job = employee.jobs?.find(job => job.uuid === compensation.jobUuid)
    if (job && !hourlyJobs.find(hourlyJob => hourlyJob.uuid === job.uuid)) {
      hourlyJobs.push(job)
    }
  })

  const timeOff = getNamedPaidTimeOff(employeeCompensation)

  const additionalEarnings = getAdditionalEarningsCompensations({
    flsaStatus: primaryJob?.compensations?.[0]?.flsaStatus,
    existingFixedCompensations: employeeCompensation?.fixedCompensations || [],
    primaryJobUuid: primaryJob?.uuid,
    fixedCompensationTypes,
    excludedTypes: EXCLUDED_ADDITIONAL_EARNINGS,
  })

  // Off-cycle payrolls use the legacy single Reimbursement field in fixed_compensations because
  // the backend `emb_off_cycle_disable_named_reimbursements` flag (default: true, expected
  // removal 2026-09-01) rejects named entries in the itemized `reimbursements[]` array.
  // TODO(post-2026-09-01): unify on the itemized path once that flag is removed.
  const usesItemizedReimbursements = !isOffCyclePayroll(payrollCategory)

  const initialReimbursements: Reimbursement[] = useMemo(
    () =>
      withReimbursements && usesItemizedReimbursements
        ? (employeeCompensation?.reimbursements ?? [])
        : [],
    [withReimbursements, usesItemizedReimbursements, employeeCompensation?.reimbursements],
  )

  const existingReimbursementFixedCompensation = useMemo(
    () =>
      employeeCompensation?.fixedCompensations?.find(
        comp => comp.name?.toLowerCase() === COMPENSATION_NAME_REIMBURSEMENT.toLowerCase(),
      ),
    [employeeCompensation?.fixedCompensations],
  )

  const showLegacyReimbursementField =
    withReimbursements && !usesItemizedReimbursements && Boolean(primaryJob?.uuid)

  const findMatchingCompensation = (jobUuid: string, compensationName: string) => {
    return employeeCompensation?.hourlyCompensations?.find(
      compensation =>
        compensation.jobUuid === jobUuid &&
        compensation.name?.toLowerCase() === compensationName.toLowerCase(),
    )
  }

  const getCompensationLabel = (compensationName?: string) => {
    switch (compensationName) {
      case COMPENSATION_NAME_REGULAR_HOURS:
        return t('compensationNames.regularHours')
      case COMPENSATION_NAME_OVERTIME:
        return t('compensationNames.overtime')
      case COMPENSATION_NAME_DOUBLE_OVERTIME:
        return t('compensationNames.doubleOvertime')
      default:
        return compensationName
    }
  }

  const getFixedCompensationLabel = (compensationName?: string) => {
    switch (compensationName) {
      case COMPENSATION_NAME_BONUS:
        return t('fixedCompensationNames.bonus')
      case COMPENSATION_NAME_PAYCHECK_TIPS:
        return t('fixedCompensationNames.paycheckTips')
      case COMPENSATION_NAME_CORRECTION_PAYMENT:
        return t('fixedCompensationNames.correctionPayment')
      case COMPENSATION_NAME_COMMISSION:
        return t('fixedCompensationNames.commission')
      case COMPENSATION_NAME_CASH_TIPS:
        return t('fixedCompensationNames.cashTips')
      case COMPENSATION_NAME_REIMBURSEMENT:
        return t('fixedCompensationNames.reimbursement')
      default:
        return compensationName
    }
  }

  const resolveDefaultPaymentMethod = () => {
    const preparedPaymentMethod = employeeCompensation?.paymentMethod

    if (!preparedPaymentMethod) {
      return hasDirectDepositSetup
        ? PayrollEmployeeCompensationsTypePaymentMethod.DirectDeposit
        : PayrollEmployeeCompensationsTypePaymentMethod.Check
    }

    if (
      !hasDirectDepositSetup &&
      preparedPaymentMethod === PayrollEmployeeCompensationsTypePaymentMethod.DirectDeposit
    ) {
      return PayrollEmployeeCompensationsTypePaymentMethod.Check
    }

    return preparedPaymentMethod
  }

  const defaultValues = {
    hourlyCompensations: (() => {
      const hourlyCompensations: PayrollEditEmployeeFormValues['hourlyCompensations'] = {}

      hourlyJobs.forEach(hourlyJob => {
        HOURS_COMPENSATION_NAMES.forEach(compensationName => {
          const matchingCompensation = findMatchingCompensation(hourlyJob.uuid, compensationName)
          if (matchingCompensation?.name) {
            const jobCompensations = hourlyCompensations[hourlyJob.uuid] ?? {}
            jobCompensations[matchingCompensation.name] = matchingCompensation.hours
              ? parseFloat(matchingCompensation.hours).toString()
              : ''
            hourlyCompensations[hourlyJob.uuid] = jobCompensations
          }
        })
      })

      return hourlyCompensations
    })(),

    timeOffCompensations: (() => {
      const timeOffCompensations: PayrollEditEmployeeFormValues['timeOffCompensations'] = {}

      timeOff.forEach(timeOffCompensation => {
        timeOffCompensations[timeOffCompensation.name] = timeOffCompensation.hours
          ? parseFloat(timeOffCompensation.hours).toString()
          : ''
      })

      return timeOffCompensations
    })(),

    finalPayoutCompensations: (() => {
      const finalPayoutCompensations: PayrollEditEmployeeFormValues['finalPayoutCompensations'] = {}

      timeOff.forEach(timeOffCompensation => {
        finalPayoutCompensations[timeOffCompensation.name] =
          timeOffCompensation.finalPayoutUnusedHoursInput ?? '0'
      })

      return finalPayoutCompensations
    })(),

    fixedCompensations: (() => {
      const fixedCompensations: PayrollEditEmployeeFormValues['fixedCompensations'] = {}

      additionalEarnings.forEach(fixedComp => {
        if (fixedComp.name) {
          fixedCompensations[fixedComp.name] = fixedComp.amount ?? ''
        }
      })

      if (showLegacyReimbursementField) {
        fixedCompensations[COMPENSATION_NAME_REIMBURSEMENT] =
          existingReimbursementFixedCompensation?.amount ?? '0.00'
      }

      return fixedCompensations
    })(),

    reimbursements: initialReimbursements.map(reimbursement => ({
      uuid: reimbursement.uuid ?? null,
      description: reimbursement.description ?? '',
      amount: reimbursement.amount,
      recurring: reimbursement.recurring ?? false,
    })),

    paymentMethod: resolveDefaultPaymentMethod(),
  }

  const formHandlers = useForm<PayrollEditEmployeeFormValues>({
    resolver: zodResolver(createPayrollEditEmployeeFormSchema(maxPayPeriodHours)),
    defaultValues,
  })

  const getHoursErrorMessage = (jobUuid: string, compensationName: string) =>
    formHandlers.formState.errors.hourlyCompensations?.[jobUuid]?.[compensationName]?.message ===
    'validations.maxPayPeriodHours'
      ? t('validations.maxPayPeriodHours', { maxHours: maxPayPeriodHours })
      : t('validations.maxHours')

  const {
    fields: reimbursementFields,
    append: appendReimbursement,
    remove: removeReimbursement,
    update: updateReimbursement,
  } = useFieldArray({
    control: formHandlers.control,
    name: 'reimbursements',
  })

  const handleRemoveReimbursement = (index: number) => {
    const field = reimbursementFields[index]
    if (!field) return

    if (field.uuid) {
      updateReimbursement(index, { ...field, amount: '0' })
    } else {
      removeReimbursement(index)
    }
  }

  type VisibleReimbursementRow = (typeof reimbursementFields)[number] & {
    originalIndex: number
  }

  const visibleReimbursementRows: VisibleReimbursementRow[] = reimbursementFields
    .map((field, originalIndex) => ({ ...field, originalIndex }))
    .filter(row => parseFloat(row.amount || '0') !== 0)

  const [isAddingReimbursement, setIsAddingReimbursement] = useState(false)

  type DraftReimbursementValues = z.infer<typeof DraftReimbursementSchema>

  const draftForm = useForm<DraftReimbursementValues>({
    resolver: zodResolver(DraftReimbursementSchema),
    defaultValues: { description: '', amount: '' },
  })

  const resetReimbursementDraft = () => {
    setIsAddingReimbursement(false)
    draftForm.reset()
  }

  const onDraftReimbursementValid = (data: DraftReimbursementValues) => {
    const parsedAmount = parseFloat(data.amount)
    appendReimbursement({
      uuid: null,
      description: data.description.trim(),
      amount: parsedAmount.toFixed(2),
      recurring: false,
    })
    resetReimbursementDraft()
  }

  const reimbursementDataViewProps = useDataView<VisibleReimbursementRow>({
    data: visibleReimbursementRows,
    columns: [
      {
        key: 'description',
        title: t('reimbursementDescriptionColumn'),
        render: row => row.description.trim() || t('reimbursementUnnamedFallback'),
      },
      {
        key: 'amount',
        title: t('reimbursementAmountColumn'),
        justify: 'end',
        render: row => formatNumberAsCurrency(parseFloat(row.amount || '0')),
      },
      {
        key: 'recurring',
        title: t('reimbursementTypeColumn'),
        render: row =>
          row.recurring ? t('reimbursementTypeRecurring') : t('reimbursementTypeOneTime'),
      },
    ],
    itemMenu: row => {
      if (row.recurring) return null
      const displayDescription = row.description.trim() || t('reimbursementUnnamedFallback')
      return (
        <ButtonIcon
          variant="tertiary"
          onClick={() => {
            handleRemoveReimbursement(row.originalIndex)
          }}
          aria-label={t('removeReimbursementLabel', { description: displayDescription })}
        >
          <TrashCanSvg aria-hidden />
        </ButtonIcon>
      )
    },
    emptyState: () => (
      <EmptyData title={t('reimbursementEmptyTitle')}>
        <Button
          variant="secondary"
          onClick={() => {
            setIsAddingReimbursement(true)
          }}
          icon={<PlusCircleIcon aria-hidden />}
        >
          {t('addReimbursementCta')}
        </Button>
      </EmptyData>
    ),
  })

  const watchedFormData = useWatch({
    control: formHandlers.control,
  })

  const currentGrossPay = useMemo(() => {
    try {
      const hourlyCompensations: Record<string, Record<string, string | undefined>> = {}
      if (watchedFormData.hourlyCompensations) {
        Object.entries(watchedFormData.hourlyCompensations).forEach(([jobId, compensations]) => {
          if (compensations) {
            hourlyCompensations[jobId] = compensations
          }
        })
      }

      const reimbursementsWithDefaults: PayrollEditEmployeeFormValues['reimbursements'] = (
        watchedFormData.reimbursements ?? []
      ).map(reimbursement => ({
        uuid: reimbursement.uuid ?? null,
        description: reimbursement.description ?? '',
        amount: reimbursement.amount ?? '0',
        recurring: reimbursement.recurring,
      }))

      const formDataWithDefaults: PayrollEditEmployeeFormValues = {
        hourlyCompensations,
        timeOffCompensations: watchedFormData.timeOffCompensations || {},
        finalPayoutCompensations: watchedFormData.finalPayoutCompensations || {},
        fixedCompensations: watchedFormData.fixedCompensations || {},
        reimbursements: reimbursementsWithDefaults,
        paymentMethod: watchedFormData.paymentMethod,
      }

      const updatedCompensation = buildCompensationFromFormData(
        formDataWithDefaults,
        employeeCompensation,
        getNamedPaidTimeOff(employeeCompensation),
        primaryJob?.uuid,
        payrollCategory,
      )

      return calculateGrossPay(
        updatedCompensation,
        employee,
        payPeriodStartDate,
        paySchedule,
        payrollCategory,
      )
    } catch {
      return employeeCompensation
        ? calculateGrossPay(
            employeeCompensation,
            employee,
            payPeriodStartDate,
            paySchedule,
            payrollCategory,
          )
        : 0
    }
  }, [
    watchedFormData,
    employeeCompensation,
    primaryJob?.uuid,
    employee,
    payPeriodStartDate,
    paySchedule,
    payrollCategory,
  ])

  const employeeName = firstLastName({
    first_name: employee.firstName,
    last_name: employee.lastName,
  })

  const onSubmit = (data: PayrollEditEmployeeFormValues) => {
    const updatedCompensation = buildCompensationFromFormData(
      data,
      employeeCompensation,
      timeOff,
      primaryJob?.uuid,
      payrollCategory,
    )
    onSave(updatedCompensation)
  }

  const formattedCurrentGrossPay = formatNumberAsCurrency(currentGrossPay || 0)

  const actions = (
    <Flex
      flexDirection={isSmallOrGreater ? 'row' : 'column'}
      justifyContent={isSmallOrGreater ? 'flex-end' : 'normal'}
      alignItems={isSmallOrGreater ? 'flex-start' : 'stretch'}
      gap={12}
    >
      <Button variant="secondary" onClick={onCancel} title={t('cancelCta')}>
        {t('cancelCta')}
      </Button>
      <Button
        onClick={formHandlers.handleSubmit(onSubmit)}
        title={t('saveCta')}
        isLoading={isPending}
      >
        {t('saveCta')}
      </Button>
    </Flex>
  )

  return (
    <div ref={containerRef} className={classNames(styles.container, className)}>
      <div
        className={`${styles.headerSection} ${!isSmallOrGreater ? styles.headerSectionSticky : ''}`}
      >
        <Flex justifyContent="space-between">
          <Flex flexDirection="column" alignItems="stretch" gap={isSmallOrGreater ? 8 : 2}>
            <Heading as="h1" styledAs={isSmallOrGreater ? 'h2' : 'h4'}>
              {t('pageTitle', { employeeName })}
            </Heading>
            <div role="status">
              {isSmallOrGreater ? (
                <Flex flexDirection="column" gap={6}>
                  <Text as="span" size="lg" weight="semibold">
                    {formattedCurrentGrossPay}
                  </Text>
                  <Text className={styles.grossPayLabel}>{t('grossPayLabel')}</Text>
                </Flex>
              ) : (
                <Heading as="h2" styledAs="h6" className={styles.grossPayLabel}>
                  {t('grossPayLabelMobile', { grossPay: formattedCurrentGrossPay })}
                </Heading>
              )}
            </div>
          </Flex>
          {isSmallOrGreater && actions}
        </Flex>
      </div>
      <FormProvider {...formHandlers}>
        <Form>
          {hourlyJobs.length > 0 && (
            <div className={styles.fieldGroup}>
              <Heading as="h2" styledAs="h3">
                {t('regularHoursTitle')}
              </Heading>
              {hourlyJobs.map(hourlyJob => (
                <Flex key={hourlyJob.uuid} flexDirection="column" gap={8}>
                  {hourlyJobs.length > 1 && (
                    <Heading as="h3" styledAs="h4">
                      {hourlyJob.title}
                    </Heading>
                  )}
                  <Grid
                    gridTemplateColumns={{
                      base: '1fr',
                      sm: [320, 320],
                    }}
                    gap={20}
                  >
                    {HOURS_COMPENSATION_NAMES.map(compensationName => {
                      const employeeHourlyCompensation = findMatchingCompensation(
                        hourlyJob.uuid,
                        compensationName,
                      )
                      if (employeeHourlyCompensation) {
                        return (
                          <TextInputField
                            key={compensationName}
                            type="number"
                            min={0}
                            max={MAX_HOURS}
                            transform={stripLeadingZeros}
                            adornmentEnd={t('hoursUnit')}
                            label={getCompensationLabel(compensationName)}
                            name={`hourlyCompensations.${hourlyJob.uuid}.${employeeHourlyCompensation.name}`}
                            rules={{ deps: ['hourlyCompensations'] }}
                            errorMessage={getHoursErrorMessage(
                              hourlyJob.uuid,
                              employeeHourlyCompensation.name ?? compensationName,
                            )}
                          />
                        )
                      }
                    })}
                  </Grid>
                </Flex>
              ))}
            </div>
          )}
          {timeOff.length > 0 && (
            <div className={styles.fieldGroup}>
              <Heading as="h2" styledAs="h4">
                {payrollCategory === PayrollCategory.Dismissal
                  ? t('timeOffTitleDismissal')
                  : t('timeOffTitle')}
              </Heading>
              <DataView
                label={
                  payrollCategory === PayrollCategory.Dismissal
                    ? t('timeOffTitleDismissal')
                    : t('timeOffTitle')
                }
                data={timeOff}
                columns={[
                  { title: t('timeOffTypeColumn'), render: entry => entry.name },
                  {
                    title: t('preapprovedHoursColumn'),
                    justify: 'end',
                    render: entry =>
                      Number(entry.approvedRequestHours) > 0
                        ? Number(entry.approvedRequestHours)
                        : null,
                  },
                  {
                    title: t('additionalHoursColumn'),
                    justify: 'end',
                    render: entry => (
                      <div className={styles.timeOffInputContainer}>
                        <TimeOffField timeOff={entry} employee={employee} shouldVisuallyHideLabel />
                      </div>
                    ),
                  },
                ]}
              />
            </div>
          )}
          {payrollCategory === PayrollCategory.Dismissal && timeOff.length > 0 && (
            <div className={styles.fieldGroup}>
              <Flex flexDirection="column" gap={4}>
                <Heading as="h2" styledAs="h4">
                  {t('finalPayoutTitle')}
                </Heading>
                <Text variant="supporting">{t('finalPayoutDescription')}</Text>
              </Flex>
              <Grid
                gridTemplateColumns={{
                  base: '1fr',
                  sm: [320, 320],
                }}
                gap={20}
              >
                {timeOff.map(timeOffEntry => (
                  <PayoutTimeOffField
                    key={`payout-${timeOffEntry.name}`}
                    timeOff={timeOffEntry}
                    employee={employee}
                  />
                ))}
              </Grid>
            </div>
          )}
          {additionalEarnings.length > 0 && (
            <div className={styles.fieldGroup}>
              <Heading as="h2" styledAs="h4">
                {t('additionalEarningsTitle')}
              </Heading>
              <Grid
                gridTemplateColumns={{
                  base: '1fr',
                  sm: [320, 320],
                  lg: [320, 320, 320],
                }}
                gap={20}
              >
                {additionalEarnings.map(fixedCompensation => (
                  <TextInputField
                    key={fixedCompensation.name}
                    type="number"
                    min={0}
                    transform={stripLeadingZeros}
                    adornmentStart="$"
                    label={getFixedCompensationLabel(fixedCompensation.name)}
                    name={`fixedCompensations.${fixedCompensation.name}`}
                    // useField only surfaces this once react-hook-form has flagged the
                    // field, and the schema's only rule here is the negative-amount check.
                    errorMessage={t('validations.negativeAmount')}
                  />
                ))}
              </Grid>
            </div>
          )}
          {showLegacyReimbursementField && (
            <div className={styles.fieldGroup}>
              <Heading as="h2" styledAs="h4">
                {t('reimbursementTitle')}
              </Heading>
              <Grid
                gridTemplateColumns={{
                  base: '1fr',
                  sm: [320, 320],
                }}
                gap={20}
              >
                <TextInputField
                  type="number"
                  min={0}
                  transform={stripLeadingZeros}
                  adornmentStart="$"
                  label={getFixedCompensationLabel(COMPENSATION_NAME_REIMBURSEMENT)}
                  name={`fixedCompensations.${COMPENSATION_NAME_REIMBURSEMENT}`}
                  errorMessage={t('validations.negativeAmount')}
                />
              </Grid>
            </div>
          )}
          {withReimbursements && usesItemizedReimbursements && (
            <div className={styles.fieldGroup}>
              <Heading as="h2" styledAs="h4">
                {t('reimbursementTitle')}
              </Heading>
              {!(visibleReimbursementRows.length === 0 && isAddingReimbursement) && (
                <DataView label={t('reimbursementsTableLabel')} {...reimbursementDataViewProps} />
              )}
              {isAddingReimbursement ? (
                <FormProvider {...draftForm}>
                  <Flex flexDirection="column" gap={12}>
                    <Grid
                      gridTemplateColumns={{
                        base: '1fr',
                        sm: [320, 320],
                      }}
                      gap={20}
                    >
                      <TextInputField
                        name="description"
                        label={t('reimbursementDescriptionLabel')}
                        placeholder={t('reimbursementDescriptionPlaceholder')}
                      />
                      <TextInputField
                        name="amount"
                        type="number"
                        min={0}
                        max={MAX_REIMBURSEMENT_AMOUNT}
                        transform={stripLeadingZeros}
                        adornmentStart="$"
                        isRequired
                        label={t('reimbursementAmountLabel')}
                        errorMessage={
                          draftForm.formState.errors.amount?.message ===
                          'validations.maxReimbursementAmount'
                            ? t('validations.maxReimbursementAmount')
                            : t('validations.reimbursementAmount')
                        }
                      />
                    </Grid>
                    <Flex gap={12}>
                      <Button onClick={draftForm.handleSubmit(onDraftReimbursementValid)}>
                        {t('saveReimbursementCta')}
                      </Button>
                      <Button variant="secondary" onClick={resetReimbursementDraft}>
                        {t('cancelReimbursementCta')}
                      </Button>
                    </Flex>
                  </Flex>
                </FormProvider>
              ) : (
                visibleReimbursementRows.length > 0 && (
                  <div>
                    <Button
                      variant="secondary"
                      onClick={() => {
                        setIsAddingReimbursement(true)
                      }}
                      title={t('addReimbursementLink')}
                      icon={<PlusCircleIcon aria-hidden />}
                    >
                      {t('addReimbursementLink')}
                    </Button>
                  </div>
                )
              )}
            </div>
          )}
          {hasDirectDepositSetup && (
            <div className={styles.fieldGroup}>
              <Heading as="h2" styledAs="h4">
                {t('paymentMethodTitle')}
              </Heading>
              <RadioGroupField
                name="paymentMethod"
                isRequired
                label={t('paymentMethodLabel')}
                description={t('paymentMethodDescription')}
                options={[
                  {
                    value: PayrollEmployeeCompensationsTypePaymentMethod.DirectDeposit,
                    label: t('paymentMethodOptions.directDeposit'),
                  },
                  {
                    value: PayrollEmployeeCompensationsTypePaymentMethod.Check,
                    label: t('paymentMethodOptions.check'),
                  },
                ]}
              />
            </div>
          )}
        </Form>
        {!isSmallOrGreater && actions}
      </FormProvider>
    </div>
  )
}
