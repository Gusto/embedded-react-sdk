import { describe, it, expect } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { useForm } from 'react-hook-form'
import { RFCDate } from '@gusto/embedded-api/types/rfcdate'
import type { PayrollEmployeeCompensationsType } from '@gusto/embedded-api/models/components/payrollemployeecompensationstype'
import type { EarningTypeList } from '@gusto/embedded-api/models/components/earningtypelist'
import { PayrollUpdatePaymentMethod } from '@gusto/embedded-api/models/components/payrollupdate'
import {
  normalizeWorkweeks,
  collectOvertimeEarningNames,
  resolveEditableFixedCompensations,
  derivePayrollEditEmployeeDefaults,
  buildPayrollUpdateEmployeeCompensation,
  hasExistingOvertimeHours,
  hasBreakdownsMatchingWorkweeks,
  zeroFillClearedWorkweekCells,
  type NormalizedWorkweek,
} from './payrollEditEmployeeHelpers'
import {
  createPayrollEditEmployeeSchema,
  PayrollEditEmployeeErrorCodes,
  type PayrollEditEmployeeFormData,
} from './payrollEditEmployeeSchema'
import { PayrollCategory } from '@/components/Payroll/payrollTypes'

const WEEK_ONE: NormalizedWorkweek = { startDate: '2024-01-01', endDate: '2024-01-07' }
const WEEK_TWO: NormalizedWorkweek = { startDate: '2024-01-08', endDate: '2024-01-14' }
const WEEK_THREE: NormalizedWorkweek = { startDate: '2024-01-15', endDate: '2024-01-21' }

const emptyFormData: PayrollEditEmployeeFormData = {
  hours: {},
  overtimeIncludedEarnings: {},
  overtimeExcludedEarnings: {},
  timeOff: {},
  finalPayout: {},
  reimbursements: [],
  reimbursementDraft: { description: '', amount: '' },
}

describe('normalizeWorkweeks', () => {
  it('normalizes RFCDate boundaries to YYYY-MM-DD strings', () => {
    const result = normalizeWorkweeks(
      [{ startDate: new RFCDate('2024-01-01'), endDate: new RFCDate('2024-01-07') }],
      undefined,
    )

    expect(result).toEqual([{ startDate: '2024-01-01', endDate: '2024-01-07' }])
  })

  it('falls back to a single pay-period-spanning workweek when none are supplied', () => {
    const result = normalizeWorkweeks([], { startDate: '2024-01-01', endDate: '2024-01-14' })

    expect(result).toEqual([{ startDate: '2024-01-01', endDate: '2024-01-14' }])
  })

  it('drops workweeks missing a boundary', () => {
    const result = normalizeWorkweeks(
      [{ startDate: new RFCDate('2024-01-01') }, { endDate: new RFCDate('2024-01-14') }],
      { startDate: '2024-01-01', endDate: '2024-01-14' },
    )

    expect(result).toEqual([{ startDate: '2024-01-01', endDate: '2024-01-14' }])
  })

  it('throws when neither workweeks nor a pay period are present', () => {
    expect(() => normalizeWorkweeks([], undefined)).toThrow()
    expect(() =>
      normalizeWorkweeks(undefined, { startDate: undefined, endDate: undefined }),
    ).toThrow()
  })
})

describe('collectOvertimeEarningNames', () => {
  it('collects default and custom earning names flagged included_in_overtime_pay', () => {
    const earningTypeList: EarningTypeList = {
      default: [
        { uuid: 'et-bonus', name: 'Bonus', includedInOvertimePay: true },
        { uuid: 'et-tips', name: 'Cash Tips', includedInOvertimePay: false },
      ],
      custom: [{ uuid: 'et-spot', name: 'Spot Award', includedInOvertimePay: true }],
    }

    expect(collectOvertimeEarningNames(earningTypeList)).toEqual(new Set(['Bonus', 'Spot Award']))
  })

  it('returns an empty set for an undefined list', () => {
    expect(collectOvertimeEarningNames(undefined)).toEqual(new Set())
  })

  // An earning type whose category the OAS omits (e.g. FlatSumBonus) reaches this helper with
  // `category` stripped by earningTypeCategoryHook. It must still be collected -- the hook
  // preserves the earning type, and overtime inclusion is driven by `includedInOvertimePay`,
  // never by the category. See SDK-1419.
  it('collects an earning type that carries no category', () => {
    const earningTypeList: EarningTypeList = {
      custom: [{ uuid: 'et-flat-sum', name: 'Flat Sum Bonus', includedInOvertimePay: true }],
    }

    expect(collectOvertimeEarningNames(earningTypeList)).toEqual(new Set(['Flat Sum Bonus']))
  })
})

