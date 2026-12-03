import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useBlocker, useNavigate, useOutletContext, useSearchParams } from 'react-router-dom'
import type { EntityIds } from '../useEntities'
import { useResolvedTheme } from '../useThemeModeContext'
import { darkTheme } from '../darkTheme'
import { getAllPages, getJson, withQuery } from './api'
import {
  addDays,
  crossesMidnight,
  estimateOvertime,
  employeeName,
  flsaStatus,
  formatDateTime,
  formatDay,
  formatHours,
  formatPeriod,
  formatShortDate,
  formatTime,
  localStartDate,
  overlaps,
  periodKey,
  sentSummary,
  type SentSummary,
  primaryJob,
  resolvePaySchedule,
  reviewState,
  type ReviewState,
  isApproved,
  scheduleLabel,
  syncEffect,
  willSync,
  workedHours,
  type ApiAssignments,
  type ApiBreakPolicy,
  type ApiEmployee,
  type ApiOvertimePolicy,
  type ApiPayPeriod,
  type ApiPaySchedule,
  type ApiShift,
  type Person,
  type ShiftStatus,
  breakIssues,
  shiftAlerts,
  personAlerts,
} from './model'
import { PoliciesTab } from './PoliciesTab'
import { ShiftPage, type ShiftPageMode } from './ShiftPage'
import {
  ApprovalActions,
  ApproveIcon,
  Banner,
  CalendarIcon,
  ClockIcon,
  RetryIcon,
  IconSelect,
  PlusIcon,
  RepeatIcon,
  SectionHeader,
  SendIcon,
  Trail,
  UnapproveIcon,
} from './parts'
import { nowIso, type NoticeStatus, type Preview } from './preview'
import type { PolicyData } from './PoliciesTab'
import {
  SCENARIOS,
  applyScenarioToBase,
  applyScenarioToShifts,
  isScenario,
  type Scenario,
} from './scenarios'
import styles from './TimeTrackingReview.module.scss'
import CloseIcon from '@/assets/icons/close.svg?react'
import SearchIcon from '@/assets/icons/search-lg.svg?react'
import EyeSvg from '@/assets/icons/eye.svg?react'
import PencilSvg from '@/assets/icons/pencil.svg?react'
import TrashCanIcon from '@/assets/icons/trashcan.svg?react'
import AlertCircleIcon from '@/assets/icons/alert-circle.svg?react'
import {
  ActionsLayout,
  DataView,
  EmptyData,
  Flex,
  HamburgerMenu,
  Loading,
  useDataView,
} from '@/components/Common'
import { useComponentContext } from '@/contexts/ComponentAdapter/useComponentContext'
import { GustoProvider } from '@/contexts/GustoProvider/GustoProvider'

interface BaseData {
  schedules: ApiPaySchedule[]
  periods: ApiPayPeriod[]
  assignments: ApiAssignments
  employees: ApiEmployee[]
  breakPolicies: ApiBreakPolicy[]
  overtimePolicies: ApiOvertimePolicy[]
  latestShiftAt: string | null
}

type Load<T> = { kind: 'loading' } | { kind: 'error'; message: string } | { kind: 'done'; data: T }

type Tab = 'review' | 'overtime' | 'break' | 'people'

const TABS: Array<{ value: Tab; label: string }> = [
  { value: 'review', label: 'Timesheets' },
  { value: 'overtime', label: 'Overtime policies' },
  { value: 'break', label: 'Break policies' },
  { value: 'people', label: 'People' },
]

const BATCH_LIMIT = 500

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error)
}

function todayIso() {
  return new Date().toISOString().slice(0, 10)
}

export function TimeTrackingReview() {
  const resolvedTheme = useResolvedTheme()
  return (
    <GustoProvider
      config={{ baseUrl: `${window.location.origin}/api/` }}
      theme={resolvedTheme === 'dark' ? darkTheme : undefined}
    >
      <TimeTrackingPrototype />
    </GustoProvider>
  )
}

