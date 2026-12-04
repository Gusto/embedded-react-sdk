import { useEffect, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { usePaySchedulesCreateMutation } from '@gusto/embedded-api/react-query/paySchedulesCreate'
import { usePaySchedulesUpdateMutation } from '@gusto/embedded-api/react-query/paySchedulesUpdate'
import { usePaySchedulesGet } from '@gusto/embedded-api/react-query/paySchedulesGet'
import { usePaySchedulesGetPreview } from '@gusto/embedded-api/react-query/paySchedulesGetPreview'
import type { PayScheduleFrequency } from '@gusto/embedded-api/models/components/payschedulefrequency'
import type { Frequency as PayScheduleCreateFrequency } from '@gusto/embedded-api/models/components/payschedulecreaterequest'
import { RFCDate } from '@gusto/embedded-api/types/rfcdate'
import type { PaySchedulePreviewPayPeriod } from '@gusto/embedded-api/models/components/payschedulepreviewpayperiod'
import { ActionsLayout, Flex, Grid } from '@/components/Common'
import { useComponentContext } from '@/contexts/ComponentAdapter/useComponentContext'

export interface PayScheduleFormProps {
  companyId: string
  payScheduleId?: string
  onSaved: () => void
  onCancel: () => void
}

const FREQUENCY_VALUES = ['Every week', 'Every other week', 'Twice per month', 'Monthly'] as const
type Frequency = (typeof FREQUENCY_VALUES)[number]

const FREQUENCY_OPTIONS = FREQUENCY_VALUES.map(v => ({ value: v, label: v }))

const TWICE_PER_MONTH_OPTIONS = [
  { value: '1st15th', label: '15th and Last day of the month' },
  { value: 'custom', label: 'Custom' },
]

const schema = z
  .object({
    customName: z.string().min(1, 'Name is required'),
    frequency: z.enum(FREQUENCY_VALUES),
    customTwicePerMonth: z.enum(['1st15th', 'custom']).optional(),
    anchorPayDate: z.date({ error: 'First pay date is required' }),
    anchorEndOfPayPeriod: z.date({ error: 'First pay period end date is required' }),
    firstPayPeriodPayDay: z.number().nullable().optional(),
    secondPayPeriodPayDay: z.number().nullable().optional(),
    firstPayPeriodEndDay: z.number().nullable().optional(),
    secondPayPeriodEndDay: z.number().nullable().optional(),
  })
  .superRefine((data, ctx) => {
    const needsFirstPayPeriodPayDay =
      data.frequency === 'Monthly' ||
      (data.frequency === 'Twice per month' && data.customTwicePerMonth === 'custom')
    const needsSecondPayPeriodPayDay =
      data.frequency === 'Twice per month' && data.customTwicePerMonth === 'custom'

    if (needsFirstPayPeriodPayDay) {
      if (data.firstPayPeriodPayDay == null) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['firstPayPeriodPayDay'],
          message: 'First pay day of the month is required',
        })
      } else if (data.firstPayPeriodPayDay < 1 || data.firstPayPeriodPayDay > 31) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['firstPayPeriodPayDay'],
          message: 'Must be between 1 and 31',
        })
      }
    }
    if (needsSecondPayPeriodPayDay) {
      if (data.secondPayPeriodPayDay == null) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['secondPayPeriodPayDay'],
          message: 'Last pay day of the month is required',
        })
      } else if (data.secondPayPeriodPayDay < 1 || data.secondPayPeriodPayDay > 31) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['secondPayPeriodPayDay'],
          message: 'Must be between 1 and 31',
        })
      }
    }
  })

type FormData = z.infer<typeof schema>

function toRfcDate(input: Date): RFCDate {
  const year = input.getFullYear()
  const month = String(input.getMonth() + 1).padStart(2, '0')
  const day = String(input.getDate()).padStart(2, '0')
  return new RFCDate(`${year}-${month}-${day}`)
}

function fromRfcDate(input: string | undefined): Date | null {
  if (!input) return null
  const [year, month, day] = input.split('-').map(Number)
  if (!year || !month || !day) return null
  return new Date(year, month - 1, day)
}