describe('resolveEditableFixedCompensations', () => {
  const fixedCompensationTypes = [
    { name: 'Bonus' },
    { name: 'Commission' },
    { name: 'Cash Tips' },
    { name: 'Reimbursement' },
  ]

  it('seeds blank placeholders for missing types on the primary job, sorted by name', () => {
    const result = resolveEditableFixedCompensations(
      [{ jobUuid: 'job-1', name: 'Bonus', amount: '500.00' }],
      fixedCompensationTypes,
      'job-1',
      'Nonexempt',
    )

    expect(result).toEqual([
      { jobUuid: 'job-1', name: 'Bonus', amount: '500.00' },
      { jobUuid: 'job-1', name: 'Cash Tips' },
      { jobUuid: 'job-1', name: 'Commission' },
    ])
  })

  it('skips placeholders entirely for owners', () => {
    const result = resolveEditableFixedCompensations([], fixedCompensationTypes, 'job-1', 'Owner')

    expect(result).toEqual([])
  })

  it('keeps existing compensations but omits excluded types', () => {
    const result = resolveEditableFixedCompensations(
      [{ jobUuid: 'job-1', name: 'Reimbursement', amount: '10.00' }],
      fixedCompensationTypes,
      'job-1',
      'Nonexempt',
    )

    expect(result.map(entry => entry.name)).toEqual(['Bonus', 'Cash Tips', 'Commission'])
  })
})