function TimeTrackingPrototype() {
  const Components = useComponentContext()
  const { entities } = useOutletContext<{ entities: EntityIds }>()
  const companyId = entities.companyId
  const [searchParams, setSearchParams] = useSearchParams()
  const [scenario, setScenario] = useState<Scenario>(() => {
    const param = searchParams.get('scenario')
    return isScenario(param) ? param : 'busy'
  })
  const scenarioRef = useRef(scenario)
  scenarioRef.current = scenario
  const tabParam = searchParams.get('tab') === 'policies' ? 'overtime' : searchParams.get('tab')
  const tab: Tab = TABS.find(t => t.value === tabParam)?.value ?? 'review'
  const setTab = (next: string, peopleFilter?: string) => {
    setSearchParams(prev => {
      const params = new URLSearchParams(prev)
      params.set('scenario', scenarioRef.current)
      params.set('tab', next)
      if (peopleFilter) params.set('peopleFilter', peopleFilter)
      else params.delete('peopleFilter')
      return params
    })
  }

  const [peopleUnsaved, setPeopleUnsaved] = useState(0)
  const [pendingDelete, setPendingDelete] = useState<ApiShift | null>(null)
  const leaveGuard = useBlocker(
    ({ currentLocation, nextLocation }) =>
      peopleUnsaved > 0 &&
      (nextLocation.pathname !== currentLocation.pathname ||
        new URLSearchParams(nextLocation.search).get('tab') !== 'people'),
  )
  const requestTab = (next: string) => {
    setTab(next)
  }
  useEffect(() => {
    if (peopleUnsaved === 0) return
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault()
    }
    window.addEventListener('beforeunload', warn)
    return () => {
      window.removeEventListener('beforeunload', warn)
    }
  }, [peopleUnsaved])

  const [base, setBase] = useState<Load<BaseData>>({ kind: 'loading' })
  const [scheduleUuid, setScheduleUuid] = useState('')
  const [selectedPeriodKey, setSelectedPeriodKey] = useState('')
  const [shifts, setShifts] = useState<Load<ApiShift[]>>({ kind: 'loading' })
  const [reloadToken, setReloadToken] = useState(0)
  useEffect(() => {
    if (searchParams.get('scenario') === scenario) return
    setSearchParams(prev => {
      const params = new URLSearchParams(prev)
      params.set('scenario', scenarioRef.current)
      params.set('scenario', scenario)
      return params
    })
  }, [scenario, searchParams, setSearchParams])
  const rawBase = useRef<BaseData | null>(null)
  const focusPerson = searchParams.get('person')
  const setFocusPerson = (uuid: string | null) => {
    setSearchParams(prev => {
      const params = new URLSearchParams(prev)
      params.set('scenario', scenarioRef.current)
      if (uuid) params.set('person', uuid)
      else params.delete('person')
      return params
    })
  }
  const shiftsHref = (uuid: string) => {
    const params = new URLSearchParams(searchParams)
    params.set('tab', 'review')
    params.set('person', uuid)
    return `?${params.toString()}`
  }
  const loadedPeriodKey = useRef<string | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()

  // The SDK Link only takes an href, and react-aria's RouterProvider can't be used outside the UI
  // folder, so same-page links are routed here instead of reloading the page.
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0) return
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      const anchor = (event.target as Element | null)?.closest('a[href^="?"]')
      if (!anchor || !rootRef.current?.contains(anchor)) return
      event.preventDefault()
      void navigate(anchor.getAttribute('href') ?? '')
    }
    document.addEventListener('click', onClick, true)
    return () => {
      document.removeEventListener('click', onClick, true)
    }
  }, [navigate])
  const [selectedShifts, setSelectedShifts] = useState<Set<string>>(new Set())
  const [selectedPeople, setSelectedPeople] = useState<Set<string>>(new Set())
  const [peopleSearch, setPeopleSearch] = useState('')

  const [sim, setSim] = useState<{ shifts: Record<string, ApiShift | null>; added: ApiShift[] }>({
    shifts: {},
    added: [],
  })
  const [notice, setNotice] = useState<{
    message: string
    preview: Preview
    status: NoticeStatus
    detail?: string
  } | null>(null)
  const [shiftPage, setShiftPage] = useState<ShiftPageMode | null>(null)
  const sendResultParam = searchParams.get('sendResult') ?? ''
  const sendOutcome: SendOutcome = isOutcome(sendResultParam) ? sendResultParam : 'success'
  const [confirmingSend, setConfirmingSend] = useState(false)
  const [sending, setSending] = useState<{ key: string; startedAt: string } | null>(null)
  const [sendFailures, setSendFailures] = useState<Record<string, SendFailure>>({})
  const [dismissedDates, setDismissedDates] = useState<Set<string>>(new Set())
  const [sendSnapshots, setSendSnapshots] = useState<Record<string, SentSummary>>({})
  const sendTimer = useRef<number | null>(null)
  useEffect(
    () => () => {
      if (sendTimer.current) window.clearTimeout(sendTimer.current)
    },
    [],
  )

  useEffect(() => {
    if (!companyId) return
    const controller = new AbortController()
    const { signal } = controller
    const company = `/v1/companies/${companyId}`
    const today = todayIso()
    setBase({ kind: 'loading' })
    void (async () => {
      try {
        const [
          schedules,
          periods,
          assignments,
          employees,
          breakPolicies,
          overtimePolicies,
          latest,
        ] = await Promise.all([
          getJson(`${company}/pay_schedules`, signal),
          getJson(
            withQuery(`${company}/pay_periods`, {
              start_date: addDays(today, -180),
              end_date: addDays(today, 60),
            }),
            signal,
          ),
          getJson(`${company}/pay_schedules/assignments`, signal),
          getAllPages<ApiEmployee>(`${company}/employees`, 100, signal),
          getJson(`${company}/time_tracking/break_policies`, signal),
          getJson(`${company}/time_tracking/overtime_policies`, signal),
          getJson(
            withQuery(`${company}/time_tracking/time_sheets`, {
              entity_type: 'Employee',
              sort_by: 'shift_started_at',
              sort_order: 'desc',
              per: '1',
            }),
            signal,
          ),
        ])
        const loaded: BaseData = {
          schedules: (schedules.body as ApiPaySchedule[]).filter(s => s.active),
          periods: (periods.body as ApiPayPeriod[]).filter(
            p => p.payroll?.payroll_type !== 'transition',
          ),
          assignments: assignments.body as ApiAssignments,
          employees: employees.filter(e => !e.terminated),
          breakPolicies: breakPolicies.body as ApiBreakPolicy[],
          overtimePolicies: overtimePolicies.body as ApiOvertimePolicy[],
          latestShiftAt: (latest.body as ApiShift[])[0]?.shift_started_at ?? null,
        }
        rawBase.current = loaded
        setBase({ kind: 'done', data: applyScenarioToBase(loaded, scenarioRef.current) })
      } catch (error) {
        if (!signal.aborted) setBase({ kind: 'error', message: errorMessage(error) })
      }
    })()
    return () => {
      controller.abort()
    }
  }, [companyId, reloadToken])

  const data = base.kind === 'done' ? base.data : null

  const people = useMemo<Person[]>(() => {
    if (!data) return []
    return data.employees.map(employee => {
      const flsa = flsaStatus(employee)
      return {
        employee,
        name: employeeName(employee),
        title: primaryJob(employee)?.title ?? '',
        flsa,
        effect: syncEffect(flsa),
        scheduleUuid: resolvePaySchedule(employee, data.assignments),
        breakPolicy: data.breakPolicies.find(p =>
          p.assigned_employees.some(a => a.uuid === employee.uuid),
        ),
        overtimePolicy: data.overtimePolicies.find(p =>
          p.assigned_employees.some(a => a.uuid === employee.uuid),
        ),
      }
    })
  }, [data])

  useEffect(() => {
    if (!data || scheduleUuid) return
    const counts = data.schedules
      .map(s => ({ uuid: s.uuid, count: people.filter(p => p.scheduleUuid === s.uuid).length }))
      .sort((a, b) => b.count - a.count)
    if (counts[0]) setScheduleUuid(counts[0].uuid)
  }, [data, people, scheduleUuid])

  const schedulePeriods = useMemo(
    () =>
      (data?.periods ?? [])
        .filter(p => p.pay_schedule_uuid === scheduleUuid)
        .sort((a, b) => a.start_date.localeCompare(b.start_date)),
    [data, scheduleUuid],
  )

  const latestShiftDate = data?.latestShiftAt ? data.latestShiftAt.slice(0, 10) : null

  useEffect(() => {
    if (!schedulePeriods.length) return
    if (schedulePeriods.some(p => periodKey(p) === selectedPeriodKey)) return
    const anchor = latestShiftDate ?? todayIso()
    const fullyCovered = schedulePeriods.filter(p => p.end_date <= anchor)
    const match =
      fullyCovered[fullyCovered.length - 1] ??
      schedulePeriods.find(p => p.start_date <= anchor && anchor <= p.end_date) ??
      schedulePeriods[schedulePeriods.length - 1]!
    setSelectedPeriodKey(periodKey(match))
  }, [schedulePeriods, selectedPeriodKey, latestShiftDate])

  const period = schedulePeriods.find(p => periodKey(p) === selectedPeriodKey) ?? null
  const schedule = data?.schedules.find(s => s.uuid === scheduleUuid) ?? null
  const schedulePeople = useMemo(
    () => people.filter(p => p.scheduleUuid === scheduleUuid),
    [people, scheduleUuid],
  )

  useEffect(() => {
    if (!companyId || !period) return
    if (loadedPeriodKey.current && loadedPeriodKey.current !== periodKey(period)) {
      setSearchParams(prev => {
        const params = new URLSearchParams(prev)
        params.set('scenario', scenarioRef.current)
        params.delete('person')
        return params
      })
    }
    loadedPeriodKey.current = periodKey(period)
    if (!schedulePeople.length) {
      setShifts({ kind: 'done', data: [] })
      return
    }
    const controller = new AbortController()
    setShifts({ kind: 'loading' })
    const path = withQuery(`/v1/companies/${companyId}/time_tracking/time_sheets`, {
      entity_type: 'Employee',
      entity_uuids: schedulePeople.map(p => p.employee.uuid),
      shift_started_after: `${addDays(period.start_date, -1)}T00:00:00Z`,
      shift_started_before: `${addDays(period.end_date, 2)}T00:00:00Z`,
      sort_by: 'shift_started_at',
      sort_order: 'asc',
    })
    void (async () => {
      try {
        const all = await getAllPages<ApiShift>(path, BATCH_LIMIT, controller.signal)
        setShifts({
          kind: 'done',
          data: all.filter(shift => {
            const date = localStartDate(shift)
            return date >= period.start_date && date <= period.end_date
          }),
        })
      } catch (error) {
        if (!controller.signal.aborted) setShifts({ kind: 'error', message: errorMessage(error) })
      }
    })()
    return () => {
      controller.abort()
    }
  }, [companyId, period, schedulePeople, setSearchParams])

  useEffect(() => {
    setSelectedShifts(new Set())
    setPeopleSearch('')
  }, [focusPerson, selectedPeriodKey])

  useEffect(() => {
    setSelectedPeople(new Set())
  }, [selectedPeriodKey, scheduleUuid])

  const periodShifts = useMemo(() => {
    if (shifts.kind !== 'done' || !period) return []
    const onSchedule = new Set(schedulePeople.map(p => p.employee.uuid))
    const breakPolicyOf = (uuid: string) => people.find(p => p.employee.uuid === uuid)?.breakPolicy
    const loaded = applyScenarioToShifts(shifts.data, scenario, breakPolicyOf)
      .map(shift => (shift.uuid in sim.shifts ? sim.shifts[shift.uuid] : shift))
      .filter((shift): shift is ApiShift => shift !== null)
    const added = sim.added.filter(shift => {
      const date = localStartDate(shift)
      return (
        onSchedule.has(shift.entity_uuid) && date >= period.start_date && date <= period.end_date
      )
    })
    return [...loaded, ...added].sort((a, b) =>
      a.shift_started_at.localeCompare(b.shift_started_at),
    )
  }, [shifts, sim, period, schedulePeople, scenario, people])

  const notify = (
    message: string,
    nextPreview: Preview,
    status: NoticeStatus = 'success',
    detail?: string,
  ) => {
    setNotice({ message, preview: nextPreview, status, detail })
  }

  const putShifts = (next: ApiShift[]) => {
    setSim(prev => {
      const added = [...prev.added]
      const replaced = { ...prev.shifts }
      for (const shift of next) {
        const index = added.findIndex(a => a.uuid === shift.uuid)
        if (index >= 0) added[index] = shift
        else replaced[shift.uuid] = shift
      }
      return { shifts: replaced, added }
    })
  }

  const removeShift = (uuid: string) => {
    setSim(prev =>
      prev.added.some(a => a.uuid === uuid)
        ? { ...prev, added: prev.added.filter(a => a.uuid !== uuid) }
        : { ...prev, shifts: { ...prev.shifts, [uuid]: null } },
    )
  }

  const updateData = (update: (current: BaseData) => BaseData) => {
    setBase(prev => (prev.kind === 'done' ? { kind: 'done', data: update(prev.data) } : prev))
  }

  const applyScenario = (next: Scenario) => {
    setScenario(next)
    scenarioRef.current = next
    setSearchParams(prev => {
      const params = new URLSearchParams(prev)
      params.set('scenario', scenarioRef.current)
      params.delete('person')
      return params
    })
    if (rawBase.current) setBase({ kind: 'done', data: applyScenarioToBase(rawBase.current, next) })
    setSim({ shifts: {}, added: [] })
    setSendSnapshots({})
    setSendFailures({})
    setNotice(null)
    setShiftPage(null)
    setConfirmingSend(false)
    setSelectedShifts(new Set())
    setSelectedPeople(new Set())
    setSelectedPeriodKey('')
  }

  const syncedShifts = periodShifts.filter(s => s.synced_to_payroll_at)
  const lastSyncAt = syncedShifts.reduce<string | null>(
    (latest, s) => (!latest || s.synced_to_payroll_at! > latest ? s.synced_to_payroll_at! : latest),
    null,
  )
  const changedCount = periodShifts.filter(s => reviewState(s) === 'changed').length
  const hasSendable = periodShifts.some(willSync)
  const sendKey = period ? `${scheduleUuid}:${periodKey(period)}` : ''
  const sendingHere = sending?.key === sendKey ? sending : null
  const sent =
    sendSnapshots[sendKey] ??
    sentSummary(periodShifts, schedulePeople, schedule?.workweek_start_day ?? null)

  const setSendFailure = (key: string, failure: SendFailure | null) => {
    setSendFailures(prev =>
      failure
        ? { ...prev, [key]: failure }
        : Object.fromEntries(Object.entries(prev).filter(([k]) => k !== key)),
    )
  }

  const startSend = (included: ApiShift[], request: Preview, outcome: SendOutcome) => {
    const key = sendKey
    setConfirmingSend(false)
    if (period?.payroll?.processed) {
      setSendFailure(key, { kind: 'processed' })
      return
    }
    setSendFailure(key, null)
    setSending({ key, startedAt: nowIso() })
    sendTimer.current = window.setTimeout(() => {
      setSending(null)
      if (outcome === 'error') {
        setSendFailure(key, { kind: 'error' })
        return
      }
      const firstPerson = included[0]?.entity_uuid
      const failedShifts =
        outcome === 'partial' ? included.filter(s => s.entity_uuid === firstPerson) : []
      const now = nowIso()
      const sentShifts = included
        .filter(shift => !failedShifts.includes(shift))
        .map(shift => ({ ...shift, synced_to_payroll_at: now }))
      setSendSnapshots(prev => ({
        ...prev,
        [key]: sentSummary(sentShifts, schedulePeople, schedule?.workweek_start_day ?? null),
      }))
      putShifts(sentShifts)
      if (failedShifts.length > 0) {
        const name = people.find(p => p.employee.uuid === firstPerson)?.name ?? 'One person'
        setSendFailure(key, { kind: 'partial', names: [name], shifts: failedShifts.length })
        return
      }
    }, 2500)
  }

  const deadline = deadlineState(period?.payroll?.payroll_deadline)
  const leftOut = LEFT_OUT_REASONS.map(({ state, label }) => {
    const matching = periodShifts.filter(shift => reviewState(shift) === state)
    return {
      state,
      label: label(matching.length),
      count: matching.length,
      names: namesList(
        matching.map(
          shift =>
            people.find(p => p.employee.uuid === shift.entity_uuid)?.name ?? shift.entity_uuid,
        ),
      ),
    }
  }).filter(group => group.count > 0)
  const leftOutCount = leftOut.reduce((sum, group) => sum + group.count, 0)

  const sendNow = () => {
    if (!period || !schedule) return
    startSend(
      periodShifts.filter(willSync),
      {
        title: lastSyncAt ? 'Update payroll' : 'Send to payroll',
        requests: [
          {
            method: 'POST',
            path: `/v1/companies/${companyId}/time_tracking/payroll_syncs`,
            body: {
              pay_schedule_uuid: schedule.uuid,
              start_date: period.start_date,
              end_date: period.end_date,
            },
            caption: 'Then poll the sync by its UUID until it finishes. The path is a best guess.',
          },
        ],
      },
      sendOutcome,
    )
  }

  const requestSend = () => {
    setSendFailure(sendKey, null)
    if (leftOutCount > 0) setConfirmingSend(true)
    else sendNow()
  }

  const confirmDelete = (deleted: ApiShift) => {
    setPendingDelete(null)
    setShiftPage(null)
    removeShift(deleted.uuid)
    notify(
      deleted.synced_to_payroll_at
        ? 'Shift deleted. Its hours stay on payroll until you update this period.'
        : 'Shift deleted.',
      {
        title: 'Delete shift',
        requests: [
          {
            method: 'DELETE',
            path: `/v1/time_tracking/time_sheets/${deleted.uuid}?version=${deleted.version}`,
          },
        ],
      },
    )
  }

  const overlappingProcessed = period
    ? (data?.periods ?? []).filter(
        p => p.pay_schedule_uuid !== scheduleUuid && p.payroll?.processed && overlaps(p, period),
      )
    : []

  const latestShiftPeriod =
    latestShiftDate &&
    schedulePeriods.find(p => p.start_date <= latestShiftDate && latestShiftDate <= p.end_date)

  const statusRequest = (targets: ApiShift[], status: ShiftStatus, title: string): Preview => {
    if (targets.length === 1) {
      const shift = targets[0]!
      return {
        title,
        requests: [
          {
            method: 'PATCH',
            path: `/v1/time_tracking/time_sheets/${shift.uuid}`,
            body: { version: shift.version, status },
          },
        ],
      }
    }
    const chunks = Math.ceil(targets.length / BATCH_LIMIT)
    const firstChunk = targets.slice(0, BATCH_LIMIT)
    const shown = firstChunk.slice(0, 3).map(shift => ({
      external_id: shift.uuid,
      uuid: shift.uuid,
      version: shift.version,
      status,
    }))
    return {
      title,
      requests: [
        {
          method: 'POST',
          path: `/v1/companies/${companyId}/time_tracking/time_sheets_batches`,
          body: {
            idempotency_key: '<new uuid per attempt>',
            batch_action: 'update',
            time_sheets:
              firstChunk.length > 3 ? [...shown, `… ${firstChunk.length - 3} more`] : shown,
          },
          caption: `${targets.length} shifts in ${chunks} batch${chunks === 1 ? '' : 'es'}. Then poll the batch and reconcile each item's errors.`,
        },
      ],
    }
  }

  const changeStatus = (targets: ApiShift[], status: ShiftStatus, title: string) => {
    if (!targets.length) return
    const request = statusRequest(targets, status, title)
    if (period?.payroll?.processed) {
      notify('Couldn’t change status: this period’s payroll is processed.', request, 'error')
      return
    }
    const now = nowIso()
    putShifts(targets.map(shift => ({ ...shift, status, updated_at: now })))
    setNotice(null)
  }

  const byPerson = useMemo(() => {
    const map = new Map<string, ApiShift[]>()
    for (const shift of periodShifts) {
      const list = map.get(shift.entity_uuid) ?? []
      list.push(shift)
      map.set(shift.entity_uuid, list)
    }
    return map
  }, [periodShifts])

  const personRows = schedulePeople
    .filter(person => byPerson.has(person.employee.uuid))
    .map(person => ({ person, shifts: byPerson.get(person.employee.uuid)! }))
    .sort((a, b) => a.person.name.localeCompare(b.person.name))

  const failure = sendFailures[sendKey] ?? null
  const payrollName = period?.payroll
    ? `${formatShortDate(period.payroll.check_date)} payroll`
    : 'payroll'
  const focused = focusPerson ? personRows.find(r => r.person.employee.uuid === focusPerson) : null

  const otherPayrolls = simulatedOtherPayrolls(scenario, personRows).map(({ row, kind }) => {
    const worked = row.shifts.reduce((sum, shift) => sum + workedHours(shift), 0)
    const estimate = estimateOvertime(
      row.shifts,
      row.person.overtimePolicy,
      schedule?.workweek_start_day ?? null,
    )
    const overtime = estimate?.overtime ?? 0
    const double = estimate?.double ?? 0
    return {
      uuid: row.person.employee.uuid,
      name: row.person.name,
      kind,
      regular: worked - overtime - double,
      overtime,
      double,
    }
  })
  const otherPayrollBadges = new Map(
    otherPayrolls.map(entry => [
      entry.uuid,
      entry.kind === 'termination' ? 'Termination payroll' : 'Transition payroll',
    ]),
  )

  const alertCount = (list: ApiShift[]) =>
    list.reduce(
      (sum, shift) =>
        sum +
        shiftAlerts(shift, people.find(p => p.employee.uuid === shift.entity_uuid)?.breakPolicy)
          .length,
      0,
    )
  const focusedBreakIssues = focused
    ? focused.shifts.filter(shift => breakIssues(shift, focused.person.breakPolicy).length > 0)
        .length
    : 0
  const noticeBanner = notice && (
    <Banner
      status={notice.status}
      label={notice.message}
      onDismiss={() => {
        setNotice(null)
      }}
    >
      {notice.detail}
    </Banner>
  )

  const hasPolicies = Boolean(data?.overtimePolicies.length || data?.breakPolicies.length)
  const emptyTimesheets = (
    <EmptyData
      title="No shifts in this period"
      description={
        !hasPolicies
          ? 'Set up overtime and break policies first, then add shifts or have people clock in.'
          : data?.latestShiftAt
            ? `The latest shift starts ${formatDateTime(data.latestShiftAt)}.`
            : 'Shifts appear here once people clock in, or when you add one.'
      }
    >
      <ActionsLayout justifyContent="center">
        {!hasPolicies && (
          <Components.Button
            variant="secondary"
            onClick={() => {
              requestTab('overtime')
            }}
          >
            Set up policies
          </Components.Button>
        )}
        {hasPolicies && latestShiftPeriod && periodKey(latestShiftPeriod) !== selectedPeriodKey && (
          <Components.Button
            variant="secondary"
            onClick={() => {
              setSelectedPeriodKey(periodKey(latestShiftPeriod))
            }}
          >
            Go to {formatPeriod(latestShiftPeriod)}
          </Components.Button>
        )}
        <Components.Button
          variant="secondary"
          icon={<PlusIcon />}
          isDisabled={!period}
          onClick={() => {
            setShiftPage({ kind: 'add', personUuid: null })
          }}
        >
          Add shift
        </Components.Button>
      </ActionsLayout>
    </EmptyData>
  )
  const searchedPersonRows = personRows.filter(row =>
    row.person.name.toLowerCase().includes(peopleSearch.trim().toLowerCase()),
  )
  const noSearchMatches = (
    <EmptyData
      title="No people match your search"
      description={`No one in this period matches “${peopleSearch.trim()}”.`}
    >
      <ActionsLayout justifyContent="center">
        <Components.Button
          variant="secondary"
          onClick={() => {
            setPeopleSearch('')
          }}
        >
          Clear search
        </Components.Button>
      </ActionsLayout>
    </EmptyData>
  )

  const filterControls = (
    <div className={styles.toolbarFilters}>
      {!focusPerson && (
        <div className={styles.toolbarSearch}>
          <Components.TextInput
            name="timesheets-people-search"
            type="search"
            label="Search people"
            shouldVisuallyHideLabel
            placeholder="Search people"
            value={peopleSearch}
            onChange={value => {
              setPeopleSearch(value)
              setSelectedPeople(new Set())
            }}
            adornmentStart={<SearchIcon aria-hidden />}
          />
        </div>
      )}
      <div className={styles.toolbarSchedule}>
        <IconSelect icon={<RepeatIcon />}>
          <Components.Select
            label="Pay schedule"
            shouldVisuallyHideLabel
            placeholder="Choose a pay schedule"
            value={scheduleUuid}
            options={(data?.schedules ?? []).map(s => ({ value: s.uuid, label: scheduleLabel(s) }))}
            onChange={value => {
              setScheduleUuid(value)
              setSelectedPeriodKey('')
            }}
          />
        </IconSelect>
      </div>
      <div className={styles.toolbarPeriod}>
        <IconSelect icon={<CalendarIcon />}>
          <Components.Select
            label="Pay period"
            shouldVisuallyHideLabel
            placeholder="Choose a pay period"
            value={selectedPeriodKey}
            options={schedulePeriods.map(p => ({
              value: periodKey(p),
              label: `${formatPeriod(p)}${p.payroll?.processed ? ' · processed' : ''}`,
            }))}
            onChange={setSelectedPeriodKey}
          />
        </IconSelect>
      </div>
    </div>
  )
  const pageActions = (
    <>
      <Components.Button
        variant="secondary"
        icon={<PlusIcon />}
        isDisabled={!period}
        onClick={() => {
          setShiftPage({ kind: 'add', personUuid: focusPerson })
        }}
      >
        Add shift
      </Components.Button>
      {!focused && (
        <Components.Button
          isDisabled={
            !period ||
            shifts.kind !== 'done' ||
            Boolean(sendingHere) ||
            confirmingSend ||
            Boolean(period.payroll?.processed) ||
            !hasSendable
          }
          icon={<SendIcon />}
          onClick={requestSend}
        >
          {lastSyncAt ? 'Update payroll' : 'Send to payroll'}
        </Components.Button>
      )}
    </>
  )

  const review = data && (
    <Flex flexDirection="column" gap={16}>
      {focused && (
        <Trail
          trail={[
            {
              label: 'Timesheets',
              onClick: () => {
                setFocusPerson(null)
              },
            },
          ]}
          current={focused.person.name}
        />
      )}
      <SectionHeader title={focused ? focused.person.name : 'Timesheets'} />
      {shifts.kind === 'done' && (
        <Components.DescriptionList
          className={styles.statLine}
          showSeparators={false}
          items={
            focused
              ? [
                  { term: 'Shifts', description: String(focused.shifts.length) },
                  {
                    term: 'Hours worked',
                    description: formatHours(
                      focused.shifts.reduce((sum, shift) => sum + workedHours(shift), 0),
                    ),
                  },
                  { term: 'Alerts', description: String(alertCount(focused.shifts)) },
                ]
              : [
                  { term: 'People', description: String(personRows.length) },
                  { term: 'Shifts', description: String(periodShifts.length) },
                  { term: 'Alerts', description: String(alertCount(periodShifts)) },
                ]
          }
        />
      )}
      {noticeBanner}
      {confirmingSend && (
        <Components.Alert
          disableScrollIntoView
          className={styles.banner}
          status="warning"
          label={`${leftOutCount} ${leftOutCount === 1 ? 'shift won’t' : 'shifts won’t'} be sent`}
          onDismiss={() => {
            setConfirmingSend(false)
          }}
        >
          <ul className={styles.skipList}>
            {leftOut.map(group => (
              <li key={group.state}>
                <strong>{group.label}:</strong> {group.names}
              </li>
            ))}
          </ul>
          Only approved, finished shifts are sent. Hours left out aren’t paid on this payroll unless
          you approve them and send again.
          <div className={styles.alertActions}>
            <Components.Button
              variant="secondary"
              onClick={() => {
                setConfirmingSend(false)
              }}
            >
              Cancel
            </Components.Button>
            <Components.Button onClick={sendNow}>Send anyway</Components.Button>
          </div>
        </Components.Alert>
      )}
      {period?.payroll && !period.payroll.processed && !dismissedDates.has(sendKey) && (
        <Banner
          status={deadline === 'upcoming' ? 'info' : 'warning'}
          label={
            deadline === 'passed'
              ? `The send deadline passed ${formatDateTime(period.payroll.payroll_deadline)}`
              : deadline === 'soon'
                ? `Send by ${formatDateTime(period.payroll.payroll_deadline)}: less than a day left`
                : `Hours for this period are paid ${formatShortDate(period.payroll.check_date)}`
          }
          onDismiss={() => {
            setDismissedDates(prev => new Set(prev).add(sendKey))
          }}
        >
          {deadline === 'passed'
            ? `Hours sent now may miss the ${formatShortDate(period.payroll.check_date)} payroll. Check with your payroll admin before sending.`
            : deadline === 'soon'
              ? `Hours sent by then are paid ${formatShortDate(period.payroll.check_date)}.`
              : `Send them by ${formatDateTime(period.payroll.payroll_deadline)}.`}
          {!lastSyncAt && !sendingHere && ' Nothing has been sent yet.'}
        </Banner>
      )}
      {sendingHere && (
        <Banner status="info" label="Sending hours to payroll…">
          <Flex alignItems="center" gap={8}>
            <Components.LoadingSpinner size="sm" style="inline" />
            <span>
              Started {formatDateTime(sendingHere.startedAt)}. You can keep working; the Payroll
              column updates when it’s done.
            </span>
          </Flex>
        </Banner>
      )}
      {!sendingHere && failure && (
        <Banner
          status="error"
          label={
            failure.kind === 'partial'
              ? `${failure.names.join(', ')} wasn’t sent`
              : failure.kind === 'processed'
                ? `The ${payrollName} was already processed`
                : 'The send failed'
          }
          action={
            failure.kind === 'processed' ? undefined : (
              <Components.Button variant="secondary" onClick={requestSend}>
                Try again
              </Components.Button>
            )
          }
        >
          {failure.kind === 'partial' &&
            `${failure.shifts} ${failure.shifts === 1 ? 'shift' : 'shifts'} didn’t reach payroll; everyone else was sent. `}
          {failure.kind === 'processed' &&
            'There’s no open payroll for these dates, so their hours can’t change. '}
          {failure.kind === 'error' && 'Payroll didn’t accept any hours, so nothing changed.'}
        </Banner>
      )}
      {!sendingHere && !failure && lastSyncAt && (
        <Banner status="success" label={`Sent to the ${payrollName} ${formatDateTime(lastSyncAt)}`}>
          {sent.sent.length} shifts · {sent.rows.length} people · {formatHours(sent.hours)} hours.
          {!focused &&
            otherPayrolls.length > 0 &&
            ` Check that ${namesList(otherPayrolls.map(entry => entry.name))} got paid on their own payroll.`}
        </Banner>
      )}
      {!focused && otherPayrolls.length > 0 && (
        <Banner
          status="warning"
          label={`${otherPayrolls.length} ${otherPayrolls.length === 1 ? 'person needs' : 'people need'} hours added by hand`}
        >
          <ul className={styles.skipList}>
            {otherPayrolls.map(entry => (
              <li key={entry.uuid}>
                <strong>{entry.name}</strong>{' '}
                {entry.kind === 'termination'
                  ? 'is being offboarded and has a termination payroll in this period.'
                  : 'is changing pay schedules and has a transition payroll in this period.'}{' '}
                Add {formatHours(entry.regular)} regular, {formatHours(entry.overtime)} overtime and{' '}
                {formatHours(entry.double)} double time hours to that payroll.
              </li>
            ))}
          </ul>
          Sending only reaches the regular payroll, so these hours have to be added there yourself.
        </Banner>
      )}
      {!sendingHere && changedCount > 0 && (
        <Banner
          status="warning"
          label={`${changedCount} sent ${changedCount === 1 ? 'shift has' : 'shifts have'} changed since`}
          action={
            <Components.Button variant="secondary" onClick={requestSend}>
              Update payroll
            </Components.Button>
          }
        >
          Payroll keeps the old hours until you update it.
        </Banner>
      )}

      {period?.payroll?.processed && (
        <Banner status="warning" label="This period’s payroll is processed">
          Sending again won’t change it, and status changes are blocked.
        </Banner>
      )}
      {overlappingProcessed.length > 0 && (
        <Banner status="warning" label="An overlapping payroll is processed">
          {overlappingProcessed.map(formatPeriod).join(', ')} on another schedule is processed, so
          approval changes for these dates may be blocked.
        </Banner>
      )}

      {shifts.kind === 'error' && (
        <Banner status="error" label="Couldn’t load shifts">
          {shifts.message}
        </Banner>
      )}

      {focused && focusedBreakIssues > 0 && focused.person.breakPolicy && (
        <Banner
          status="warning"
          label={`${focusedBreakIssues} of these shifts have a missed, delayed or short break`}
        >
          {focused.person.breakPolicy.pay_premium
            ? `${focused.person.breakPolicy.name} pays a premium for each missed, delayed or short break, so these shifts earn extra pay. Fix the breaks if they were actually taken.`
            : `${focused.person.breakPolicy.name} doesn’t pay a premium, so this doesn’t change pay. Fix the breaks if they were actually taken.`}
        </Banner>
      )}
      {shifts.kind !== 'done' && (
        <ControlBar
          selectedLabel={null}
          onClear={() => {}}
          actions={pageActions}
          filters={filterControls}
          bulkActions={null}
        />
      )}
      {shifts.kind === 'loading' && <Loading />}
      {shifts.kind === 'done' && !focused && (
        <PeopleTable
          emptyState={
            personRows.length > 0 && peopleSearch.trim() ? noSearchMatches : emptyTimesheets
          }
          actions={pageActions}
          filters={filterControls}
          rows={searchedPersonRows}
          loadKey={`${scenario}:${selectedPeriodKey}`}
          payrollBadges={otherPayrollBadges}
          overtimeFails={scenario === 'busy' || searchParams.get('overtimeResult') === 'error'}
          workweekStartDay={schedule?.workweek_start_day ?? null}
          shiftsHref={shiftsHref}
          selected={selectedPeople}
          onSelectedChange={setSelectedPeople}
          onBulk={changeStatus}
          onAddShift={uuid => {
            setShiftPage({ kind: 'add', personUuid: uuid })
          }}
        />
      )}

      {focused && (
        <ShiftsTable
          actions={pageActions}
          filters={filterControls}
          person={focused.person}
          shifts={focused.shifts}
          selected={selectedShifts}
          onSelectedChange={setSelectedShifts}
          onStatus={changeStatus}
          onEdit={shift => {
            setShiftPage({ kind: 'edit', shift, clockOut: false })
          }}
          onDelete={setPendingDelete}
          onClockOut={shift => {
            setShiftPage({ kind: 'edit', shift, clockOut: true })
          }}
        />
      )}
    </Flex>
  )

  return (
    <div ref={rootRef} className={styles.root}>
      <div className={styles.demoSwitcher} role="group" aria-label="Demo data">
        <span className={styles.demoLabel}>Demo data</span>
        {SCENARIOS.map(option => (
          <button
            key={option.value}
            type="button"
            title={option.description}
            aria-pressed={scenario === option.value}
            className={scenario === option.value ? styles.demoActive : undefined}
            onClick={() => {
              applyScenario(option.value)
            }}
          >
            {option.label}
          </button>
        ))}
        <button
          type="button"
          className={styles.demoReset}
          title="Undo every change made in this scenario"
          onClick={() => {
            applyScenario(scenario)
          }}
        >
          Reset
        </button>
      </div>
      <div className={styles.main}>
        <Flex justifyContent="space-between" alignItems="flex-start" gap={16} flexWrap="wrap">
          <Flex flexDirection="column" gap={4}>
            <Components.Heading as="h1">Time tracking</Components.Heading>
          </Flex>
        </Flex>

        {base.kind === 'loading' && <Loading />}
        {base.kind === 'error' && (
          <Banner
            status="error"
            label="Couldn’t load the company"
            action={
              <Components.Button
                variant="secondary"
                onClick={() => {
                  setReloadToken(t => t + 1)
                }}
              >
                Try again
              </Components.Button>
            }
          >
            {base.message}
          </Banner>
        )}

        <Components.Dialog
          isOpen={pendingDelete !== null}
          isDestructive
          title="Delete this shift?"
          primaryActionLabel="Delete shift"
          closeActionLabel="Keep shift"
          onClose={() => {
            setPendingDelete(null)
          }}
          onPrimaryActionClick={() => {
            if (pendingDelete) confirmDelete(pendingDelete)
          }}
        >
          {pendingDelete &&
            `${people.find(p => p.employee.uuid === pendingDelete.entity_uuid)?.name ?? 'This person'} · ${formatDay(localStartDate(pendingDelete))}, ${formatTime(pendingDelete.shift_started_at, pendingDelete.time_zone)} – ${pendingDelete.shift_ended_at ? formatTime(pendingDelete.shift_ended_at, pendingDelete.time_zone) : 'now'}. `}
          {pendingDelete?.synced_to_payroll_at
            ? 'It was already sent; its hours stay on payroll until you update this period.'
            : 'It won’t be sent to payroll.'}
        </Components.Dialog>
        <Components.Dialog
          isOpen={leaveGuard.state === 'blocked'}
          isDestructive
          title="Leave without saving?"
          primaryActionLabel="Discard changes"
          closeActionLabel="Keep editing"
          onClose={() => {
            leaveGuard.reset?.()
          }}
          onPrimaryActionClick={() => {
            leaveGuard.proceed?.()
          }}
        >
          Policy changes for {peopleUnsaved}{' '}
          {peopleUnsaved === 1 ? 'person aren’t' : 'people aren’t'} saved yet.
        </Components.Dialog>
        {data && (
          <div className={styles.pageTabs}>
            <Components.Tabs
              aria-label="Time tracking"
              selectedId={tab}
              onSelectionChange={requestTab}
              tabs={[
                {
                  id: 'review',
                  label: 'Timesheets',
                  content:
                    shiftPage && period ? (
                      <TabContent notice={noticeBanner}>
                        <ShiftPage
                          key={shiftPage.kind === 'edit' ? shiftPage.shift.uuid : 'new'}
                          mode={shiftPage}
                          companyId={companyId}
                          people={schedulePeople}
                          period={period}
                          shifts={periodShifts}
                          trail={[
                            {
                              label: 'Timesheets',
                              onClick: () => {
                                setShiftPage(null)
                                setFocusPerson(null)
                              },
                            },
                            ...(focused
                              ? [
                                  {
                                    label: focused.person.name,
                                    onClick: () => {
                                      setShiftPage(null)
                                    },
                                  },
                                ]
                              : []),
                          ]}
                          onBack={() => {
                            setShiftPage(null)
                          }}
                          onSave={(saved, request) => {
                            setShiftPage(null)
                            if (shiftPage.kind === 'add') {
                              setSim(prev => ({ ...prev, added: [...prev.added, saved] }))
                              notify(
                                saved.status === 'approved'
                                  ? 'Shift added as approved. It goes to payroll the next time you send this period.'
                                  : 'Shift added, not approved yet.',
                                request,
                              )
                              return
                            }
                            putShifts([saved])
                            notify(
                              saved.synced_to_payroll_at
                                ? 'Saved. Still approved, but not on payroll until you update this period.'
                                : 'Shift saved.',
                              request,
                            )
                          }}
                          onRequestDelete={setPendingDelete}
                        />
                      </TabContent>
                    ) : (
                      review
                    ),
                },
                {
                  id: 'overtime',
                  label: 'Overtime policies',
                  content: (
                    <PoliciesTab
                      notice={noticeBanner}
                      view="overtime"
                      onOpenPeople={filter => {
                        setTab('people', filter)
                      }}
                      companyId={companyId}
                      people={people}
                      schedules={data.schedules}
                      overtimePolicies={data.overtimePolicies}
                      breakPolicies={data.breakPolicies}
                      onPoliciesChange={(next: PolicyData) => {
                        updateData(current => ({ ...current, ...next }))
                      }}
                      onNotify={notify}
                    />
                  ),
                },
                {
                  id: 'break',
                  label: 'Break policies',
                  content: (
                    <PoliciesTab
                      notice={noticeBanner}
                      view="break"
                      onOpenPeople={filter => {
                        setTab('people', filter)
                      }}
                      companyId={companyId}
                      people={people}
                      schedules={data.schedules}
                      overtimePolicies={data.overtimePolicies}
                      breakPolicies={data.breakPolicies}
                      onPoliciesChange={(next: PolicyData) => {
                        updateData(current => ({ ...current, ...next }))
                      }}
                      onNotify={notify}
                    />
                  ),
                },
                {
                  id: 'people',
                  label: 'People',
                  content: (
                    <PoliciesTab
                      notice={noticeBanner}
                      view="people"
                      peopleFilter={searchParams.get('peopleFilter') ?? ''}
                      companyId={companyId}
                      people={people}
                      schedules={data.schedules}
                      overtimePolicies={data.overtimePolicies}
                      breakPolicies={data.breakPolicies}
                      onPoliciesChange={(next: PolicyData) => {
                        updateData(current => ({ ...current, ...next }))
                      }}
                      onNotify={notify}
                      onUnsavedChange={setPeopleUnsaved}
                      onOpenPolicies={() => {
                        setTab('overtime')
                      }}
                    />
                  ),
                },
              ]}
            />
          </div>
        )}
      </div>
    </div>
  )
}