function toLocalDate(rfc: { toString(): string }): Date {
  const [year, month, day] = rfc.toString().split('-').map(Number)
  return new Date(year!, month! - 1, day!)
}

function deriveCustomTwicePerMonth(
  frequency: string,
  firstPayPeriodPayDay: number | null | undefined,
  secondPayPeriodPayDay: number | null | undefined,
): '1st15th' | 'custom' | undefined {
  if (frequency !== 'Twice per month') return undefined
  if (firstPayPeriodPayDay === 15 && secondPayPeriodPayDay === 31) return '1st15th'
  return 'custom'
}

export function PayScheduleForm({
  companyId,
  payScheduleId,
  onSaved,
  onCancel,
}: PayScheduleFormProps) {
  const Components = useComponentContext()
  const isEdit = Boolean(payScheduleId)

  const existingQuery = usePaySchedulesGet(
    { companyId, payScheduleId: payScheduleId ?? '' },
    { enabled: isEdit },
  )
  const existing = isEdit ? existingQuery.data?.payScheduleShow : undefined

  const {
    control,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { isSubmitting },
  } = useForm<FormData>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(schema) as unknown as any,
    defaultValues: {
      customName: '',
      frequency: 'Every other week',
      customTwicePerMonth: undefined,
      anchorPayDate: undefined as unknown as Date,
      anchorEndOfPayPeriod: undefined as unknown as Date,
      firstPayPeriodPayDay: null,
      secondPayPeriodPayDay: null,
    },
  })

  useEffect(() => {
    if (existing) {
      const existingFirstPayPeriodPayDay = existing.firstPayPeriodPayDay ?? null
      const existingSecondPayPeriodPayDay = existing.secondPayPeriodPayDay ?? null
      reset({
        customName: existing.customName ?? '',
        frequency: (existing.frequency ?? 'Every other week') as Frequency,
        customTwicePerMonth: deriveCustomTwicePerMonth(
          existing.frequency ?? '',
          existingFirstPayPeriodPayDay,
          existingSecondPayPeriodPayDay,
        ),
        anchorPayDate: fromRfcDate(existing.anchorPayDate?.toString()) as unknown as Date,
        anchorEndOfPayPeriod: fromRfcDate(
          existing.anchorEndOfPayPeriod?.toString(),
        ) as unknown as Date,
        firstPayPeriodPayDay: existingFirstPayPeriodPayDay,
        secondPayPeriodPayDay: existingSecondPayPeriodPayDay,
        firstPayPeriodEndDay: existing.firstPayPeriodEndDay,
        secondPayPeriodEndDay: existing.secondPayPeriodEndDay,
      })
    }
  }, [existing, reset])

  const frequency = watch('frequency')
  const customTwicePerMonth = watch('customTwicePerMonth')
  const anchorPayDate = watch('anchorPayDate')
  const anchorEndOfPayPeriod = watch('anchorEndOfPayPeriod')
  const firstPayPeriodPayDay = watch('firstPayPeriodPayDay')
  const secondPayPeriodPayDay = watch('secondPayPeriodPayDay')
  const firstPayPeriodEndDay = watch('firstPayPeriodEndDay')
  const secondPayPeriodEndDay = watch('secondPayPeriodEndDay')

  const showCustomTwicePerMonth = frequency === 'Twice per month'
  const showFirstPayPeriodPayDay =
    frequency === 'Monthly' || (frequency === 'Twice per month' && customTwicePerMonth === 'custom')
  const showSecondPayPeriodPayDay =
    frequency === 'Twice per month' && customTwicePerMonth === 'custom'

  useEffect(() => {
    if (frequency === 'Twice per month' && customTwicePerMonth === '1st15th') {
      setValue('firstPayPeriodPayDay', 15)
      setValue('secondPayPeriodPayDay', 31)
    }
  }, [frequency, customTwicePerMonth, setValue])

  const rfcAnchorPay = anchorPayDate instanceof Date ? toRfcDate(anchorPayDate) : null
  const rfcAnchorEnd = anchorEndOfPayPeriod instanceof Date ? toRfcDate(anchorEndOfPayPeriod) : null
  const previewEnabled = Boolean(
    rfcAnchorPay &&
    rfcAnchorEnd &&
    (!showFirstPayPeriodPayDay || firstPayPeriodPayDay) &&
    (!showSecondPayPeriodPayDay || secondPayPeriodPayDay),
  )

  const previewQuery = usePaySchedulesGetPreview(
    {
      companyId,
      payScheduleUuid: existing?.uuid,
      frequency: frequency as PayScheduleFrequency,
      anchorPayDate: rfcAnchorPay ?? RFCDate.today(),
      anchorEndOfPayPeriod: rfcAnchorEnd ?? RFCDate.today(),
      firstPayPeriodPayDay: firstPayPeriodPayDay ?? undefined,
      secondPayPeriodPayDay: secondPayPeriodPayDay ?? undefined,
      firstPayPeriodEndDay: firstPayPeriodEndDay ?? undefined,
      secondPayPeriodEndDay: secondPayPeriodEndDay ?? undefined,
    },
    { enabled: previewEnabled },
  )

  const payPeriods: PaySchedulePreviewPayPeriod[] | undefined =
    previewQuery.data?.paySchedulePreview?.payPeriods
  const [selectedPeriodIndex, setSelectedPeriodIndex] = useState(0)

  const { mutateAsync: createPaySchedule, isPending: isCreating } = usePaySchedulesCreateMutation()
  const { mutateAsync: updatePaySchedule, isPending: isUpdating } = usePaySchedulesUpdateMutation()
  const isPending = isCreating || isUpdating || isSubmitting

  const onSubmit = handleSubmit(async (data: FormData) => {
    const anchorPayDate = toRfcDate(data.anchorPayDate)
    const anchorEndOfPayPeriod = toRfcDate(data.anchorEndOfPayPeriod)
    const firstPayPeriodPayDay = data.firstPayPeriodPayDay ?? undefined
    const secondPayPeriodPayDay = data.secondPayPeriodPayDay ?? undefined

    if (isEdit && existing) {
      await updatePaySchedule({
        request: {
          companyId,
          payScheduleId: existing.uuid,
          payScheduleUpdateRequest: {
            version: existing.version,
            customName: data.customName,
            frequency: data.frequency,
            anchorPayDate,
            anchorEndOfPayPeriod,
            firstPayPeriodPayDay,
            secondPayPeriodPayDay,
            firstPayPeriodEndDay: data.firstPayPeriodEndDay ?? undefined,
            secondPayPeriodEndDay: data.secondPayPeriodEndDay ?? undefined,
          },
        },
      })
    } else {
      await createPaySchedule({
        request: {
          companyId,
          payScheduleCreateRequest: {
            customName: data.customName,
            frequency: data.frequency as PayScheduleCreateFrequency,
            anchorPayDate,
            anchorEndOfPayPeriod,
            firstPayPeriodPayDay,
            secondPayPeriodPayDay,
            firstPayPeriodEndDay: data.firstPayPeriodEndDay ?? undefined,
            secondPayPeriodEndDay: data.secondPayPeriodEndDay ?? undefined,
          },
        },
      })
    }
    onSaved()
  })

  const selectedPeriod = payPeriods?.[selectedPeriodIndex]

  return (
    <Flex flexDirection="column" gap={24} alignItems="stretch">
      <Components.Heading as="h2">
        {isEdit ? 'Edit pay schedule' : 'Add pay schedule'}
      </Components.Heading>
      <Grid gap={32} gridTemplateColumns={{ base: '1fr', small: '1fr 1fr' }}>
        <Flex flexDirection="column" gap={20} alignItems="stretch">
          <Controller
            control={control}
            name="customName"
            render={({ field, fieldState }) => (
              <Components.TextInput
                label="Name"
                placeholder="Bi-weekly"
                isRequired
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                isInvalid={Boolean(fieldState.error)}
                errorMessage={fieldState.error?.message}
              />
            )}
          />
          <Controller
            control={control}
            name="frequency"
            render={({ field, fieldState }) => (
              <Components.Select
                label="Frequency"
                placeholder="Select frequency"
                isRequired
                options={FREQUENCY_OPTIONS}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                isInvalid={Boolean(fieldState.error)}
                errorMessage={fieldState.error?.message}
              />
            )}
          />
          {showCustomTwicePerMonth && (
            <Controller
              control={control}
              name="customTwicePerMonth"
              render={({ field, fieldState }) => (
                <Components.Select
                  label="Frequency options"
                  description="Select the pay days for the month."
                  placeholder="Select pay days"
                  options={TWICE_PER_MONTH_OPTIONS}
                  value={field.value ?? ''}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  isInvalid={Boolean(fieldState.error)}
                  errorMessage={fieldState.error?.message}
                />
              )}
            />
          )}
          <Controller
            control={control}
            name="anchorPayDate"
            render={({ field, fieldState }) => (
              <Components.DatePicker
                label="First pay date"
                isRequired
                value={field.value instanceof Date ? field.value : null}
                onChange={field.onChange}
                onBlur={field.onBlur}
                isInvalid={Boolean(fieldState.error)}
                errorMessage={fieldState.error?.message}
              />
            )}
          />
          <Controller
            control={control}
            name="anchorEndOfPayPeriod"
            render={({ field, fieldState }) => (
              <Components.DatePicker
                label="First pay period end date"
                description="The last date of the first pay period; can be the same as the first pay date."
                isRequired
                value={field.value instanceof Date ? field.value : null}
                onChange={field.onChange}
                onBlur={field.onBlur}
                isInvalid={Boolean(fieldState.error)}
                errorMessage={fieldState.error?.message}
              />
            )}
          />
          {showFirstPayPeriodPayDay && (
            <Controller
              control={control}
              name="firstPayPeriodPayDay"
              render={({ field, fieldState }) => (
                <Components.NumberInput
                  label="First pay day of the month"
                  isRequired
                  value={field.value ?? undefined}
                  onChange={value => {
                    field.onChange(value)
                  }}
                  onBlur={field.onBlur}
                  min={1}
                  max={31}
                  isInvalid={Boolean(fieldState.error)}
                  errorMessage={fieldState.error?.message}
                />
              )}
            />
          )}
          {showSecondPayPeriodPayDay && (
            <Controller
              control={control}
              name="secondPayPeriodPayDay"
              render={({ field, fieldState }) => (
                <Components.NumberInput
                  label="Last pay day of the month"
                  isRequired
                  value={field.value ?? undefined}
                  onChange={value => {
                    field.onChange(value)
                  }}
                  onBlur={field.onBlur}
                  min={1}
                  max={31}
                  isInvalid={Boolean(fieldState.error)}
                  errorMessage={fieldState.error?.message}
                />
              )}
            />
          )}
        </Flex>
        <Flex flexDirection="column" gap={16} alignItems="center" justifyContent="center">
          {payPeriods && selectedPeriod ? (
            <Flex flexDirection="column" gap={12} alignItems="stretch">
              <Components.Select
                label="Preview"
                placeholder=""
                isRequired
                options={payPeriods.map((period, index) => ({
                  value: String(index),
                  label: `${period.startDate.toString()} — ${period.endDate.toString()}`,
                }))}
                value={String(selectedPeriodIndex)}
                onChange={value => {
                  setSelectedPeriodIndex(Number(value))
                }}
              />
              <Components.CalendarPreview
                key={selectedPeriodIndex}
                dateRange={{
                  start: toLocalDate(selectedPeriod.startDate),
                  end: toLocalDate(selectedPeriod.endDate),
                  label: 'Pay period',
                }}
                highlightDates={[
                  {
                    date: toLocalDate(selectedPeriod.checkDate),
                    highlightColor: 'primary',
                    label: 'Payday',
                  },
                  {
                    date: toLocalDate(selectedPeriod.runPayrollBy),
                    highlightColor: 'secondary',
                    label: 'Run payroll by',
                  },
                ]}
              />
            </Flex>
          ) : (
            <Components.Alert status="info" label="Pay schedule preview">
              <Components.Text>
                Complete all the required fields on the left to see a preview of your pay schedule.
              </Components.Text>
            </Components.Alert>
          )}
        </Flex>
      </Grid>
      <ActionsLayout>
        <Components.Button variant="secondary" onClick={onCancel}>
          Cancel
        </Components.Button>
        <Components.Button
          onClick={() => {
            void onSubmit()
          }}
          isLoading={isPending}
        >
          Save
        </Components.Button>
      </ActionsLayout>
    </Flex>
  )
}