describe('derivePayrollEditEmployeeDefaults', () => {
  const compensation: PayrollEmployeeCompensationsType = {
    employeeUuid: 'emp-1',
    version: 'comp-v1',
    paymentMethod: 'Direct Deposit',
    hourlyCompensations: [{ jobUuid: 'job-1', name: 'Regular Hours', hours: '40.000' }],
    fixedCompensations: [
      { jobUuid: 'job-1', name: 'Bonus', amount: '500.00' },
      { jobUuid: 'job-1', name: 'Cash Tips', amount: '25.00' },
    ],
    paidTimeOff: [],
    reimbursements: [],
  }

  it('trims decimal totals and buckets earnings into additional vs other', () => {
    const defaults = derivePayrollEditEmployeeDefaults(
      compensation,
      [WEEK_ONE],
      true,
      new Set(['Bonus']),
      true,
      true,
    )

    expect(defaults.hours).toEqual({ 'job-1': { 'Regular Hours': { '2024-01-01': '40' } } })
    expect(defaults.overtimeIncludedEarnings).toEqual({
      'job-1': { Bonus: { '2024-01-01': '500' } },
    })
    expect(defaults.overtimeExcludedEarnings).toEqual({ 'job-1': { 'Cash Tips': '25' } })
  })

  it('emits only the first-workweek key when the line is not split (overtime-ineligible)', () => {
    const defaults = derivePayrollEditEmployeeDefaults(
      compensation,
      [WEEK_ONE, WEEK_TWO],
      true,
      new Set(['Bonus']),
      false,
      true,
    )

    // Collapsed mode emits a single key so a collapsed row has exactly one cell
    // and the per-row completeness rule is a natural no-op.
    expect(defaults.hours['job-1']!['Regular Hours']).toEqual({ '2024-01-01': '40' })
  })

  it('seeds each workweek from its breakdown when split (overtime-eligible)', () => {
    const withBreakdowns: PayrollEmployeeCompensationsType = {
      ...compensation,
      hourlyCompensations: [
        {
          jobUuid: 'job-1',
          name: 'Regular Hours',
          hours: '60.0',
          breakdowns: [
            {
              startDate: new RFCDate('2024-01-01'),
              endDate: new RFCDate('2024-01-07'),
              hours: '40',
            },
            {
              startDate: new RFCDate('2024-01-08'),
              endDate: new RFCDate('2024-01-14'),
              hours: '20',
            },
          ],
        },
      ],
    }

    const defaults = derivePayrollEditEmployeeDefaults(
      withBreakdowns,
      [WEEK_ONE, WEEK_TWO],
      true,
      new Set(),
      true,
      true,
    )

    expect(defaults.hours['job-1']!['Regular Hours']).toEqual({
      '2024-01-01': '40',
      '2024-01-08': '20',
    })
  })

  it('seeds only the first cell from the total when split with no matching breakdowns', () => {
    // A split line whose breakdowns don't tile the current workweeks: the first
    // cell gets the whole total, every other cell stays blank -- never an even
    // split. Per-row validation then forces the user to fill the rest.
    const defaults = derivePayrollEditEmployeeDefaults(
      compensation,
      [WEEK_ONE, WEEK_TWO],
      true,
      new Set(['Bonus']),
      true,
      true,
    )

    expect(defaults.hours['job-1']!['Regular Hours']).toEqual({
      '2024-01-01': '40',
      '2024-01-08': '',
    })
    expect(defaults.overtimeIncludedEarnings['job-1']!['Bonus']).toEqual({
      '2024-01-01': '500',
      '2024-01-08': '',
    })
  })

  it('seeds a zero-total line as a blank first cell, not "0", when split without matching breakdowns', () => {
    const withZeroOvertime: PayrollEmployeeCompensationsType = {
      ...compensation,
      hourlyCompensations: [
        { jobUuid: 'job-1', name: 'Regular Hours', hours: '80' },
        { jobUuid: 'job-1', name: 'Overtime', hours: '0' },
      ],
    }

    const defaults = derivePayrollEditEmployeeDefaults(
      withZeroOvertime,
      [WEEK_ONE, WEEK_TWO],
      true,
      new Set(),
      true,
      true,
    )

    // A real total seeds its first cell; a zero total leaves every cell blank so
    // the user sees an empty input, not a pre-filled 0 (which would also trip the
    // per-row completeness check for a line they never touched).
    expect(defaults.hours['job-1']!['Regular Hours']).toEqual({
      '2024-01-01': '80',
      '2024-01-08': '',
    })
    expect(defaults.hours['job-1']!.Overtime).toEqual({
      '2024-01-01': '',
      '2024-01-08': '',
    })
  })

  it('seeds the workweeks an hourly line has breakdowns for and leaves missing workweeks blank', () => {
    const withPartialHourlyBreakdowns: PayrollEmployeeCompensationsType = {
      ...compensation,
      hourlyCompensations: [
        {
          jobUuid: 'job-1',
          name: 'Regular Hours',
          hours: '60.000',
          breakdowns: [
            {
              startDate: new RFCDate('2024-01-01'),
              endDate: new RFCDate('2024-01-07'),
              hours: '30.000',
            },
            {
              startDate: new RFCDate('2024-01-08'),
              endDate: new RFCDate('2024-01-14'),
              hours: '30.000',
            },
          ],
        },
        {
          jobUuid: 'job-1',
          name: 'Overtime',
          hours: '5.000',
          breakdowns: [
            {
              startDate: new RFCDate('2024-01-15'),
              endDate: new RFCDate('2024-01-21'),
              hours: '5.000',
            },
          ],
        },
      ],
    }

    const defaults = derivePayrollEditEmployeeDefaults(
      withPartialHourlyBreakdowns,
      [WEEK_ONE, WEEK_TWO, WEEK_THREE],
      true,
      new Set(['Bonus']),
      true,
      true,
    )

    expect(defaults.hours).toEqual({
      'job-1': {
        'Regular Hours': { '2024-01-01': '30', '2024-01-08': '30', '2024-01-15': '' },
        Overtime: { '2024-01-01': '', '2024-01-08': '', '2024-01-15': '5' },
      },
    })
  })

  it('seeds the workweeks a fixed line has breakdowns for and leaves missing workweeks blank', () => {
    const withPartialFixedBreakdowns: PayrollEmployeeCompensationsType = {
      ...compensation,
      fixedCompensations: [
        {
          jobUuid: 'job-1',
          name: 'Bonus',
          amount: '200.00',
          breakdowns: [
            {
              startDate: new RFCDate('2024-01-01'),
              endDate: new RFCDate('2024-01-07'),
              amount: '100.00',
            },
            {
              startDate: new RFCDate('2024-01-08'),
              endDate: new RFCDate('2024-01-14'),
              amount: '100.00',
            },
          ],
        },
      ],
    }

    const defaults = derivePayrollEditEmployeeDefaults(
      withPartialFixedBreakdowns,
      [WEEK_ONE, WEEK_TWO, WEEK_THREE],
      true,
      new Set(['Bonus']),
      true,
      true,
    )

    expect(defaults.overtimeIncludedEarnings).toEqual({
      'job-1': { Bonus: { '2024-01-01': '100', '2024-01-08': '100', '2024-01-15': '' } },
    })
  })

  it('seeds a genuine zero breakdown as "0", not blank', () => {
    const withZeroBreakdown: PayrollEmployeeCompensationsType = {
      ...compensation,
      hourlyCompensations: [
        {
          jobUuid: 'job-1',
          name: 'Regular Hours',
          hours: '40.000',
          breakdowns: [
            {
              startDate: new RFCDate('2024-01-01'),
              endDate: new RFCDate('2024-01-07'),
              hours: '40.000',
            },
            {
              startDate: new RFCDate('2024-01-08'),
              endDate: new RFCDate('2024-01-14'),
              hours: '0.000',
            },
          ],
        },
      ],
    }

    const defaults = derivePayrollEditEmployeeDefaults(
      withZeroBreakdown,
      [WEEK_ONE, WEEK_TWO],
      true,
      new Set(),
      true,
      true,
    )

    expect(defaults.hours).toEqual({
      'job-1': { 'Regular Hours': { '2024-01-01': '40', '2024-01-08': '0' } },
    })
  })

  it('requires the missing workweek when a reopened partial line is submitted unchanged', () => {
    const withPartialBreakdowns: PayrollEmployeeCompensationsType = {
      ...compensation,
      hourlyCompensations: [
        {
          jobUuid: 'job-1',
          name: 'Regular Hours',
          hours: '60.000',
          breakdowns: [
            {
              startDate: new RFCDate('2024-01-01'),
              endDate: new RFCDate('2024-01-07'),
              hours: '30.000',
            },
            {
              startDate: new RFCDate('2024-01-08'),
              endDate: new RFCDate('2024-01-14'),
              hours: '30.000',
            },
          ],
        },
      ],
      fixedCompensations: [],
    }

    const defaults = derivePayrollEditEmployeeDefaults(
      withPartialBreakdowns,
      [WEEK_ONE, WEEK_TWO, WEEK_THREE],
      true,
      new Set(),
      true,
      true,
    )
    const result = createPayrollEditEmployeeSchema().safeParse(defaults)

    expect(result.success).toBe(false)
    expect(result.error?.issues).toEqual([
      expect.objectContaining({
        path: ['hours', 'job-1', 'Regular Hours', '2024-01-15'],
        message: PayrollEditEmployeeErrorCodes.REQUIRED_WORKWEEK,
      }),
    ])
  })

  it('seeds the total in the first workweek when any breakdown does not line up with a workweek', () => {
    const withOneMisalignedBreakdown: PayrollEmployeeCompensationsType = {
      ...compensation,
      hourlyCompensations: [
        {
          jobUuid: 'job-1',
          name: 'Regular Hours',
          hours: '60.000',
          breakdowns: [
            {
              startDate: new RFCDate('2024-01-01'),
              endDate: new RFCDate('2024-01-07'),
              hours: '40.000',
            },
            {
              startDate: new RFCDate('2024-01-08'),
              endDate: new RFCDate('2024-01-12'),
              hours: '20.000',
            },
          ],
        },
      ],
    }

    const defaults = derivePayrollEditEmployeeDefaults(
      withOneMisalignedBreakdown,
      [WEEK_ONE, WEEK_TWO],
      true,
      new Set(),
      true,
      true,
    )

    expect(defaults.hours).toEqual({
      'job-1': { 'Regular Hours': { '2024-01-01': '60', '2024-01-08': '' } },
    })
  })

  it('forces Check when the employee has no direct deposit set up', () => {
    const defaults = derivePayrollEditEmployeeDefaults(
      compensation,
      [WEEK_ONE],
      false,
      new Set(),
      true,
      true,
    )

    expect(defaults.paymentMethod).toBe(PayrollUpdatePaymentMethod.Check)
  })

  it('stays collapsed (single key) when overtime-eligible but withOvertime is off, even on a multi-workweek payroll', () => {
    const defaults = derivePayrollEditEmployeeDefaults(
      compensation,
      [WEEK_ONE, WEEK_TWO],
      true,
      new Set(['Bonus']),
      true,
      false,
    )

    expect(defaults.hours['job-1']!['Regular Hours']).toEqual({ '2024-01-01': '40' })
    expect(defaults.overtimeIncludedEarnings['job-1']!['Bonus']).toEqual({ '2024-01-01': '500' })
  })

  describe('API-supplied dictionary keys that collide with Object members', () => {
    const HOSTILE_KEYS = ['__proto__', 'constructor', 'prototype']

    const snapshotObjectPrototypes = () => ({
      objectPrototypeKeys: Object.getOwnPropertyNames(Object.prototype).sort(),
      objectConstructorKeys: Object.getOwnPropertyNames(Object).sort(),
      objectPrototypeParent: Object.getPrototypeOf(Object.prototype) as unknown,
    })

    const derive = (
      lines: PayrollEmployeeCompensationsType['hourlyCompensations'],
      fixed: PayrollEmployeeCompensationsType['fixedCompensations'],
      overtimeEarningNames: Set<string>,
    ) =>
      derivePayrollEditEmployeeDefaults(
        { ...compensation, hourlyCompensations: lines, fixedCompensations: fixed },
        [WEEK_ONE, WEEK_TWO],
        true,
        overtimeEarningNames,
        true,
        true,
      )

    const cases = HOSTILE_KEYS.flatMap(outer => HOSTILE_KEYS.map(inner => ({ outer, inner })))

    it.each(cases)(
      'hourly: jobUuid "$outer" and name "$inner" become own keys without touching Object',
      ({ outer, inner }) => {
        const before = snapshotObjectPrototypes()

        const defaults = derive(
          [
            { jobUuid: outer, name: inner, hours: '40' },
            { jobUuid: outer, name: 'Regular Hours', hours: '8' },
          ],
          [],
          new Set(),
        )

        expect(snapshotObjectPrototypes()).toEqual(before)
        expect(Object.keys(defaults.hours)).toEqual([outer])
        expect(Object.keys(defaults.hours[outer]!)).toEqual([inner, 'Regular Hours'])
        expect(defaults.hours[outer]![inner]).toEqual({ '2024-01-01': '40', '2024-01-08': '' })
        expect(defaults.hours[outer]!['Regular Hours']).toEqual({
          '2024-01-01': '8',
          '2024-01-08': '',
        })
      },
    )

    it.each(cases)(
      'overtime-included earnings: jobUuid "$outer" and name "$inner" become own keys without touching Object',
      ({ outer, inner }) => {
        const before = snapshotObjectPrototypes()

        const defaults = derive(
          [],
          [
            { jobUuid: outer, name: inner, amount: '500' },
            { jobUuid: outer, name: 'Bonus', amount: '20' },
          ],
          new Set([inner, 'Bonus']),
        )

        expect(snapshotObjectPrototypes()).toEqual(before)
        expect(Object.keys(defaults.overtimeIncludedEarnings)).toEqual([outer])
        expect(Object.keys(defaults.overtimeIncludedEarnings[outer]!)).toEqual([inner, 'Bonus'])
        expect(defaults.overtimeIncludedEarnings[outer]![inner]).toEqual({
          '2024-01-01': '500',
          '2024-01-08': '',
        })
        expect(defaults.overtimeIncludedEarnings[outer]!['Bonus']).toEqual({
          '2024-01-01': '20',
          '2024-01-08': '',
        })
      },
    )

    it.each(cases)(
      'overtime-excluded earnings: jobUuid "$outer" and name "$inner" become own keys without touching Object',
      ({ outer, inner }) => {
        const before = snapshotObjectPrototypes()

        const defaults = derive(
          [],
          [
            { jobUuid: outer, name: inner, amount: '25.00' },
            { jobUuid: outer, name: 'Cash Tips', amount: '3.50' },
          ],
          new Set(),
        )

        expect(snapshotObjectPrototypes()).toEqual(before)
        expect(Object.keys(defaults.overtimeExcludedEarnings)).toEqual([outer])
        expect(defaults.overtimeExcludedEarnings[outer]![inner]).toBe('25')
        expect(defaults.overtimeExcludedEarnings[outer]!['Cash Tips']).toBe('3.5')
      },
    )

    it('returns ordinary objects that react-hook-form clones, so edits never mutate the defaults and stay dirty-tracked', () => {
      const defaults = derive(
        [
          { jobUuid: '__proto__', name: 'Regular Hours', hours: '1' },
          { jobUuid: 'job-1', name: 'Regular Hours', hours: '40' },
        ],
        [],
        new Set(),
      )
      expect(Object.getPrototypeOf(defaults.hours)).toBe(Object.prototype)
      expect(Object.getPrototypeOf(defaults.hours['job-1'])).toBe(Object.prototype)

      const { result } = renderHook(() =>
        useForm<PayrollEditEmployeeFormData>({ defaultValues: defaults, values: defaults }),
      )
      act(() => {
        result.current.setValue('hours.job-1.Regular Hours.2024-01-01', '99', { shouldDirty: true })
      })

      expect(result.current.getValues('hours.job-1.Regular Hours.2024-01-01')).toBe('99')
      expect(defaults.hours['job-1']!['Regular Hours']!['2024-01-01']).toBe('40')
      expect(result.current.formState.dirtyFields.hours?.['job-1']).toBeDefined()
    })

    it('keeps ordinary job and compensation keys accumulating alongside hostile ones', () => {
      const defaults = derive(
        [
          { jobUuid: '__proto__', name: 'Regular Hours', hours: '1' },
          { jobUuid: 'job-1', name: 'Regular Hours', hours: '40' },
          { jobUuid: 'job-1', name: 'Overtime', hours: '5' },
        ],
        [],
        new Set(),
      )

      expect(Object.keys(defaults.hours).sort()).toEqual(['__proto__', 'job-1'])
      expect(Object.keys(defaults.hours['job-1']!)).toEqual(['Regular Hours', 'Overtime'])
    })
  })
})

