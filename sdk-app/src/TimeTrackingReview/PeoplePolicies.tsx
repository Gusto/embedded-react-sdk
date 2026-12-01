import { useEffect, useState } from 'react'
import { eligibility, type ApiBreakPolicy, type ApiOvertimePolicy, type Person } from './model'
import type { Preview, PreviewRequest } from './preview'
import styles from './TimeTrackingReview.module.scss'
import { IconSelect } from './parts'
import { EmployeeTable } from '@/components/TimeOff/shared/EmployeeTable/EmployeeTable'
import type { EmployeeTableItem } from '@/components/TimeOff/shared/EmployeeTable/EmployeeTableTypes'
import { useComponentContext } from '@/contexts/ComponentAdapter/useComponentContext'
import { ActionsLayout, EmptyData } from '@/components/Common'
import SearchIcon from '@/assets/icons/search-lg.svg?react'
import CloseIcon from '@/assets/icons/close.svg?react'
import FilterIcon from '@/assets/icons/filter-funnel.svg?react'

const NO_BREAK_POLICY = 'none'
const ALL_POLICIES = 'all'
const NO_POLICY = 'none'

/** One person's target policies. `breakPolicy: null` takes them off every break policy. */
export interface PolicyMove {
  uuid: string
  overtimePolicy?: string
  breakPolicy?: string | null
}

interface Draft {
  overtimePolicy?: string
  breakPolicy?: string | null
}

interface PersonRow extends EmployeeTableItem {
  person: Person
}

function toRow(person: Person): PersonRow {
  return {
    uuid: person.employee.uuid,
    firstName: person.employee.first_name,
    lastName: person.employee.last_name,
    jobTitle: person.title,
    person,
  }
}

