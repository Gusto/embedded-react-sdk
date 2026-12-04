import { Fragment } from 'react'
import { FormDivider, PlusIcon } from './parts'
import {
  addMinutes,
  placeBreak,
  timeOnShift,
  type BreakDraft,
  type BreakFieldErrors,
} from './breaks'
import { formatTime, minutesBetween, zonedParts, type ApiBreakRule } from './model'
import styles from './TimeTrackingReview.module.scss'
import TrashCanSvg from '@/assets/icons/trashcan.svg?react'
import { Flex, Grid } from '@/components/Common'
import { useComponentContext } from '@/contexts/ComponentAdapter/useComponentContext'

export function BreaksEditor({
  breaks,
  onChange,
  rules,
  shiftStart,
  shiftEnd,
  timeZone,
  errors = {},
}: {
  errors?: Record<string, BreakFieldErrors>
  breaks: BreakDraft[]
  onChange: (next: BreakDraft[]) => void
  rules: ApiBreakRule[]
  shiftStart: string | null
  shiftEnd: string | null
  timeZone: string
}) {
  const Components = useComponentContext()
  const update = (key: string, patch: Partial<BreakDraft>) => {
    onChange(breaks.map(b => (b.key === key ? { ...b, ...patch } : b)))
  }

  const groups = [
    ...rules.map(rule => ({
      key: rule.uuid,
      title: rule.break_type === 'meal' ? 'Meal breaks' : 'Rest breaks',
      detail: `${rule.break_duration_in_minutes} min · ${rule.is_paid ? 'paid' : 'unpaid'} · 1 per ${rule.for_hours_worked_in_minutes / 60} hours worked`,
      rule,
      items: breaks.filter(b => b.rule?.uuid === rule.uuid),
    })),
    {
      key: 'unlinked',
      title: 'Other breaks',
      detail: 'Unpaid · not linked to a break rule',
      rule: undefined,
      items: breaks.filter(b => !b.rule || !rules.some(rule => rule.uuid === b.rule?.uuid)),
    },
  ].filter(group => group.rule || group.items.length > 0)

  const row = (b: BreakDraft) => (
    <Grid
      key={b.key}
      gridTemplateColumns={{ base: '1fr 1fr auto' }}
      gap={12}
      alignItems="start"
      className={styles.breakRow}
    >
      <Components.TextInput
        type="time"
        label="Start"
        isInvalid={Boolean(errors[b.key]?.start)}
        errorMessage={errors[b.key]?.start}
        value={zonedParts(b.start, timeZone).time}
        onChange={value => {
          if (!value || !shiftStart) return
          const start = timeOnShift(value, shiftStart, timeZone)
          const length = b.end ? minutesBetween(b.start, b.end) : null
          update(b.key, {
            start,
            end: length === null ? b.end : addMinutes(start, length),
          })
        }}
      />
      <Components.TextInput
        type="time"
        label="End"
        isInvalid={Boolean(errors[b.key]?.end)}
        errorMessage={errors[b.key]?.end}
        value={b.end ? zonedParts(b.end, timeZone).time : ''}
        onChange={value => {
          if (!value || !shiftStart) return
          update(b.key, { end: timeOnShift(value, shiftStart, timeZone) })
        }}
      />
      <div className={styles.breakRemove}>
        <Components.ButtonIcon
          variant="tertiary"
          aria-label={`Remove ${b.rule ? b.rule.break_type : ''} break starting ${formatTime(b.start, timeZone)}`}
          onClick={() => {
            onChange(breaks.filter(x => x.key !== b.key))
          }}
        >
          <TrashCanSvg aria-hidden />
        </Components.ButtonIcon>
      </div>
    </Grid>
  )

  return (
    <Flex flexDirection="column" gap={16}>
      {groups.length === 0 && (
        <Components.Text size="sm" variant="supporting">
          No breaks.
        </Components.Text>
      )}
      {groups.map((group, index) => (
        <Fragment key={group.key}>
          {index > 0 && <FormDivider />}
          <div className={styles.breakGroup}>
            <div>
              <Components.Heading as="h4" styledAs="h5">
                {group.title}
              </Components.Heading>
              <Components.Text size="sm" variant="supporting">
                {group.detail}
              </Components.Text>
            </div>
            {group.items.length === 0 && (
              <Components.Text size="sm" variant="supporting">
                None added.
              </Components.Text>
            )}
            {group.items.map(row)}
            {group.rule && (
              <div>
                <Components.Button
                  variant="secondary"
                  icon={<PlusIcon />}
                  isDisabled={!shiftStart || !shiftEnd}
                  onClick={() => {
                    if (!shiftStart || !shiftEnd) return
                    onChange([...breaks, placeBreak(breaks, group.rule, shiftStart, shiftEnd)])
                  }}
                >
                  Add {group.rule.break_type} break
                </Components.Button>
              </div>
            )}
          </div>
        </Fragment>
      ))}
      <Components.Text size="sm" variant="supporting">
        Changing a start keeps the break’s length.
      </Components.Text>
    </Flex>
  )
}