describe('hasExistingOvertimeHours', () => {
  it('returns true when an Overtime line has non-zero hours', () => {
    expect(
      hasExistingOvertimeHours([
        { jobUuid: 'job-1', name: 'Regular Hours', hours: '40' },
        { jobUuid: 'job-1', name: 'Overtime', hours: '5' },
      ]),
    ).toBe(true)
  })

  it('returns true when a Double overtime line has non-zero hours', () => {
    expect(
      hasExistingOvertimeHours([{ jobUuid: 'job-1', name: 'Double overtime', hours: '2.5' }]),
    ).toBe(true)
  })

  it('returns false when Overtime/Double overtime lines are zero or absent', () => {
    expect(
      hasExistingOvertimeHours([
        { jobUuid: 'job-1', name: 'Regular Hours', hours: '40' },
        { jobUuid: 'job-1', name: 'Overtime', hours: '0' },
      ]),
    ).toBe(false)
    expect(hasExistingOvertimeHours(undefined)).toBe(false)
  })
})

describe('hasBreakdownsMatchingWorkweeks', () => {
  it('returns true when a line has breakdowns covering every workweek', () => {
    const hourlyCompensations: PayrollEmployeeCompensationsType['hourlyCompensations'] = [
      {
        jobUuid: 'job-1',
        name: 'Regular Hours',
        hours: '60',
        breakdowns: [
          { startDate: new RFCDate('2024-01-01'), endDate: new RFCDate('2024-01-07'), hours: '40' },
          { startDate: new RFCDate('2024-01-08'), endDate: new RFCDate('2024-01-14'), hours: '20' },
        ],
      },
    ]

    expect(hasBreakdownsMatchingWorkweeks(hourlyCompensations, [WEEK_ONE, WEEK_TWO])).toBe(true)
  })

  it('returns true when breakdowns line up with only some workweeks', () => {
    const hourlyCompensations: PayrollEmployeeCompensationsType['hourlyCompensations'] = [
      {
        jobUuid: 'job-1',
        name: 'Regular Hours',
        hours: '30',
        breakdowns: [
          { startDate: new RFCDate('2024-01-01'), endDate: new RFCDate('2024-01-07'), hours: '30' },
        ],
      },
    ]

    expect(hasBreakdownsMatchingWorkweeks(hourlyCompensations, [WEEK_ONE, WEEK_TWO])).toBe(true)
  })

  it('returns false when a breakdown start matches but its end does not line up', () => {
    const hourlyCompensations: PayrollEmployeeCompensationsType['hourlyCompensations'] = [
      {
        jobUuid: 'job-1',
        name: 'Regular Hours',
        hours: '60',
        breakdowns: [
          { startDate: new RFCDate('2024-01-01'), endDate: new RFCDate('2024-01-05'), hours: '40' },
          { startDate: new RFCDate('2024-01-08'), endDate: new RFCDate('2024-01-14'), hours: '20' },
        ],
      },
    ]

    expect(hasBreakdownsMatchingWorkweeks(hourlyCompensations, [WEEK_ONE, WEEK_TWO])).toBe(false)
  })

  it('returns false when no line carries breakdowns, or the list is absent', () => {
    expect(
      hasBreakdownsMatchingWorkweeks(
        [{ jobUuid: 'job-1', name: 'Regular Hours', hours: '60' }],
        [WEEK_ONE, WEEK_TWO],
      ),
    ).toBe(false)
    expect(
      hasBreakdownsMatchingWorkweeks(
        [{ jobUuid: 'job-1', name: 'Regular Hours', hours: '40.000', breakdowns: [] }],
        [WEEK_ONE, WEEK_TWO],
      ),
    ).toBe(false)
    expect(hasBreakdownsMatchingWorkweeks(undefined, [WEEK_ONE, WEEK_TWO])).toBe(false)
  })
})