function ClearSelection({ onClear }: { onClear: () => void }) {
  const Components = useComponentContext()
  return (
    <Components.Button
      variant="tertiary"
      aria-label="Clear selection"
      icon={
        <span className={styles.clearIcon}>
          <CloseIcon />
        </span>
      }
      onClick={onClear}
    >
      Clear selection
    </Components.Button>
  )
}

function ControlBar({
  selectedLabel,
  onClear,
  actions,
  bulkActions,
  filters,
}: {
  filters: ReactNode
  selectedLabel: string | null
  onClear: () => void
  actions: ReactNode
  bulkActions: ReactNode
}) {
  const Components = useComponentContext()
  return (
    <div className={styles.controlBarWrap}>
      <div className={styles.controlBar}>
        {selectedLabel ? (
          <>
            <div className={styles.bulkSummary}>
              <ClearSelection onClear={onClear} />
              <Components.Text size="sm" weight="medium">
                {selectedLabel}
              </Components.Text>
            </div>
            {bulkActions}
          </>
        ) : (
          <>
            <div className={styles.controlFilters}>{filters}</div>
            <div className={styles.controlActions}>{actions}</div>
          </>
        )}
      </div>
    </div>
  )
}

function TabContent({ notice, children }: { notice: ReactNode; children: ReactNode }) {
  return (
    <Flex flexDirection="column" gap={16}>
      {notice}
      {children}
    </Flex>
  )
}

