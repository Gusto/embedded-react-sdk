import { addMinutes } from './breaks'
import { minutesBetween, type ApiBreakPolicy, type ApiOvertimePolicy, type ApiShift } from './model'

export type Scenario = 'zero' | 'clean' | 'busy'

export const SCENARIOS: Array<{ value: Scenario; label: string; description: string }> = [
  { value: 'zero', label: 'Zero state', description: 'Employees only: no policies, no shifts' },
  { value: 'clean', label: 'Clean', description: 'Shifts follow their break policy, a few alerts' },
  { value: 'busy', label: 'Busy', description: 'Every employee has alerts' },
]

export function isScenario(value: string | null): value is Scenario {
  return SCENARIOS.some(scenario => scenario.value === value)
}

interface ScenarioBase {
  breakPolicies: ApiBreakPolicy[]
  overtimePolicies: ApiOvertimePolicy[]
  latestShiftAt: string | null
}

export function applyScenarioToBase<T extends ScenarioBase>(data: T, scenario: Scenario): T {
  if (scenario !== 'zero') return data
  return { ...data, breakPolicies: [], overtimePolicies: [], latestShiftAt: null }
}

/** Every nth shift in the clean scenario keeps one small problem, so a few alerts remain. */
const CLEAN_ALERT_EVERY = 31

function compliantBreaks(shift: ApiShift, policy: ApiBreakPolicy): ApiShift['breaks'] {
  if (!shift.shift_ended_at) return shift.breaks
  const shiftMinutes = minutesBetween(shift.shift_started_at, shift.shift_ended_at)
  return policy.rules.flatMap(rule => {
    const threshold = rule.minimum_time_required_in_minutes ?? rule.for_hours_worked_in_minutes
    if (shiftMinutes < threshold) return []
    const count = Math.max(1, Math.floor(shiftMinutes / rule.for_hours_worked_in_minutes))
    const offset = rule.break_type === 'meal' ? 0.5 : 0.4
    return Array.from({ length: count }, (_, index) => {
      const start = addMinutes(
        shift.shift_started_at,
        Math.round((index + offset) * rule.for_hours_worked_in_minutes),
      )
      return {
        uuid: `${shift.uuid}-${rule.uuid}-${index}`,
        break_rule_uuid: rule.uuid,
        start_time: start,
        end_time: addMinutes(start, rule.break_duration_in_minutes),
      }
    })
  })
}

function withMinorProblem(breaks: ApiShift['breaks']): ApiShift['breaks'] {
  const last = breaks[breaks.length - 1]
  if (!last?.end_time) return breaks
  return [...breaks.slice(0, -1), { ...last, end_time: addMinutes(last.end_time, -4) }]
}

const STATUS_MIX: Record<
  Exclude<Scenario, 'zero'>,
  { pendingEvery: number; rejectedEvery: number }
> = {
  clean: { pendingEvery: 9, rejectedEvery: 29 },
  busy: { pendingEvery: 5, rejectedEvery: 11 },
}

/** Leaves some unsent shifts pending or rejected, as they would be mid-review. */
function withStatusMix(shift: ApiShift, index: number, scenario: 'clean' | 'busy'): ApiShift {
  if (!shift.shift_ended_at || shift.synced_to_payroll_at) return shift
  const mix = STATUS_MIX[scenario]
  if (index % mix.rejectedEvery === 7) return { ...shift, status: 'rejected' }
  if (index % mix.pendingEvery === 2) return { ...shift, status: 'pending' }
  return shift
}

export function applyScenarioToShifts(
  shifts: ApiShift[],
  scenario: Scenario,
  breakPolicyOf: (personUuid: string) => ApiBreakPolicy | undefined,
): ApiShift[] {
  if (scenario === 'zero') return []
  if (scenario === 'busy')
    return shifts.map((shift, index) => withStatusMix(shift, index, scenario))
  return shifts.map((shift, index) => {
    const mixed = withStatusMix(shift, index, scenario)
    const policy = breakPolicyOf(shift.entity_uuid)
    if (!policy) return mixed
    const breaks = compliantBreaks(shift, policy)
    return {
      ...mixed,
      breaks: index % CLEAN_ALERT_EVERY === 3 ? withMinorProblem(breaks) : breaks,
    }
  })
}