describe('buildPayrollUpdateEmployeeCompensation', () => {
  const compensation: PayrollEmployeeCompensationsType = {
    employeeUuid: 'emp-1',
    version: 'comp-v1',
    hourlyCompensations: [{ jobUuid: 'job-1', name: 'Regular Hours', hours: '40' }],
    fixedCompensations: [],
    paidTimeOff: [],
    reimbursements: [],
  }

  it.each([PayrollCategory.Regular, PayrollCategory.Bonus])(
    'keeps array reimbursements and strips legacy entries for %s',
    payrollCategory => {
      const formData: PayrollEditEmployeeFormData = {
        ...emptyFormData,
        overtimeExcludedEarnings: { 'job-1': { Bonus: '20', rEiMbUrSeMeNt: '999' } },
        reimbursements: [
          { uuid: 'reimb-1', description: 'Travel', amount: '75.50', recurring: false },
          { uuid: 'reimb-2', description: 'Removed', amount: '0', recurring: false },
        ],
      }
      const result = buildPayrollUpdateEmployeeCompensation(
        formData,
        {
          ...compensation,
          excluded: true,
          reimbursements: [{ uuid: 'reimb-1', description: 'Travel', amount: '10.00' }],
        },
        [WEEK_ONE],
        payrollCategory,
        true,
        false,
      )
      expect(result).toMatchObject({
        excluded: true,
        fixedCompensations: [{ jobUuid: 'job-1', name: 'Bonus', amount: '20' }],
        reimbursements: [
          { uuid: 'reimb-1', description: 'Travel', amount: '75.50' },
          { uuid: 'reimb-2', description: 'Removed', amount: '0' },
        ],
      })
      expect(result.fixedCompensations).toHaveLength(1)
    },
  )

  it('sends totals without breakdowns for a single-workweek pay period', () => {
    const formData: PayrollEditEmployeeFormData = {
      ...emptyFormData,
      hours: { 'job-1': { 'Regular Hours': { '2024-01-01': '40' } } },
    }

    const result = buildPayrollUpdateEmployeeCompensation(
      formData,
      compensation,
      [WEEK_ONE],
      PayrollCategory.Regular,
      true,
      true,
    )

    expect(result.hourlyCompensations).toEqual([
      { jobUuid: 'job-1', name: 'Regular Hours', hours: '40' },
    ])
  })

  it('tiles every workweek with breakdowns once a split job is edited', () => {
    const formData: PayrollEditEmployeeFormData = {
      ...emptyFormData,
      hours: { 'job-1': { 'Regular Hours': { '2024-01-01': '40', '2024-01-08': '20' } } },
    }

    const result = buildPayrollUpdateEmployeeCompensation(
      formData,
      compensation,
      [WEEK_ONE, WEEK_TWO],
      PayrollCategory.Regular,
      true,
      true,
    )

    const line = result.hourlyCompensations![0]!
    expect(line.hours).toBe('60')
    expect(line.breakdowns).toHaveLength(2)
    expect(line.breakdowns!.map(breakdown => breakdown.startDate!.toString())).toEqual([
      '2024-01-01',
      '2024-01-08',
    ])
    expect(line.breakdowns!.map(breakdown => breakdown.hours)).toEqual(['40', '20'])
  })

  it('rounds a summed earning amount to cents instead of leaking float error', () => {
    const formData: PayrollEditEmployeeFormData = {
      ...emptyFormData,
      overtimeIncludedEarnings: {
        'job-1': { Bonus: { '2024-01-01': '0.1', '2024-01-08': '0.2' } },
      },
    }

    const result = buildPayrollUpdateEmployeeCompensation(
      formData,
      compensation,
      [WEEK_ONE, WEEK_TWO],
      PayrollCategory.Regular,
      true,
      true,
    )

    const bonus = result.fixedCompensations!.find(entry => entry.name === 'Bonus')!
    expect(bonus.amount).toBe('0.3')
  })

  it('sends nothing for an entirely blank split line, leaving it untouched', () => {
    const formData: PayrollEditEmployeeFormData = {
      ...emptyFormData,
      hours: { 'job-1': { 'Regular Hours': { '2024-01-01': '', '2024-01-08': '' } } },
    }

    const result = buildPayrollUpdateEmployeeCompensation(
      formData,
      compensation,
      [WEEK_ONE, WEEK_TWO],
      PayrollCategory.Regular,
      true,
      true,
    )

    // No breakdowns, no fabricated total -- the blank line is simply omitted.
    expect(result.hourlyCompensations).toEqual([])
  })

  it('sends breakdowns for a filled line and nothing for a blank sibling line in the same job', () => {
    const withOvertimeLine: PayrollEmployeeCompensationsType = {
      ...compensation,
      hourlyCompensations: [
        { jobUuid: 'job-1', name: 'Regular Hours', hours: '80' },
        { jobUuid: 'job-1', name: 'Overtime', hours: '0' },
      ],
    }
    const formData: PayrollEditEmployeeFormData = {
      ...emptyFormData,
      hours: {
        'job-1': {
          'Regular Hours': { '2024-01-01': '', '2024-01-08': '' },
          Overtime: { '2024-01-01': '5', '2024-01-08': '3' },
        },
      },
    }

    const result = buildPayrollUpdateEmployeeCompensation(
      formData,
      withOvertimeLine,
      [WEEK_ONE, WEEK_TWO],
      PayrollCategory.Regular,
      true,
      true,
    )

    // Only the filled line is sent, with breakdowns tiling every workweek. The
    // untouched Regular Hours line is omitted -- never fabricated as 0.
    expect(result.hourlyCompensations).toEqual([
      {
        jobUuid: 'job-1',
        name: 'Overtime',
        hours: '8',
        breakdowns: [
          { startDate: new RFCDate('2024-01-01'), endDate: new RFCDate('2024-01-07'), hours: '5' },
          { startDate: new RFCDate('2024-01-08'), endDate: new RFCDate('2024-01-14'), hours: '3' },
        ],
      },
    ])
  })

  it('sends the flat total with no breakdowns when overtime-eligible but withOvertime is off', () => {
    const formData: PayrollEditEmployeeFormData = {
      ...emptyFormData,
      hours: { 'job-1': { 'Regular Hours': { '2024-01-01': '55' } } },
    }

    const result = buildPayrollUpdateEmployeeCompensation(
      formData,
      compensation,
      [WEEK_ONE, WEEK_TWO],
      PayrollCategory.Regular,
      true,
      false,
    )

    expect(result.hourlyCompensations).toEqual([
      { jobUuid: 'job-1', name: 'Regular Hours', hours: '55' },
    ])
  })

  it('includes final-payout hours only for dismissal payrolls', () => {
    const formData: PayrollEditEmployeeFormData = {
      ...emptyFormData,
      timeOff: { Vacation: '8' },
      finalPayout: { Vacation: '4' },
    }

    const dismissal = buildPayrollUpdateEmployeeCompensation(
      formData,
      compensation,
      [WEEK_ONE],
      PayrollCategory.Dismissal,
      true,
      true,
    )
    const regular = buildPayrollUpdateEmployeeCompensation(
      formData,
      compensation,
      [WEEK_ONE],
      PayrollCategory.Regular,
      true,
      true,
    )

    expect(dismissal.paidTimeOff).toEqual([
      { name: 'Vacation', hours: '8', finalPayoutUnusedHoursInput: '4' },
    ])
    expect(regular.paidTimeOff).toEqual([{ name: 'Vacation', hours: '8' }])
  })
})

