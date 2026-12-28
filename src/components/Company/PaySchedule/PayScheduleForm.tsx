import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { usePayScheduleForm } from './shared/usePayScheduleForm'
import type {
  UsePayScheduleFormProps,
  PayScheduleFrequency,
  PayScheduleWorkweekStartDay,
} from './shared/usePayScheduleForm'
import style from './PayScheduleForm.module.scss'
import { BaseBoundaries, BaseLayout } from '@/components/Base'
import { SDKFormProvider } from '@/partner-hook-utils/form/SDKFormProvider'
import { Form } from '@/components/Common/Form'
import { Flex, Grid, ActionsLayout } from '@/components/Common'
import { useComponentContext } from '@/contexts/ComponentAdapter/useComponentContext'
import { useDateFormatter } from '@/hooks/useDateFormatter'
import { componentEvents, type EventType } from '@/shared/constants'
import type { OnEventType } from '@/components/Base/useBase'
import { normalizeToDate } from '@/helpers/dateFormatting'
import type { LoaderComponentType } from '@/components/Base'
import { ensureRequired } from '@/helpers/ensureRequired'

interface PayScheduleFormProps extends UsePayScheduleFormProps {
  variant?: 'onboarding' | 'management'
  copy?: {
    anchorPayDateDescription?: string
    anchorEndOfPayPeriodDescription: string
    payrollDeadline: string
  }
  onEvent: OnEventType<EventType, unknown>
  /**
   * Whether to render the Cancel action. Defaults to `true`; turn it off when the form is
   * the first screen of its flow and there is nothing for `CANCEL` to return to.
   */
  showCancel?: boolean
  /** Custom loading indicator rendered while this component's async data is fetching. Overrides the indicator configured on `GustoProvider` for this instance only. */
  LoaderComponent?: LoaderComponentType
}

// Pay period preview dates are RFCDate (`YYYY-MM-DD`) instances; normalizeToDate parses
// them as local midnight instead of new Date's UTC midnight, which CalendarPreview would
// otherwise roll back a day for timezones behind UTC. The format is always valid here.
const toLocalDate = (rfcDate: { toString(): string }): Date =>
  ensureRequired(normalizeToDate(rfcDate.toString()) ?? undefined)

/** @internal */
export function PayScheduleForm({ onEvent, LoaderComponent, ...hookProps }: PayScheduleFormProps) {
  return (
    <BaseBoundaries componentName="Company.PayScheduleForm" LoaderComponent={LoaderComponent}>
      <PayScheduleFormRoot onEvent={onEvent} LoaderComponent={LoaderComponent} {...hookProps} />
    </BaseBoundaries>
  )
}

