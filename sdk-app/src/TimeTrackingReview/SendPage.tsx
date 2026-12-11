import type { ReactNode } from 'react'
import {
  estimateOvertime,
  formatHours,
  formatPeriod,
  workedHours,
  type ApiPayPeriod,
  type ApiShift,
  type Person,
} from './model'
import { Banner, SendIcon, SubPage, type Crumb } from './parts'
import styles from './TimeTrackingReview.module.scss'
import { DataView, Flex, useDataView } from '@/components/Common'
import { useComponentContext } from '@/contexts/ComponentAdapter/useComponentContext'

export type SendFailure =
  | { kind: 'processed' }
  | { kind: 'error' }
  | { kind: 'partial'; uuids: string[]; names: string[]; shifts: number }

export type SendPhase = 'review' | 'sending' | 'sent' | 'failed'

interface ReceiptRow {
  uuid: string
  name: string
  shifts: number
  regular: number
  overtime: number
  double: number
  total: number
}

function receiptRows(shifts: ApiShift[], people: Person[], workweekStartDay: string | null) {
  return people
    .map(person => {
      const mine = shifts.filter(shift => shift.entity_uuid === person.employee.uuid)
      const total = mine.reduce((sum, shift) => sum + workedHours(shift), 0)
      const estimate = estimateOvertime(mine, person.overtimePolicy, workweekStartDay)
      const overtime = estimate?.overtime ?? 0
      const double = estimate?.double ?? 0
      return {
        uuid: person.employee.uuid,
        name: person.name,
        shifts: mine.length,
        regular: total - overtime - double,
        overtime,
        double,
        total,
      }
    })
    .filter(row => row.shifts > 0)
    .sort((a, b) => a.name.localeCompare(b.name))
}

const sum = (rows: ReceiptRow[], pick: (row: ReceiptRow) => number) =>
  rows.reduce((total, row) => total + pick(row), 0)

/** One page for sending a period's approved hours: a banner for where the send stands and a receipt of what goes. */
export function SendPage({
  trail,
  period,
  payrollName,
  deadlineNote,
  included,
  people,
  workweekStartDay,
  isUpdate,
  phase,
  failure,
  warnings,
  handAdded,
  onSend,
  onBack,
}: {
  trail: Crumb[]
  period: ApiPayPeriod
  payrollName: string
  deadlineNote: string | null
  included: ApiShift[]
  people: Person[]
  workweekStartDay: string | null
  isUpdate: boolean
  phase: SendPhase
  failure: SendFailure | null
  warnings: ReactNode[]
  handAdded: string | null
  onSend: () => void
  onBack: () => void
}) {
  const Components = useComponentContext()
  const rows = receiptRows(included, people, workweekStartDay)
  const failedUuids = new Set(failure?.kind === 'partial' ? failure.uuids : [])
  const showsOutcome = phase === 'sent' || (phase === 'failed' && failure?.kind === 'partial')
  const title = isUpdate ? 'Update payroll' : 'Send to payroll'

  const dataView = useDataView<ReceiptRow>({
    data: rows,
    columns: [
      { key: 'name', title: 'Person' },
      { key: 'shifts', title: 'Shifts', justify: 'end' },
      { key: 'regular', title: 'Regular', justify: 'end', render: row => formatHours(row.regular) },
      {
        key: 'overtime',
        title: 'Overtime (est.)',
        justify: 'end',
        render: row => formatHours(row.overtime),
      },
      {
        key: 'double',
        title: 'Double time (est.)',
        justify: 'end',
        render: row => formatHours(row.double),
      },
      { key: 'total', title: 'Total hours', justify: 'end', render: row => formatHours(row.total) },
      ...(showsOutcome
        ? [
            {
              title: 'Result',
              render: (row: ReceiptRow) =>
                failedUuids.has(row.uuid) ? (
                  <Components.Badge status="error">Not sent</Components.Badge>
                ) : (
                  <Components.Badge status="success">Sent</Components.Badge>
                ),
            },
          ]
        : []),
    ],
    footer: () => ({
      name: 'Total',
      shifts: String(sum(rows, row => row.shifts)),
      regular: formatHours(sum(rows, row => row.regular)),
      overtime: formatHours(sum(rows, row => row.overtime)),
      double: formatHours(sum(rows, row => row.double)),
      total: formatHours(sum(rows, row => row.total)),
    }),
  })

  const banner = (() => {
    if (phase === 'sending')
      return (
        <Banner status="info" label={`Sending hours to the ${payrollName}…`}>
          <Flex alignItems="center" gap={8}>
            <Components.LoadingSpinner size="sm" style="inline" />
            <span>This usually takes a few seconds.</span>
          </Flex>
        </Banner>
      )
    if (phase === 'sent')
      return (
        <Banner status="success" label={`Sent to the ${payrollName}`}>
          {sum(rows, row => row.shifts)} shifts for {rows.length} people.
          {handAdded && ` ${handAdded}`}
        </Banner>
      )
    if (phase === 'failed' && failure)
      return (
        <Banner
          status="error"
          label={
            failure.kind === 'partial'
              ? `${failure.names.join(', ')} wasn’t sent`
              : failure.kind === 'processed'
                ? `The ${payrollName} was already processed`
                : 'The send failed'
          }
        >
          {failure.kind === 'partial' &&
            `${failure.shifts} ${failure.shifts === 1 ? 'shift' : 'shifts'} didn’t reach payroll. Everyone else was sent.`}
          {failure.kind === 'processed' &&
            'There’s no open payroll for these dates, so their hours can’t change.'}
          {failure.kind === 'error' && 'Payroll didn’t accept any hours, so nothing changed.'}
        </Banner>
      )
    if (warnings.length > 0)
      return (
        <Banner status="warning" label="Check before you send">
          <ul className={styles.skipList}>
            {warnings.map((warning, index) => (
              <li key={index}>{warning}</li>
            ))}
          </ul>
        </Banner>
      )
    return (
      <Banner status="info" label={`Ready to send to the ${payrollName}`}>
        {deadlineNote ?? 'Only approved, finished shifts are sent.'}
      </Banner>
    )
  })()

  const canRetry = phase === 'failed' && failure?.kind !== 'processed'
  const footer = (
    <Flex gap={12} justifyContent="flex-end">
      {phase === 'sent' || phase === 'failed' ? (
        <>
          {canRetry && (
            <Components.Button variant="secondary" onClick={onSend}>
              Try again
            </Components.Button>
          )}
          <Components.Button onClick={onBack}>Back to timesheets</Components.Button>
        </>
      ) : (
        <>
          <Components.Button variant="secondary" isDisabled={phase === 'sending'} onClick={onBack}>
            Cancel
          </Components.Button>
          <Components.Button
            icon={<SendIcon />}
            isLoading={phase === 'sending'}
            isDisabled={rows.length === 0}
            onClick={onSend}
          >
            {title}
          </Components.Button>
        </>
      )}
    </Flex>
  )

  return (
    <SubPage
      trail={trail}
      current={title}
      title={title}
      description={`${formatPeriod(period)} · ${payrollName}`}
      footer={footer}
    >
      {banner}
      <DataView label="Hours being sent" {...dataView} />
    </SubPage>
  )
}