describe('zeroFillClearedWorkweekCells', () => {
  const JOB = 'job-1'

  it('coerces a split cell cleared from a loaded value to "0"', () => {
    const defaults: PayrollEditEmployeeFormData = {
      ...emptyFormData,
      hours: { [JOB]: { Overtime: { '2024-01-01': '10', '2024-01-08': '5' } } },
    }
    const current: PayrollEditEmployeeFormData = {
      ...emptyFormData,
      hours: { [JOB]: { Overtime: { '2024-01-01': '10', '2024-01-08': '' } } },
    }

    const result = zeroFillClearedWorkweekCells(current, defaults)

    expect(result.hours).toEqual({ [JOB]: { Overtime: { '2024-01-01': '10', '2024-01-08': '0' } } })
  })

  it('coerces a collapsed box cleared from a loaded value to "0"', () => {
    const defaults: PayrollEditEmployeeFormData = {
      ...emptyFormData,
      hours: { [JOB]: { 'Regular Hours': { '2024-01-01': '40' } } },
    }
    const current: PayrollEditEmployeeFormData = {
      ...emptyFormData,
      hours: { [JOB]: { 'Regular Hours': { '2024-01-01': '' } } },
    }

    expect(zeroFillClearedWorkweekCells(current, defaults).hours).toEqual({
      [JOB]: { 'Regular Hours': { '2024-01-01': '0' } },
    })
  })

  it('coerces every cell of a fully-cleared split row to "0"', () => {
    const defaults: PayrollEditEmployeeFormData = {
      ...emptyFormData,
      hours: { [JOB]: { Overtime: { '2024-01-01': '10', '2024-01-08': '5' } } },
    }
    const current: PayrollEditEmployeeFormData = {
      ...emptyFormData,
      hours: { [JOB]: { Overtime: { '2024-01-01': '', '2024-01-08': '' } } },
    }

    expect(zeroFillClearedWorkweekCells(current, defaults).hours).toEqual({
      [JOB]: { Overtime: { '2024-01-01': '0', '2024-01-08': '0' } },
    })
  })

  it('leaves a cell that was blank at load untouched', () => {
    const defaults: PayrollEditEmployeeFormData = {
      ...emptyFormData,
      hours: { [JOB]: { Overtime: { '2024-01-01': '10', '2024-01-08': '' } } },
    }
    const current: PayrollEditEmployeeFormData = {
      ...emptyFormData,
      hours: { [JOB]: { Overtime: { '2024-01-01': '10', '2024-01-08': '' } } },
    }

    expect(zeroFillClearedWorkweekCells(current, defaults)).toEqual({})
  })

  it('coerces cleared overtime-included earnings the same way', () => {
    const defaults: PayrollEditEmployeeFormData = {
      ...emptyFormData,
      overtimeIncludedEarnings: { [JOB]: { Bonus: { '2024-01-01': '100', '2024-01-08': '50' } } },
    }
    const current: PayrollEditEmployeeFormData = {
      ...emptyFormData,
      overtimeIncludedEarnings: { [JOB]: { Bonus: { '2024-01-01': '100', '2024-01-08': '' } } },
    }

    const result = zeroFillClearedWorkweekCells(current, defaults)

    expect(result.overtimeIncludedEarnings).toEqual({
      [JOB]: { Bonus: { '2024-01-01': '100', '2024-01-08': '0' } },
    })
    expect(result.hours).toBeUndefined()
  })
})