export function PeoplePolicies({
  people,
  overtimePolicies,
  breakPolicies,
  breakToday,
  onSave,
  onUnsavedChange,
  initialFilter = '',
}: {
  initialFilter?: string
  people: Person[]
  overtimePolicies: ApiOvertimePolicy[]
  breakPolicies: ApiBreakPolicy[]
  breakToday: Set<string>
  onSave: (moves: PolicyMove[], preview: Preview) => void
  onUnsavedChange?: (count: number) => void
}) {
  const Components = useComponentContext()
  const [search, setSearch] = useState('')
  const [drafts, setDrafts] = useState<Record<string, Draft>>({})
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [filterKind, filterUuid] = initialFilter.split(':')
  const [overtimeFilter, setOvertimeFilter] = useState(
    filterKind === 'overtime' && filterUuid ? filterUuid : ALL_POLICIES,
  )
  const [breakFilter, setBreakFilter] = useState(
    filterKind === 'break' && filterUuid ? filterUuid : ALL_POLICIES,
  )

  const eligiblePeople = people
    .filter(person => eligibility(person.employee).eligible)
    .sort((a, b) => a.name.localeCompare(b.name))
  const matchesPolicy = (filter: string, policyUuid: string | undefined) =>
    filter === ALL_POLICIES || (filter === NO_POLICY ? !policyUuid : policyUuid === filter)
  const isFiltered =
    search.trim() !== '' || overtimeFilter !== ALL_POLICIES || breakFilter !== ALL_POLICIES
  const clearFilters = () => {
    setSearch('')
    setOvertimeFilter(ALL_POLICIES)
    setBreakFilter(ALL_POLICIES)
  }
  const countOn = (policyOf: (person: Person) => string | undefined, uuid: string | undefined) =>
    eligiblePeople.filter(person => policyOf(person) === uuid).length
  const overtimeOf = (person: Person) => person.overtimePolicy?.uuid
  const breakOf = (person: Person) => person.breakPolicy?.uuid
  const filterOptions = (
    policies: Array<{ uuid: string; name: string }>,
    policyOf: (person: Person) => string | undefined,
    kind: string,
  ) => [
    { value: ALL_POLICIES, label: `All ${kind} policies (${eligiblePeople.length})` },
    ...policies.map(policy => ({
      value: policy.uuid,
      label: `${policy.name} (${countOn(policyOf, policy.uuid)})`,
    })),
    { value: NO_POLICY, label: `No ${kind} policy (${countOn(policyOf, undefined)})` },
  ]
  const rows = eligiblePeople
    .filter(person => person.name.toLowerCase().includes(search.trim().toLowerCase()))
    .filter(person => matchesPolicy(overtimeFilter, person.overtimePolicy?.uuid))
    .filter(person => matchesPolicy(breakFilter, person.breakPolicy?.uuid))
    .map(toRow)

  const currentOvertime = (person: Person) => person.overtimePolicy?.uuid ?? ''
  const currentBreak = (person: Person) => person.breakPolicy?.uuid ?? NO_BREAK_POLICY
  const overtimeValue = (person: Person) =>
    drafts[person.employee.uuid]?.overtimePolicy ?? currentOvertime(person)
  const breakValue = (person: Person) => {
    const draft = drafts[person.employee.uuid]?.breakPolicy
    if (draft === undefined) return currentBreak(person)
    return draft ?? NO_BREAK_POLICY
  }

  const setDraft = (person: Person, change: Draft) => {
    setDrafts(prev => {
      const uuid = person.employee.uuid
      const next: Draft = { ...prev[uuid], ...change }
      if (next.overtimePolicy === currentOvertime(person)) delete next.overtimePolicy
      if (
        next.breakPolicy !== undefined &&
        (next.breakPolicy ?? NO_BREAK_POLICY) === currentBreak(person)
      )
        delete next.breakPolicy
      const rest = Object.fromEntries(Object.entries(prev).filter(([key]) => key !== uuid))
      return Object.keys(next).length ? { ...rest, [uuid]: next } : rest
    })
  }

  const breakFromValue = (value: string) => (value === NO_BREAK_POLICY ? null : value)

  const selectedPeople = eligiblePeople.filter(person => selected.has(person.employee.uuid))
  const addSelectedTo = (change: Draft) => {
    for (const person of selectedPeople) {
      if (change.breakPolicy !== undefined && breakToday.has(person.employee.uuid)) continue
      setDraft(person, change)
    }
    setSelected(new Set())
  }

  const overtimeOptions = overtimePolicies.map(policy => ({
    value: policy.uuid,
    label: policy.name,
  }))
  const breakOptions = [
    ...breakPolicies.map(policy => ({ value: policy.uuid, label: policy.name })),
    { value: NO_BREAK_POLICY, label: 'No break policy' },
  ]

  const changedCount = Object.keys(drafts).length
  useEffect(() => {
    onUnsavedChange?.(changedCount)
    return () => onUnsavedChange?.(0)
  }, [changedCount, onUnsavedChange])
  const moves: PolicyMove[] = Object.entries(drafts).map(([uuid, draft]) => ({
    uuid,
    ...(draft.overtimePolicy !== undefined && { overtimePolicy: draft.overtimePolicy }),
    ...(draft.breakPolicy !== undefined && { breakPolicy: draft.breakPolicy }),
  }))

  const requests: PreviewRequest[] = []
  for (const policy of overtimePolicies) {
    const joining = moves.filter(move => move.overtimePolicy === policy.uuid)
    if (joining.length)
      requests.push({
        method: 'PUT',
        path: `/v1/time_tracking/overtime_policies/${policy.uuid}/assign_employees`,
        body: { version: policy.version, employees: joining.map(move => ({ uuid: move.uuid })) },
      })
  }
  for (const policy of breakPolicies) {
    const joining = moves.filter(move => move.breakPolicy === policy.uuid)
    if (joining.length)
      requests.push({
        method: 'PUT',
        path: `/v1/time_tracking/break_policies/${policy.uuid}/assign_employees`,
        body: { version: policy.version, employees: joining.map(move => ({ uuid: move.uuid })) },
      })
    const leaving = moves.filter(
      move =>
        move.breakPolicy === null &&
        policy.assigned_employees.some(assigned => assigned.uuid === move.uuid),
    )
    if (leaving.length)
      requests.push({
        method: 'PUT',
        path: `/v1/time_tracking/break_policies/${policy.uuid}/remove_employees`,
        body: { version: policy.version, employees: leaving.map(move => ({ uuid: move.uuid })) },
      })
  }

  const save = () => {
    onSave(moves, {
      title: 'Change people’s policies',
      requests,
    })
    setDrafts({})
  }

  const noMatches = (
    <EmptyData title="No people match these filters" description="Try a different name or policy.">
      <ActionsLayout justifyContent="center">
        <Components.Button variant="secondary" onClick={clearFilters}>
          Clear filters
        </Components.Button>
      </ActionsLayout>
    </EmptyData>
  )

  return (
    <div className={styles.peoplePolicies}>
      <div className={styles.assignBar}>
        {selectedPeople.length > 0 ? (
          <>
            <div className={styles.bulkSummary}>
              <Components.Button
                variant="tertiary"
                icon={<CloseIcon aria-hidden />}
                onClick={() => {
                  setSelected(new Set())
                }}
              >
                Clear selection
              </Components.Button>
              <Components.Text size="sm" weight="medium">
                {selectedPeople.length} {selectedPeople.length === 1 ? 'person' : 'people'} selected
              </Components.Text>
            </div>
            <div className={styles.assignControls}>
              <div className={styles.bulkSelect}>
                <Components.Select
                  label="Add to overtime policy"
                  shouldVisuallyHideLabel
                  placeholder={
                    overtimePolicies.length ? 'Add to overtime policy' : 'No overtime policies yet'
                  }
                  isDisabled={overtimePolicies.length === 0}
                  value={null}
                  options={overtimeOptions}
                  onChange={value => {
                    addSelectedTo({ overtimePolicy: value })
                  }}
                />
              </div>
              <div className={styles.bulkSelect}>
                <Components.Select
                  label="Add to break policy"
                  shouldVisuallyHideLabel
                  placeholder={
                    breakPolicies.length ? 'Add to break policy' : 'No break policies yet'
                  }
                  isDisabled={breakPolicies.length === 0}
                  value={null}
                  options={breakOptions}
                  onChange={value => {
                    addSelectedTo({ breakPolicy: breakFromValue(value) })
                  }}
                />
              </div>
            </div>
          </>
        ) : (
          <>
            <div className={styles.toolbarFilters}>
              <div className={styles.toolbarSearch}>
                <Components.TextInput
                  name="people-search"
                  type="search"
                  label="Search people"
                  shouldVisuallyHideLabel
                  placeholder="Search people"
                  value={search}
                  onChange={setSearch}
                  adornmentStart={<SearchIcon aria-hidden />}
                />
              </div>
              <div className={styles.toolbarSchedule}>
                <IconSelect icon={<FilterIcon aria-hidden width={16} height={16} />}>
                  <Components.Select
                    label="Filter by overtime policy"
                    placeholder="All overtime policies"
                    shouldVisuallyHideLabel
                    isDisabled={overtimePolicies.length === 0}
                    value={overtimeFilter}
                    options={filterOptions(overtimePolicies, overtimeOf, 'overtime')}
                    onChange={setOvertimeFilter}
                  />
                </IconSelect>
              </div>
              <div className={styles.toolbarPeriod}>
                <IconSelect icon={<FilterIcon aria-hidden width={16} height={16} />}>
                  <Components.Select
                    label="Filter by break policy"
                    placeholder="All break policies"
                    shouldVisuallyHideLabel
                    isDisabled={breakPolicies.length === 0}
                    value={breakFilter}
                    options={filterOptions(breakPolicies, breakOf, 'break')}
                    onChange={setBreakFilter}
                  />
                </IconSelect>
              </div>
              {isFiltered && (
                <Components.Button
                  variant="tertiary"
                  icon={<CloseIcon aria-hidden />}
                  onClick={clearFilters}
                >
                  Clear filters
                </Components.Button>
              )}
            </div>
            <div className={styles.assignControls}>
              <Components.Button
                variant="secondary"
                isDisabled={changedCount === 0}
                onClick={() => {
                  setDrafts({})
                }}
              >
                Discard changes
              </Components.Button>
              <Components.Button isDisabled={changedCount === 0} onClick={save}>
                {changedCount > 0 ? `Save (${changedCount})` : 'Save'}
              </Components.Button>
            </div>
          </>
        )}
      </div>

      <EmployeeTable<PersonRow>
        label="People and their policies"
        data={rows}
        hideSearch
        emptyState={() => (isFiltered ? noMatches : null)}
        emptySearchState={() => noMatches}
        selectionMode="multiple"
        getIsItemSelected={row => selected.has(row.uuid)}
        onSelect={(row, checked) => {
          setSelected(prev => {
            const next = new Set(prev)
            if (checked) next.add(row.uuid)
            else next.delete(row.uuid)
            return next
          })
        }}
        onSelectAll={(checked, visible) => {
          setSelected(checked ? new Set(visible.map(row => row.uuid)) : new Set())
        }}
        searchValue={search}
        onSearchChange={setSearch}
        onSearchClear={() => {
          setSearch('')
        }}
        additionalColumns={[
          {
            title: <>Overtime policy</>,
            render: row => (
              <div className={styles.policySelect}>
                <Components.Select
                  label={`${row.person.name}’s overtime policy`}
                  shouldVisuallyHideLabel
                  placeholder={overtimePolicies.length ? 'Choose a policy' : 'No policies yet'}
                  isDisabled={overtimePolicies.length === 0}
                  value={overtimeValue(row.person)}
                  options={overtimeOptions}
                  onChange={value => {
                    setDraft(row.person, { overtimePolicy: value })
                  }}
                />
              </div>
            ),
          },
          {
            title: 'Break policy',
            render: row => (
              <div className={styles.policySelect}>
                <Components.Select
                  label={`${row.person.name}’s break policy`}
                  shouldVisuallyHideLabel
                  placeholder={breakPolicies.length ? 'Choose a policy' : 'No policies yet'}
                  isDisabled={breakToday.has(row.uuid) || breakPolicies.length === 0}
                  value={breakPolicies.length ? breakValue(row.person) : null}
                  options={breakOptions}
                  onChange={value => {
                    setDraft(row.person, { breakPolicy: breakFromValue(value) })
                  }}
                />
              </div>
            ),
          },
          {
            title: 'Note',
            render: row => {
              if (drafts[row.uuid])
                return <Components.Badge status="info">Changes not saved</Components.Badge>
              if (!row.person.overtimePolicy && overtimePolicies.length > 0)
                return <Components.Badge status="warning">No overtime policy</Components.Badge>
              if (breakToday.has(row.uuid))
                return 'Took a break today: break policy is fixed until tomorrow'
              return ''
            },
          },
        ]}
      />
      <Components.Text size="sm" variant="supporting">
        Everyone eligible needs an overtime policy. People who are exempt, owners or commission-only
        aren’t listed.
      </Components.Text>
    </div>
  )
}