function ChevronRightIcon() {
  return (
    <svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true">
      <path
        d="M8 5L13 10L8 15"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

type SendOutcome = 'success' | 'partial' | 'error'

type SendFailure =
  { kind: 'processed' } | { kind: 'error' } | { kind: 'partial'; names: string[]; shifts: number }

const OUTCOME_OPTIONS: Array<{ value: SendOutcome; label: string }> = [
  { value: 'success', label: 'Everything sends' },
  { value: 'partial', label: 'Some people fail' },
  { value: 'error', label: 'The whole send fails' },
]

function isOutcome(value: string): value is SendOutcome {
  return OUTCOME_OPTIONS.some(option => option.value === value)
}

const LEFT_OUT_REASONS: Array<{ state: ReviewState; label: (count: number) => string }> = [
  { state: 'unapproved', label: count => `${count} not approved` },
  { state: 'open', label: count => `${count} still clocked in` },
]

const DAY_MS = 24 * 60 * 60 * 1000

function deadlineState(deadline: string | undefined): 'upcoming' | 'soon' | 'passed' {
  if (!deadline) return 'upcoming'
  const left = Date.parse(deadline) - Date.now()
  if (left < 0) return 'passed'
  return left < DAY_MS ? 'soon' : 'upcoming'
}

function namesList(names: string[]) {
  const unique = [...new Set(names)].sort((a, b) => a.localeCompare(b))
  if (unique.length <= 3)
    return unique.length > 1
      ? `${unique.slice(0, -1).join(', ')} and ${unique[unique.length - 1]}`
      : unique.join('')
  return `${unique.slice(0, 3).join(', ')} and ${unique.length - 3} more`
}

const PAYROLL_LINES: Array<{
  state: ReviewState
  label: string
  status: 'success' | 'warning' | 'info'
}> = [
  { state: 'sent', label: 'Sent', status: 'success' },
  { state: 'changed', label: 'Changed since send', status: 'warning' },
  { state: 'unsent', label: 'Not sent', status: 'info' },
]

const toApproveOf = (shifts: ApiShift[]) =>
  shifts.filter(shift => !isApproved(shift) && shift.shift_ended_at)
const toUnapproveOf = (shifts: ApiShift[]) => shifts.filter(isApproved)

interface PersonRow {
  person: Person
  shifts: ApiShift[]
}

/**
 * Stands in for the per-employee classification preview call: each row's overtime arrives on its
 * own, after the shifts. `failingUuid` fails on the first try so the error and retry can be seen.
 */
function useSimulatedOvertimeLoading(loadKey: string, personUuids: string[], failingUuid: string) {
  const [state, setState] = useState<{
    key: string
    loaded: Set<string>
    failed: Set<string>
    retried: Set<string>
  }>({ key: '', loaded: new Set(), failed: new Set(), retried: new Set() })
  const current =
    state.key === loadKey
      ? state
      : {
          key: loadKey,
          loaded: new Set<string>(),
          failed: new Set<string>(),
          retried: new Set<string>(),
        }
  const pendingKey = personUuids
    .filter(uuid => !current.loaded.has(uuid) && !current.failed.has(uuid))
    .join(',')
  useEffect(() => {
    if (!pendingKey) return
    const timers = pendingKey.split(',').map((uuid, index) =>
      setTimeout(
        () => {
          setState(prev => {
            const base =
              prev.key === loadKey
                ? prev
                : {
                    key: loadKey,
                    loaded: new Set<string>(),
                    failed: new Set<string>(),
                    retried: new Set<string>(),
                  }
            const fails = uuid === failingUuid && !base.retried.has(uuid)
            return {
              ...base,
              loaded: fails ? base.loaded : new Set(base.loaded).add(uuid),
              failed: fails ? new Set(base.failed).add(uuid) : base.failed,
            }
          })
        },
        600 + index * 350,
      ),
    )
    return () => {
      timers.forEach(clearTimeout)
    }
  }, [loadKey, pendingKey, failingUuid])
  const retry = (uuid: string) => {
    setState(prev => {
      const failed = new Set(prev.failed)
      failed.delete(uuid)
      return { ...prev, failed, retried: new Set(prev.retried).add(uuid) }
    })
  }
  return { loaded: current.loaded, failed: current.failed, retry }
}

/**
 * Demo stand-in: the API can't say which payroll shifts reach, so two people get a termination or
 * transition payroll in the period to show the hours-by-hand warning.
 */
function simulatedOtherPayrolls(
  scenario: Scenario,
  rows: PersonRow[],
): Array<{ row: PersonRow; kind: 'termination' | 'transition' }> {
  if (scenario === 'zero' || rows.length < 3) return []
  const last = rows[rows.length - 1]
  const secondLast = rows[rows.length - 2]
  if (!last || !secondLast) return []
  return [
    { row: secondLast, kind: 'transition' },
    { row: last, kind: 'termination' },
  ]
}

function PeopleTable({
  actions,
  emptyState,
  filters,
  rows,
  workweekStartDay,
  shiftsHref,
  selected,
  onSelectedChange,
  onBulk,
  onAddShift,
  loadKey,
  overtimeFails,
  payrollBadges,
}: {
  payrollBadges: Map<string, string>
  rows: PersonRow[]
  loadKey: string
  overtimeFails: boolean
  workweekStartDay: string | null
  shiftsHref: (personUuid: string) => string
  selected: Set<string>
  onSelectedChange: (next: Set<string>) => void
  onBulk: (targets: ApiShift[], status: ShiftStatus, title: string) => void
  onAddShift: (personUuid: string) => void
  actions: ReactNode
  filters: ReactNode
  emptyState: ReactNode
}) {
  const Components = useComponentContext()
  const navigate = useNavigate()
  const overtime = useSimulatedOvertimeLoading(
    loadKey,
    rows.map(row => row.person.employee.uuid),
    overtimeFails ? (rows[1]?.person.employee.uuid ?? '') : '',
  )
  const dataView = useDataView<PersonRow>({
    data: rows,
    emptyState: () => emptyState,
    selectionMode: 'multiple',
    getIsItemSelected: row => selected.has(row.person.employee.uuid),
    onSelect: (row, checked) => {
      const next = new Set(selected)
      if (checked) next.add(row.person.employee.uuid)
      else next.delete(row.person.employee.uuid)
      onSelectedChange(next)
    },
    onSelectAll: (checked, visible) => {
      onSelectedChange(checked ? new Set(visible.map(row => row.person.employee.uuid)) : new Set())
    },
    columns: [
      {
        title: 'Person',
        render: ({ person }) => (
          <Flex flexDirection="column" gap={0}>
            <Components.Text weight="medium">
              <Components.Link href={shiftsHref(person.employee.uuid)}>
                {person.name}
              </Components.Link>
            </Components.Text>
            <Components.Text size="sm" variant="supporting">
              {person.title}
            </Components.Text>
          </Flex>
        ),
      },
      {
        title: <>Worked</>,
        justify: 'end',
        render: ({ shifts }) => formatHours(shifts.reduce((sum, s) => sum + workedHours(s), 0)),
      },
      {
        title: <>Overtime (est.)</>,
        justify: 'end',
        render: ({ person, shifts }) => {
          if (overtime.failed.has(person.employee.uuid))
            return (
              <span className={styles.cellError}>
                <span className={styles.cellErrorText}>
                  <AlertCircleIcon aria-hidden width={16} height={16} />
                  Couldn’t load
                </span>
                <Components.Button
                  variant="tertiary"
                  icon={<RetryIcon />}
                  aria-label={`Retry loading ${person.name}’s overtime`}
                  onClick={() => {
                    overtime.retry(person.employee.uuid)
                  }}
                >
                  Retry
                </Components.Button>
              </span>
            )
          if (!overtime.loaded.has(person.employee.uuid))
            return (
              <Components.LoadingSpinner
                size="sm"
                style="inline"
                aria-label={`Loading ${person.name}’s overtime`}
              />
            )
          const estimate = estimateOvertime(shifts, person.overtimePolicy, workweekStartDay)
          if (!estimate) return '—'
          return (
            <span className={styles.estimate}>
              {formatHours(estimate.overtime)}
              {estimate.double > 0 && ` + ${formatHours(estimate.double)} DT`}
            </span>
          )
        },
      },
      {
        title: <>Approved shifts</>,
        justify: 'end',
        render: ({ shifts }) =>
          `${shifts.filter(shift => shift.status === 'approved').length}/${shifts.length}`,
      },
      {
        title: <>Approval</>,
        render: ({ person, shifts }) => {
          const finished = shifts.filter(shift => shift.shift_ended_at)
          const toApprove = toApproveOf(shifts)
          const toUnapprove = toUnapproveOf(shifts)
          return (
            <Components.Switch
              label="Approve all"
              isDisabled={finished.length === 0}
              value={finished.length > 0 && toApprove.length === 0}
              onChange={checked => {
                if (checked)
                  onBulk(
                    toApprove,
                    'approved',
                    `Approve ${person.name}’s ${toApprove.length} shifts`,
                  )
                else
                  onBulk(
                    toUnapprove,
                    'pending',
                    `Unapprove ${person.name}’s ${toUnapprove.length} shifts`,
                  )
              }}
            />
          )
        },
      },
      {
        title: <>Sent to payroll</>,
        render: ({ shifts }) => {
          const lines = PAYROLL_LINES.map(line => ({
            ...line,
            count: shifts.filter(shift => reviewState(shift) === line.state).length,
          })).filter(line => line.count > 0)
          if (lines.length === 0) return '—'
          return (
            <span className={styles.alertStack}>
              {lines.map(line => (
                <Components.Badge key={line.state} status={line.status}>
                  {line.label} ({line.count})
                </Components.Badge>
              ))}
            </span>
          )
        },
      },
      {
        title: <>Alerts</>,
        render: ({ person, shifts }) => {
          const alerts = personAlerts(shifts, person.breakPolicy)
          const payrollBadge = payrollBadges.get(person.employee.uuid)
          if (alerts.length === 0 && !payrollBadge) return '—'
          return (
            <span className={styles.alertStack}>
              {payrollBadge && <Components.Badge status="info">{payrollBadge}</Components.Badge>}
              {alerts.map(alert => (
                <Components.Badge key={alert} status="warning">
                  {alert}
                </Components.Badge>
              ))}
            </span>
          )
        },
      },
      {
        title: <span className={styles.visuallyHidden}>View shifts</span>,
        justify: 'end',
        render: ({ person }) => (
          <Components.Button
            variant="tertiary"
            aria-label={`View ${person.name}’s shifts`}
            onClick={() => {
              void navigate(shiftsHref(person.employee.uuid))
            }}
          >
            <span className={styles.drillIn}>
              View shifts
              <ChevronRightIcon />
            </span>
          </Components.Button>
        ),
      },
    ],
    itemMenu: ({ person, shifts }) => {
      const toApprove = toApproveOf(shifts)
      const toUnapprove = toUnapproveOf(shifts)
      return (
        <HamburgerMenu
          triggerLabel={`More actions for ${person.name}`}
          items={[
            {
              label: `View shifts (${shifts.length})`,
              icon: <EyeSvg aria-hidden />,
              onClick: () => {
                void navigate(shiftsHref(person.employee.uuid))
              },
            },
            {
              label: 'Add shift',
              icon: <PlusIcon />,
              onClick: () => {
                onAddShift(person.employee.uuid)
              },
            },
            {
              label: `Approve (${toApprove.length})`,
              icon: <ApproveIcon />,
              isDisabled: toApprove.length === 0,
              onClick: () => {
                onBulk(toApprove, 'approved', `Approve ${person.name}’s ${toApprove.length} shifts`)
              },
            },
            {
              label: `Unapprove (${toUnapprove.length})`,
              icon: <UnapproveIcon />,
              isDisabled: toUnapprove.length === 0,
              onClick: () => {
                onBulk(
                  toUnapprove,
                  'pending',
                  `Unapprove ${person.name}’s ${toUnapprove.length} shifts`,
                )
              },
            },
          ]}
        />
      )
    },
  })
  const selectedRows = rows.filter(row => selected.has(row.person.employee.uuid))
  const selectedShifts = selectedRows.flatMap(row => row.shifts)
  const toApprove = toApproveOf(selectedShifts)
  const toUnapprove = toUnapproveOf(selectedShifts)
  const who = `${selectedRows.length} ${selectedRows.length === 1 ? 'person' : 'people'}`

  return (
    <Flex flexDirection="column" gap={16}>
      <ControlBar
        selectedLabel={
          selectedRows.length > 0 ? `${who} selected · ${selectedShifts.length} shifts` : null
        }
        onClear={() => {
          onSelectedChange(new Set())
        }}
        actions={actions}
        filters={filters}
        bulkActions={
          <ApprovalActions
            label={`the selected shifts for ${who}`}
            approveCount={toApprove.length}
            unapproveCount={toUnapprove.length}
            onApprove={() => {
              onBulk(toApprove, 'approved', `Approve ${toApprove.length} shifts for ${who}`)
            }}
            onUnapprove={() => {
              onBulk(toUnapprove, 'pending', `Unapprove ${toUnapprove.length} shifts for ${who}`)
            }}
          />
        }
      />
      <div className={`${styles.reviewTable} ${styles.peopleTable}`}>
        <DataView label="People with shifts this period" {...dataView} />
      </div>
    </Flex>
  )
}

function ShiftsTable({
  person,
  shifts,
  selected,
  onSelectedChange,
  onStatus,
  onEdit,
  onDelete,
  onClockOut,
  actions,
  filters,
}: {
  person: Person
  shifts: ApiShift[]
  selected: Set<string>
  onSelectedChange: (next: Set<string>) => void
  actions: ReactNode
  filters: ReactNode
  onStatus: (targets: ApiShift[], status: ShiftStatus, title: string) => void
  onEdit: (shift: ApiShift) => void
  onDelete: (shift: ApiShift) => void
  onClockOut: (shift: ApiShift) => void
}) {
  const Components = useComponentContext()
  const rules = new Map(person.breakPolicy?.rules.map(rule => [rule.uuid, rule]))
  const label = (shift: ApiShift) => `${person.name}, ${formatDay(localStartDate(shift))}`
  const selectedShifts = shifts.filter(s => selected.has(s.uuid))
  const selectedToApprove = toApproveOf(selectedShifts)
  const selectedToUnapprove = toUnapproveOf(selectedShifts)
  const policy = person.breakPolicy

  const dataView = useDataView<ApiShift>({
    data: shifts,
    selectionMode: 'multiple',
    getIsItemSelected: shift => selected.has(shift.uuid),
    onSelect: (shift, checked) => {
      const next = new Set(selected)
      if (checked) next.add(shift.uuid)
      else next.delete(shift.uuid)
      onSelectedChange(next)
    },
    onSelectAll: (checked, visible) => {
      onSelectedChange(checked ? new Set(visible.map(s => s.uuid)) : new Set())
    },
    columns: [
      { title: 'Date', render: shift => formatDay(localStartDate(shift)) },
      {
        title: <>Time</>,
        render: shift => (
          <span className={styles.nowrap}>
            {formatTime(shift.shift_started_at, shift.time_zone)} –{' '}
            {shift.shift_ended_at ? formatTime(shift.shift_ended_at, shift.time_zone) : 'now'}
            {crossesMidnight(shift) && ' (+1 day)'}
          </span>
        ),
      },
      {
        title: <>Breaks</>,
        render: shift => {
          const taken =
            shift.breaks
              .map(b => {
                const rule = b.break_rule_uuid ? rules.get(b.break_rule_uuid) : undefined
                const minutes = b.end_time
                  ? Math.round((Date.parse(b.end_time) - Date.parse(b.start_time)) / 60000)
                  : null
                const kind = rule ? (rule.break_type === 'meal' ? 'Meal' : 'Rest') : 'Break'
                return `${kind} ${minutes ?? '…'}m`
              })
              .join(', ') || 'None'
          return taken
        },
      },
      { title: 'Worked', justify: 'end', render: shift => formatHours(workedHours(shift)) },
      {
        title: <>Approval</>,
        render: shift => {
          if (!shift.shift_ended_at)
            return <Components.Badge status="info">Clocked in</Components.Badge>
          return (
            <Components.Switch
              label="Approve"
              value={isApproved(shift)}
              onChange={checked => {
                onStatus(
                  [shift],
                  checked ? 'approved' : 'pending',
                  `${checked ? 'Approve' : 'Unapprove'}: ${label(shift)}`,
                )
              }}
            />
          )
        },
      },
      {
        title: <>Sent to payroll</>,
        render: shift => {
          const state = reviewState(shift)
          if (state === 'unsent') return <Components.Badge status="info">Not sent</Components.Badge>
          if ((state === 'sent' || state === 'changed') && shift.synced_to_payroll_at)
            return (
              <Components.Badge status={state === 'sent' ? 'success' : 'warning'}>
                {state === 'sent' ? 'Sent' : 'Changed since sent'}{' '}
                {formatDateTime(shift.synced_to_payroll_at)}
              </Components.Badge>
            )
          return '—'
        },
      },
      {
        title: <>Alerts</>,
        render: (shift: ApiShift) => {
          const alerts = shiftAlerts(shift, policy)
          if (alerts.length === 0) return '—'
          return (
            <span className={styles.alertStack}>
              {alerts.map(alert => (
                <Components.Badge key={alert} status="warning">
                  {alert}
                </Components.Badge>
              ))}
            </span>
          )
        },
      },
    ],
    itemMenu: shift => (
      <HamburgerMenu
        triggerLabel={`Actions for ${label(shift)}`}
        items={[
          {
            label: 'Edit',
            icon: <PencilSvg aria-hidden />,
            onClick: () => {
              onEdit(shift)
            },
          },
          ...(shift.shift_ended_at
            ? []
            : [
                {
                  label: 'Clock out now',
                  icon: <ClockIcon />,
                  onClick: () => {
                    onClockOut(shift)
                  },
                },
              ]),
          {
            label: 'Delete',
            icon: <TrashCanIcon aria-hidden />,
            onClick: () => {
              onDelete(shift)
            },
          },
        ]}
      />
    ),
  })

  return (
    <Flex flexDirection="column" gap={16}>
      <ControlBar
        selectedLabel={
          selectedShifts.length > 0
            ? `${selectedShifts.length} ${selectedShifts.length === 1 ? 'shift' : 'shifts'} selected`
            : null
        }
        onClear={() => {
          onSelectedChange(new Set())
        }}
        actions={actions}
        filters={filters}
        bulkActions={
          <ApprovalActions
            label={`${selectedShifts.length} selected shifts`}
            approveCount={selectedToApprove.length}
            unapproveCount={selectedToUnapprove.length}
            onApprove={() => {
              onStatus(selectedToApprove, 'approved', `Approve ${selectedToApprove.length} shifts`)
            }}
            onUnapprove={() => {
              onStatus(
                selectedToUnapprove,
                'pending',
                `Unapprove ${selectedToUnapprove.length} shifts`,
              )
            }}
          />
        }
      />
      <div className={styles.reviewTable}>
        <DataView label={`${person.name}’s shifts`} {...dataView} />
      </div>
    </Flex>
  )
}