function PayScheduleFormRoot({
  onEvent,
  LoaderComponent,
  variant = 'onboarding',
  copy,
  showCancel = true,
  ...hookProps
}: PayScheduleFormProps) {
  const { t } = useTranslation('Company.PaySchedule')
  const Components = useComponentContext()
  const dateFormatter = useDateFormatter()
  const paySchedule = usePayScheduleForm(hookProps)
  const [selectedPayPeriodIndex, setSelectedPayPeriodIndex] = useState(0)

  if (paySchedule.isLoading) {
    return (
      <BaseLayout
        isLoading
        error={paySchedule.errorHandling.errors}
        LoaderComponent={LoaderComponent}
      />
    )
  }

  const handleSubmit = async () => {
    const result = await paySchedule.actions.onSubmit()
    if (result) {
      onEvent(
        result.mode === 'create'
          ? componentEvents.PAY_SCHEDULE_CREATED
          : componentEvents.PAY_SCHEDULE_UPDATED,
        { paySchedule: result.data },
      )
    }
  }

  const { Fields } = paySchedule.form
  const { paymentSpeedDays, payPreviewLoading } = paySchedule.data
  const payPeriodPreview = paySchedule.data.payPeriodPreview

  const frequencyLabels: Record<PayScheduleFrequency, string> = {
    'Every week': t('frequencies.everyWeek'),
    'Every other week': t('frequencies.everyOtherWeek'),
    'Twice per month': t('frequencies.twicePerMonth'),
    Monthly: t('frequencies.monthly'),
  }

  const twicePerMonthLabels: Record<string, string> = {
    '1st15th': t('frequencyOptions.15thAndLast'),
    custom: t('frequencyOptions.custom'),
  }

  const workweekStartDayLabels: Record<PayScheduleWorkweekStartDay, string> = {
    Sunday: t('workweekStartDayOptions.sunday'),
    Monday: t('workweekStartDayOptions.monday'),
    Tuesday: t('workweekStartDayOptions.tuesday'),
    Wednesday: t('workweekStartDayOptions.wednesday'),
    Thursday: t('workweekStartDayOptions.thursday'),
    Friday: t('workweekStartDayOptions.friday'),
    Saturday: t('workweekStartDayOptions.saturday'),
  }

  return (
    <BaseLayout error={paySchedule.errorHandling.errors} LoaderComponent={LoaderComponent}>
      <SDKFormProvider formHookResult={paySchedule}>
        <Form onSubmit={() => void handleSubmit()}>
          <Flex flexDirection="column">
            <Flex justifyContent="space-between" flexDirection="column" gap={4}>
              <header>
                <Components.Heading as="h2">
                  {paySchedule.status.mode === 'create'
                    ? t('headings.addPaySchedule')
                    : t('headings.editPaySchedule')}
                </Components.Heading>
              </header>
            </Flex>
            <div className={style.payScheduleContainer}>
              <Grid
                gap={32}
                gridTemplateColumns={{
                  base: '1fr',
                  sm: '1fr 1fr',
                }}
              >
                <div className={style.payScheduleForm}>
                  <Flex flexDirection="column">
                    <Fields.CustomName
                      label={t('labels.name')}
                      validationMessages={{ REQUIRED: t('validations.name') }}
                    />
                    <Fields.Frequency
                      label={t('labels.frequency')}
                      placeholder={t('labels.frequencyPlaceholder')}
                      getOptionLabel={(entry: PayScheduleFrequency) => frequencyLabels[entry]}
                      validationMessages={{ REQUIRED: t('validations.frequency') }}
                    />
                    {Fields.CustomTwicePerMonth && (
                      <Fields.CustomTwicePerMonth
                        label={t('labels.frequencyOptions')}
                        description={t('descriptions.frequencyOptionsDescription')}
                        getOptionLabel={(entry: string) => twicePerMonthLabels[entry] ?? entry}
                        validationMessages={{ REQUIRED: t('validations.frequencyOptions') }}
                      />
                    )}
                    <Fields.AnchorPayDate
                      label={t('labels.firstPayDate')}
                      description={
                        copy
                          ? copy.anchorPayDateDescription
                          : t('descriptions.anchorPayDateDescription', { count: paymentSpeedDays })
                      }
                      validationMessages={{ REQUIRED: t('validations.firstPayDate') }}
                      minDate={new Date()}
                    />
                    <Fields.AnchorEndOfPayPeriod
                      label={t('labels.firstPayPeriodEndDate')}
                      description={
                        copy?.anchorEndOfPayPeriodDescription ??
                        t('descriptions.anchorEndOfPayPeriodDescription')
                      }
                      validationMessages={{ REQUIRED: t('validations.firstPayPeriodEndDate') }}
                    />
                    {Fields.FirstPayPeriodPayDay && (
                      <Fields.FirstPayPeriodPayDay
                        label={t('labels.firstPayDayOfTheMonth')}
                        validationMessages={{
                          REQUIRED: t('validations.firstPayDayOfTheMonth'),
                          DAY_RANGE: t('validations.dayRange'),
                        }}
                      />
                    )}
                    {Fields.SecondPayPeriodPayDay && (
                      <Fields.SecondPayPeriodPayDay
                        label={t('labels.lastPayDayOfTheMonth')}
                        validationMessages={{
                          REQUIRED: t('validations.lastPayDayOfTheMonth'),
                          DAY_RANGE: t('validations.dayRange'),
                        }}
                      />
                    )}
                    {Fields.WorkweekStartDay && (
                      <Fields.WorkweekStartDay
                        label={t('labels.workweekStartDay')}
                        placeholder={t('labels.workweekStartDayPlaceholder')}
                        description={t('descriptions.workweekStartDayDescription')}
                        getOptionLabel={(entry: PayScheduleWorkweekStartDay) =>
                          workweekStartDayLabels[entry]
                        }
                      />
                    )}
                  </Flex>
                </div>
                <Flex flexDirection="column" gap={4} justifyContent="center" alignItems="center">
                  {payPeriodPreview && payPeriodPreview[selectedPayPeriodIndex] ? (
                    <div className={style.calendarContainer} data-variant={variant}>
                      {!payPreviewLoading && (
                        <Components.Select
                          label={t('labels.preview')}
                          placeholder=""
                          isRequired
                          options={payPeriodPreview.map((period, index) => ({
                            value: String(index),
                            label:
                              variant === 'management'
                                ? `${period.startDate.toString()} — ${period.endDate.toString()}`
                                : dateFormatter.formatPayPeriodRange(
                                    period.startDate.toString(),
                                    period.endDate.toString(),
                                  ),
                          }))}
                          value={String(selectedPayPeriodIndex)}
                          onChange={(value: string) => {
                            const numericValue = Number(value)
                            if (!isNaN(numericValue)) {
                              setSelectedPayPeriodIndex(numericValue)
                            }
                          }}
                        />
                      )}
                      <Components.CalendarPreview
                        key={selectedPayPeriodIndex}
                        dateRange={{
                          start: toLocalDate(payPeriodPreview[selectedPayPeriodIndex].startDate),
                          end: toLocalDate(payPeriodPreview[selectedPayPeriodIndex].endDate),
                          label: t('payPreview.payPeriod') || 'Pay Period',
                        }}
                        highlightDates={[
                          {
                            date: toLocalDate(payPeriodPreview[selectedPayPeriodIndex].checkDate),
                            highlightColor: 'primary',
                            label: t('payPreview.payday') || 'Payday',
                          },
                          {
                            date: toLocalDate(
                              payPeriodPreview[selectedPayPeriodIndex].runPayrollBy,
                            ),
                            highlightColor: 'secondary',
                            label: copy?.payrollDeadline ?? t('payPreview.payrollDeadline'),
                          },
                        ]}
                      />
                    </div>
                  ) : (
                    <div className={style.calendarContainer} data-variant={variant}>
                      <Components.Alert
                        status="info"
                        label={t('previewAlert.title', 'Pay Schedule Preview')}
                      >
                        <Components.Text>
                          {t(
                            'previewAlert.description',
                            'Complete all the required fields on the left to see a preview of your pay schedule.',
                          )}
                        </Components.Text>
                      </Components.Alert>
                    </div>
                  )}
                </Flex>
              </Grid>
            </div>
            <ActionsLayout>
              {showCancel && (
                <Components.Button
                  variant="secondary"
                  onClick={() => {
                    onEvent(componentEvents.CANCEL)
                  }}
                >
                  {t('actions.cancel')}
                </Components.Button>
              )}
              <Components.Button type="submit" isLoading={paySchedule.status.isPending}>
                {t('actions.save')}
              </Components.Button>
            </ActionsLayout>
          </Flex>
        </Form>
      </SDKFormProvider>
    </BaseLayout>
  )
}
