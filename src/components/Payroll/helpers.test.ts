import { expect, describe, it, vi, beforeEach, afterEach } from 'vitest'
import {
  formatEmployeePayRate,
  getRegularHours,
  getTotalPtoHours,
  getAdditionalEarnings,
  getReimbursements,
  cleanupReimbursements,
  formatHoursDisplay,
  calculateGrossPay,
  getPayrollType,
  getPayrollTypeLabel,
  getAdditionalEarningsCompensations,
  canCancelPayroll,
  isOvertimeEligibleFlsaStatus,
  getPayPeriodOrCheckDateLabel,
  getMaxPayPeriodHours,
  getEntriesExceedingMaxPayPeriodHours,
  isWorkedHoursCompensationName,
} from './helpers'
import { formatPayPeriodRange, formatDateShortWithYear } from '@/helpers/dateFormatting'
import type { useDateFormatter } from '@/hooks/useDateFormatter'
import { PayrollCategory } from './payrollTypes'
import {
  type Employee,
  EmployeePaymentMethod1,
} from '@gusto/embedded-api/models/components/employee'
import {
  type Payroll,
  OffCycleReasonType,
} from '@gusto/embedded-api/models/components/unprocessedpayroll'
import type {
  PayrollShowEmployeeCompensations as EmployeeCompensations,
  PayrollShowPaidTimeOff,
} from '@gusto/embedded-api/models/components/unprocessedpayroll'
import { PaymentUnit } from '@gusto/embedded-api/models/components/compensation'
import { FlsaStatusType } from '@gusto/embedded-api/models/components/flsastatustype'
import type { PayrollFixedCompensationTypesType } from '@gusto/embedded-api/models/components/payrollfixedcompensationtypestype'
import { PayScheduleFrequency } from '@gusto/embedded-api/models/components/payschedulefrequency'
import type { PayScheduleShow as PayScheduleObject } from '@gusto/embedded-api/models/components/payschedulelistitem'
import { RFCDate } from '@gusto/embedded-api/types/rfcdate'
import { createCommonT } from '@/test/createCommonT'
import { Job } from '@gusto/embedded-api/models/components/job.js'
import {
  type FixedCompensations,
  type HourlyCompensations,
} from '@gusto/embedded-api/models/components/payrollemployeecompensationstype.js'

describe('Payroll helpers', () => {
  describe('formatEmployeePayRate', () => {
    const mockT = createCommonT({
      payRateFormats: {
        hourly: '{{amount}}/hr',
        weekly: '{{amount}}/yr',
        monthly: '{{amount}}/yr',
        yearly: '{{amount}}/yr',
        paycheck: '{{amount}}/paycheck',
      },
    })

    it('should return null when employee has no jobs', () => {
      const employee = {} as Employee
      expect(formatEmployeePayRate({ employee, t: mockT })).toBeNull()
    })

    it('should return null when job has no compensations', () => {
      const employee = {
        uuid: '123',
        firstName: 'Jane',
        lastName: 'Johnson',
        paymentMethod: EmployeePaymentMethod1.DirectDeposit,
        jobs: [{ uuid: '234', title: 'Test Job', primary: true, compensations: [] }],
      }
      expect(formatEmployeePayRate({ employee, t: mockT })).toBeNull()
    })

    it('should return "0" when rate is 0', () => {
      const employee = {
        uuid: '123',
        firstName: 'Jane',
        lastName: 'Johnson',
        paymentMethod: EmployeePaymentMethod1.DirectDeposit,
        jobs: [
          {
            primary: true,
            title: 'Test Job',
            compensations: [{ rate: '0', paymentUnit: PaymentUnit.Hour, uuid: '345' }],
            uuid: '234',
          },
        ],
      }
      expect(formatEmployeePayRate({ employee, t: mockT })).toBeNull()
    })

    it('should format hourly rate correctly', () => {
      const employee = {
        uuid: '123',
        firstName: 'Jane',
        lastName: 'Johnson',
        paymentMethod: EmployeePaymentMethod1.DirectDeposit,
        jobs: [
          {
            primary: true,
            title: 'Test Job',
            compensations: [{ rate: '25.50', paymentUnit: PaymentUnit.Hour, uuid: '345' }],
            uuid: '234',
          },
        ],
      }
      expect(formatEmployeePayRate({ employee, t: mockT })).toBe('$25.50/hr')
    })

    it('should use first job if no primary job found', () => {
      const employee = {
        uuid: '123',
        firstName: 'Jane',
        lastName: 'Johnson',
        paymentMethod: EmployeePaymentMethod1.DirectDeposit,
        jobs: [
          {
            primary: false,
            title: 'Test Job',
            compensations: [{ rate: '30.00', paymentUnit: PaymentUnit.Hour, uuid: '345' }],
            uuid: '234',
          },
        ],
      }
      expect(formatEmployeePayRate({ employee, t: mockT })).toBe('$30.00/hr')
    })

    it('should default to Hour payment unit', () => {
      const employee = {
        uuid: '123',
        firstName: 'Jane',
        lastName: 'Johnson',
        paymentMethod: EmployeePaymentMethod1.DirectDeposit,
        jobs: [
          {
            primary: true,
            title: 'Test Job',
            compensations: [{ rate: '20.00', paymentUnit: PaymentUnit.Hour, uuid: '345' }],
            uuid: '234',
          },
        ],
      }
      expect(formatEmployeePayRate({ employee, t: mockT })).toBe('$20.00/hr')
    })
  })

  describe('getRegularHours', () => {
    it('should return 0 when no hourly compensations', () => {
      const compensation = {} as EmployeeCompensations
      expect(getRegularHours(compensation)).toBe(0)
    })

    it('should sum regular hours correctly across multiple entries', () => {
      const compensation = {
        hourlyCompensations: [
          { name: 'Regular Hours', hours: '32.0' },
          { name: 'Overtime', hours: '8.0' },
          { name: 'Regular Hours', hours: '8.0' },
          { name: 'Holiday Pay', hours: '8.0' },
          { name: 'Regular Hours', hours: '4.0' },
        ],
      }

      expect(getRegularHours(compensation)).toBe(44)
    })

    it('should handle missing hours gracefully', () => {
      const compensation = {
        hourlyCompensations: [{ name: 'Regular Hours', hours: undefined }],
      }
      expect(getRegularHours(compensation)).toBe(0)
    })
  })

  describe('getTotalPtoHours', () => {
    it('uses the API hours without adding approved requests a second time', () => {
      expect(
        getTotalPtoHours({
          paidTimeOff: [
            { name: 'Vacation', hours: '2.5', approvedRequestHours: '8.5' },
            { name: 'Sick', hours: '0', approvedRequestHours: '4' },
          ],
        }),
      ).toBe(2.5)
    })

    it('should return 0 when no paid time off', () => {
      const compensation = {}
      expect(getTotalPtoHours(compensation)).toBe(0)
    })

    it('should sum all PTO hours correctly', () => {
      const compensation = {
        paidTimeOff: [
          { name: 'Vacation', hours: '8.0' },
          { name: 'Sick', hours: '4.0' },
        ],
      }
      expect(getTotalPtoHours(compensation)).toBe(12)
    })

    it('should handle missing hours gracefully', () => {
      const compensation = {
        paidTimeOff: [
          { name: 'Vacation', hours: undefined },
          { name: 'Sick', hours: '2.0' },
        ],
      }
      expect(getTotalPtoHours(compensation)).toBe(2)
    })
  })

  describe('getAdditionalEarnings', () => {
    it('should return 0 when no fixed compensations', () => {
      const compensation = {}
      expect(getAdditionalEarnings(compensation)).toBe(0)
    })

    it('should exclude reimbursements and minimum wage adjustment', () => {
      const compensation = {
        fixedCompensations: [
          { name: 'Bonus', amount: '500.00' },
          { name: 'Reimbursement', amount: '100.00' },
          { name: 'Minimum Wage Adjustment', amount: '50.00' },
        ],
      }
      expect(getAdditionalEarnings(compensation)).toBe(500)
    })

    it('should only include positive amounts', () => {
      const compensation = {
        fixedCompensations: [
          { name: 'Bonus', amount: '500.00' },
          { name: 'Deduction', amount: '-100.00' },
        ],
      }
      expect(getAdditionalEarnings(compensation)).toBe(500)
    })

    it('should handle case-insensitive name matching', () => {
      const compensation = {
        fixedCompensations: [
          { name: 'REIMBURSEMENT', amount: '100.00' },
          { name: 'Bonus', amount: '200.00' },
        ],
      } as EmployeeCompensations
      expect(getAdditionalEarnings(compensation)).toBe(200)
    })
  })

  describe('getReimbursements', () => {
    it('should return 0 when no fixed compensations or reimbursements', () => {
      const compensation = {} as EmployeeCompensations
      expect(getReimbursements(compensation)).toBe(0)
    })

    it('should sum the reimbursements[] array when present', () => {
      const compensation = {
        reimbursements: [
          { description: 'Travel', amount: '50.00' },
          { description: null, amount: '25.50' },
          { description: 'Meals', amount: '10.00' },
        ],
      } as EmployeeCompensations
      expect(getReimbursements(compensation)).toBe(85.5)
    })

    it('should prefer reimbursements[] over legacy fixed_compensations when both exist', () => {
      const compensation = {
        reimbursements: [{ description: 'Travel', amount: '75.00' }],
        fixedCompensations: [{ name: 'Reimbursement', amount: '999.00' }],
      } as EmployeeCompensations
      expect(getReimbursements(compensation)).toBe(75)
    })

    it('should fall back to legacy fixed_compensations when reimbursements[] is absent', () => {
      const compensation = {
        fixedCompensations: [
          { name: 'Bonus', amount: '500.00' },
          { name: 'Reimbursement', amount: '100.00' },
        ],
      } as EmployeeCompensations
      expect(getReimbursements(compensation)).toBe(100)
    })

    it('should fall back to legacy fixed_compensations when reimbursements[] is empty', () => {
      const compensation = {
        reimbursements: [],
        fixedCompensations: [{ name: 'Reimbursement', amount: '40.00' }],
      } as EmployeeCompensations
      expect(getReimbursements(compensation)).toBe(40)
    })

    it('should handle case-insensitive name matching on legacy lookup', () => {
      const compensation = {
        fixedCompensations: [{ name: 'REIMBURSEMENT', amount: '75.50' }],
      } as EmployeeCompensations
      expect(getReimbursements(compensation)).toBe(75.5)
    })

    it('should return 0 when no reimbursement found in legacy lookup', () => {
      const compensation = {
        fixedCompensations: [{ name: 'Bonus', amount: '500.00' }],
      } as EmployeeCompensations
      expect(getReimbursements(compensation)).toBe(0)
    })

    it('should handle missing amount gracefully on legacy lookup', () => {
      const compensation = {
        fixedCompensations: [{ name: 'Reimbursement', amount: undefined }],
      } as EmployeeCompensations
      expect(getReimbursements(compensation)).toBe(0)
    })
  })

  describe('formatHoursDisplay', () => {
    it('should format whole numbers with trailing .0', () => {
      expect(formatHoursDisplay(40)).toBe('40.0')
      expect(formatHoursDisplay(0)).toBe('0.0')
    })

    it('should preserve numbers with 1-2 decimal places', () => {
      expect(formatHoursDisplay(40.2)).toBe('40.2')
      expect(formatHoursDisplay(30.75)).toBe('30.75')
    })

    it('should round numbers with 3+ decimal places', () => {
      expect(formatHoursDisplay(30.756)).toBe('30.76') // rounds up
      expect(formatHoursDisplay(30.754)).toBe('30.75') // rounds down
      expect(formatHoursDisplay(40.999)).toBe('41.0') // rounds to whole number
    })

    it('should handle negative numbers', () => {
      expect(formatHoursDisplay(-40)).toBe('-40.0')
      expect(formatHoursDisplay(-30.756)).toBe('-30.76')
    })
  })
  describe('calculateGrossPay', () => {
    const compensationEffectiveDate = '2024-01-15'
    const jobUuid = 'job-123'
    const employeeUuid = 'employee-123'

    const createEmployee = (jobs: Job[]): Employee => ({
      uuid: employeeUuid,
      firstName: 'John',
      lastName: 'Doe',
      paymentMethod: EmployeePaymentMethod1.DirectDeposit,
      jobs,
    })

    const createPaySchedule = (
      frequency: PayScheduleFrequency = PayScheduleFrequency.EveryWeek,
    ): PayScheduleObject => ({
      uuid: 'pay-schedule-123',
      frequency,
      anchorPayDate: new RFCDate('2022-01-01'),
      anchorEndOfPayPeriod: new RFCDate('2022-01-07'),
      version: '2024-04-01',
    })

    const createEmployeeCompensation = (
      hourlyCompensations: HourlyCompensations[] = [],
      fixedCompensations: FixedCompensations[] = [],
      paidTimeOff: PayrollShowPaidTimeOff[] = [],
      excluded: boolean = false,
    ): EmployeeCompensations => ({
      employeeUuid,
      hourlyCompensations,
      fixedCompensations,
      paidTimeOff,
      excluded,
    })

    describe('when employee is hourly (non-exempt)', () => {
      const flsaStatus = FlsaStatusType.Nonexempt
      const jobs: Job[] = [
        {
          uuid: jobUuid,
          title: 'Test Job',
          primary: true,
          compensations: [
            {
              rate: '100.00',
              uuid: 'compensation-123',
              paymentUnit: PaymentUnit.Hour,
              flsaStatus,
              effectiveDate: '2022-01-01',
            },
          ],
        },
      ]

      it('calculates total pay correctly', () => {
        const employee = createEmployee(jobs)
        const paySchedule = createPaySchedule()
        const compensation = createEmployeeCompensation(
          [
            { name: 'Regular Hours', jobUuid, compensationMultiplier: 1.0, hours: '32.0' },
            { name: 'Overtime', jobUuid, compensationMultiplier: 1.5, hours: '5.0' },
            { name: 'Double Overtime', jobUuid, compensationMultiplier: 2.0, hours: '3.0' },
          ],
          [
            { name: 'Cash Tips', amount: '333.33' },
            { name: 'Reimbursement', amount: '100.00' },
          ],
          [
            { name: 'Sick', hours: '0' },
            { name: 'Vacation', hours: '8.0' },
          ],
        )

        const result = calculateGrossPay(
          compensation,
          employee,
          compensationEffectiveDate,
          paySchedule,
        )
        expect(result).toBe(5683.33)
      })

      it('calculates total pay correctly for off-cycle payroll', () => {
        const employee = createEmployee(jobs)
        const paySchedule = createPaySchedule()
        const compensation = createEmployeeCompensation(
          [
            { name: 'Regular Hours', jobUuid, compensationMultiplier: 1.0, hours: '32.0' },
            { name: 'Overtime', jobUuid, compensationMultiplier: 1.5, hours: '5.0' },
            { name: 'Double Overtime', jobUuid, compensationMultiplier: 2.0, hours: '3.0' },
          ],
          [
            { name: 'Cash Tips', amount: '333.33' },
            { name: 'Reimbursement', amount: '100.00' },
          ],
          [
            { name: 'Sick', hours: '0' },
            { name: 'Vacation', hours: '8.0' },
          ],
        )

        const result = calculateGrossPay(
          compensation,
          employee,
          compensationEffectiveDate,
          paySchedule,
          PayrollCategory.Bonus,
        )
        expect(result).toBe(5683.33)
      })

      describe('when employee has multiple jobs', () => {
        const secondJobUuid = 'job-456'
        const jobs: Job[] = [
          {
            uuid: jobUuid,
            title: 'Primary Job',
            primary: true,
            compensations: [
              {
                rate: '100.00',
                uuid: 'compensation-123',
                paymentUnit: PaymentUnit.Hour,
                flsaStatus,
                effectiveDate: '2022-01-01',
              },
            ],
          },
          {
            uuid: secondJobUuid,
            title: 'Secondary Job',
            primary: false,
            compensations: [
              {
                rate: '9.00',
                uuid: 'compensation-456',
                paymentUnit: PaymentUnit.Hour,
                flsaStatus,
                effectiveDate: '2022-01-01',
              },
            ],
          },
        ]

        it('calculates total pay for multiple jobs', () => {
          const employee = createEmployee(jobs)
          const paySchedule = createPaySchedule()
          const compensation = createEmployeeCompensation(
            [
              { name: 'Regular Hours', jobUuid, compensationMultiplier: 1.0, hours: '32.0' },
              { name: 'Overtime', jobUuid, compensationMultiplier: 1.5, hours: '5.0' },
              { name: 'Double Overtime', jobUuid, compensationMultiplier: 2.0, hours: '3.0' },
              {
                name: 'Regular Hours',
                jobUuid: secondJobUuid,
                compensationMultiplier: 1.0,
                hours: '7.0',
              },
              {
                name: 'Overtime',
                jobUuid: secondJobUuid,
                compensationMultiplier: 1.5,
                hours: '8.0',
              },
              {
                name: 'Double Overtime',
                jobUuid: secondJobUuid,
                compensationMultiplier: 2.0,
                hours: '1.0',
              },
            ],
            [{ name: 'Cash Tips', amount: '333.33' }],
            [
              { name: 'Sick', hours: '0' },
              { name: 'Vacation', hours: '8.0' },
            ],
          )

          const result = calculateGrossPay(
            compensation,
            employee,
            compensationEffectiveDate,
            paySchedule,
          )
          // Expected: regular + weighted_rate * ot_hours + pto + cash tips
          // 4144 + 74 * (5 * 0.5 + 3 + 8 * 0.5 + 1) + 800 + 333.33
          expect(result).toBe(4144 + 74 * (5 * 0.5 + 3 + 8 * 0.5 + 1) + 800 + 333.33)
        })

        it('returns zero when all hours and compensations are zero', () => {
          const employee = createEmployee(jobs)
          const paySchedule = createPaySchedule()
          const compensation = createEmployeeCompensation(
            [
              { name: 'Regular Hours', jobUuid, compensationMultiplier: 1.0, hours: '0.0' },
              { name: 'Overtime', jobUuid, compensationMultiplier: 1.5, hours: '0.0' },
              { name: 'Double Overtime', jobUuid, compensationMultiplier: 2.0, hours: '0.0' },
              {
                name: 'Regular Hours',
                jobUuid: secondJobUuid,
                compensationMultiplier: 1.0,
                hours: '0.0',
              },
              {
                name: 'Overtime',
                jobUuid: secondJobUuid,
                compensationMultiplier: 1.5,
                hours: '0.0',
              },
              {
                name: 'Double Overtime',
                jobUuid: secondJobUuid,
                compensationMultiplier: 2.0,
                hours: '0.0',
              },
            ],
            [
              { name: 'Bonus', amount: '0.0' },
              { name: 'Reimbursement', amount: '0.0' },
            ],
            [],
          )

          const result = calculateGrossPay(
            compensation,
            employee,
            compensationEffectiveDate,
            paySchedule,
          )
          expect(result).toBe(0)
        })
      })

      describe('when employee is adjusted for minimum wage', () => {
        const jobs: Job[] = [
          {
            uuid: jobUuid,
            title: 'Minimum Wage Job',
            primary: true,
            compensations: [
              {
                rate: '5.0',
                uuid: 'compensation-123',
                paymentUnit: PaymentUnit.Hour,
                flsaStatus,
                effectiveDate: '2022-01-01',
                adjustForMinimumWage: true,
                minimumWages: [{ wage: '15.0', effectiveDate: '2022-01-01' }],
              },
            ],
          },
        ]

        it('calculates minimum wage adjustment when tips are higher than minimum wage', () => {
          const employee = createEmployee(jobs)
          const paySchedule = createPaySchedule()
          const compensation = createEmployeeCompensation(
            [
              { name: 'Regular Hours', jobUuid, compensationMultiplier: 1.0, hours: '40.0' },
              { name: 'Overtime', jobUuid, compensationMultiplier: 1.5, hours: '4.0' },
              { name: 'Double Overtime', jobUuid, compensationMultiplier: 2.0, hours: '0.0' },
            ],
            [
              { name: 'Cash Tips', amount: '535.33' },
              { name: 'Reimbursement', amount: '0.0' },
            ],
            [
              { name: 'Sick', hours: '0' },
              { name: 'Vacation', hours: '8.0' },
            ],
          )

          const result = calculateGrossPay(
            compensation,
            employee,
            compensationEffectiveDate,
            paySchedule,
          )
          // regular + OT + pto + cash tips + minimum wage adjustment
          // 200.0 + 30.0 + 40.0 + 535.33 + 0 = 805.33
          expect(result).toBe(805.33)
        })

        it('calculates minimum wage adjustment when tips are lower than minimum wage', () => {
          const employee = createEmployee(jobs)
          const paySchedule = createPaySchedule()
          const compensation = createEmployeeCompensation(
            [
              { name: 'Regular Hours', jobUuid, compensationMultiplier: 1.0, hours: '40.0' },
              { name: 'Overtime', jobUuid, compensationMultiplier: 1.5, hours: '4.0' },
              { name: 'Double Overtime', jobUuid, compensationMultiplier: 2.0, hours: '0.0' },
            ],
            [
              { name: 'Cash Tips', amount: '25.50' },
              { name: 'Reimbursement', amount: '0.0' },
            ],
            [
              { name: 'Sick', hours: '0' },
              { name: 'Vacation', hours: '8.0' },
            ],
          )

          const result = calculateGrossPay(
            compensation,
            employee,
            compensationEffectiveDate,
            paySchedule,
          )
          // regular + OT + pto + cash tips + minimum wage adjustment
          // 200.0 + 30.0 + 40.0 + 25.50 + (10.0 * 44 - 25.50) = 710.00
          expect(result).toBe(710.0)
        })
      })
    })

    describe('when employee is salaried (exempt)', () => {
      const flsaStatus = FlsaStatusType.Exempt
      const jobs: Job[] = [
        {
          uuid: jobUuid,
          title: 'Salaried Position',
          primary: true,
          compensations: [
            {
              rate: '100.00',
              uuid: 'compensation-123',
              paymentUnit: PaymentUnit.Hour,
              flsaStatus,
              effectiveDate: '2022-01-01',
            },
          ],
        },
      ]

      it('calculates total pay when regular hours match pay period total', () => {
        const employee = createEmployee(jobs)
        const paySchedule = createPaySchedule()
        const compensation = createEmployeeCompensation(
          [{ name: 'Regular Hours', jobUuid, compensationMultiplier: 1.0, hours: '40' }],
          [{ name: 'Cash Tips', amount: '333.33' }],
          [
            { name: 'Sick', hours: '0' },
            { name: 'Vacation', hours: '8.0' },
          ],
        )

        const result = calculateGrossPay(
          compensation,
          employee,
          compensationEffectiveDate,
          paySchedule,
        )
        expect(result).toBe(4000.0 + 333.33)
      })

      it('pays PTO hours on top of pro-rated salary when regular hours differ', () => {
        const employee = createEmployee(jobs)
        const paySchedule = createPaySchedule()
        const compensation = createEmployeeCompensation(
          [{ name: 'Regular Hours', jobUuid, compensationMultiplier: 1.0, hours: '30' }],
          [{ name: 'Cash Tips', amount: '333.33' }],
          [
            { name: 'Sick', hours: '0' },
            { name: 'Vacation', hours: '8.0' },
          ],
        )

        const result = calculateGrossPay(
          compensation,
          employee,
          compensationEffectiveDate,
          paySchedule,
        )
        expect(result).toBe(3000.0 + 333.33 + 8 * 100)
      })

      it('pays PTO hours on top of pro-rated salary for off-cycle payroll', () => {
        const employee = createEmployee(jobs)
        const paySchedule = createPaySchedule()
        const compensation = createEmployeeCompensation(
          [{ name: 'Regular Hours', jobUuid, compensationMultiplier: 1.0, hours: '40' }],
          [{ name: 'Cash Tips', amount: '333.33' }],
          [
            { name: 'Sick', hours: '0' },
            { name: 'Vacation', hours: '8.0' },
          ],
        )

        const result = calculateGrossPay(
          compensation,
          employee,
          compensationEffectiveDate,
          paySchedule,
          PayrollCategory.Bonus,
        )
        expect(result).toBe(4000.0 + 333.33 + 8 * 100)
      })

      describe('when there are multiple effective dated compensations', () => {
        const oneDayAgo = '2024-01-14'
        const sixtyDaysAgo = '2023-11-16'
        const oneYearAgo = '2023-01-15'

        const jobs: Job[] = [
          {
            uuid: jobUuid,
            title: 'Multi-Compensation Job',
            primary: true,
            compensations: [
              {
                rate: '60.00',
                uuid: 'compensation-123',
                paymentUnit: PaymentUnit.Hour,
                flsaStatus,
                effectiveDate: oneYearAgo,
              },
              {
                rate: '80.00',
                uuid: 'compensation-123',
                paymentUnit: PaymentUnit.Hour,
                flsaStatus,
                effectiveDate: sixtyDaysAgo,
              },
              {
                rate: '100.00',
                uuid: 'compensation-123',
                paymentUnit: PaymentUnit.Hour,
                flsaStatus,
                effectiveDate: oneDayAgo,
              },
            ],
          },
        ]

        it('calculates based on today by default', () => {
          const employee = createEmployee(jobs)
          const paySchedule = createPaySchedule()
          const compensation = createEmployeeCompensation(
            [{ name: 'Regular Hours', jobUuid, compensationMultiplier: 1.0, hours: '40' }],
            [{ name: 'Cash Tips', amount: '333.33' }],
          )

          const result = calculateGrossPay(
            compensation,
            employee,
            compensationEffectiveDate,
            paySchedule,
          )
          expect(result).toBe(40 * 100 + 333.33)
        })

        it('uses appropriate compensation for 1 day ago', () => {
          const employee = createEmployee(jobs)
          const paySchedule = createPaySchedule()
          const compensation = createEmployeeCompensation(
            [{ name: 'Regular Hours', jobUuid, compensationMultiplier: 1.0, hours: '40' }],
            [{ name: 'Cash Tips', amount: '333.33' }],
          )

          const result = calculateGrossPay(compensation, employee, oneDayAgo, paySchedule)
          expect(result).toBe(40 * 100 + 333.33)
        })

        it('uses appropriate compensation for 7 days ago', () => {
          const employee = createEmployee(jobs)
          const paySchedule = createPaySchedule()
          const compensation = createEmployeeCompensation(
            [{ name: 'Regular Hours', jobUuid, compensationMultiplier: 1.0, hours: '40' }],
            [{ name: 'Cash Tips', amount: '333.33' }],
          )

          const sevenDaysAgo = '2024-01-08'
          const result = calculateGrossPay(compensation, employee, sevenDaysAgo, paySchedule)
          expect(result).toBe(40 * 80 + 333.33)
        })

        it('uses earliest compensation when date is prior to earliest effective date', () => {
          const employee = createEmployee(jobs)
          const paySchedule = createPaySchedule()
          const compensation = createEmployeeCompensation(
            [{ name: 'Regular Hours', jobUuid, compensationMultiplier: 1.0, hours: '40' }],
            [{ name: 'Cash Tips', amount: '333.33' }],
          )

          const fourHundredDaysAgo = '2022-12-11'
          const result = calculateGrossPay(compensation, employee, fourHundredDaysAgo, paySchedule)
          expect(result).toBe(40 * 60 + 333.33)
        })
      })
    })

    describe('when employee is owner', () => {
      const jobs: Job[] = [
        {
          uuid: jobUuid,
          title: 'Owner',
          primary: true,
          compensations: [
            {
              rate: '1000.00',
              uuid: 'compensation-123',
              paymentUnit: PaymentUnit.Paycheck,
              flsaStatus: FlsaStatusType.Owner,
              effectiveDate: '2022-01-01',
            },
          ],
        },
      ]

      it('returns total pay without using rate in compensation', () => {
        const employee = createEmployee(jobs)
        const paySchedule = createPaySchedule()
        const compensation = createEmployeeCompensation(
          [],
          [
            { name: 'Reimbursement', amount: '101.01' },
            { name: "Owner's Draw", amount: '1010.10' },
          ],
        )

        const result = calculateGrossPay(
          compensation,
          employee,
          compensationEffectiveDate,
          paySchedule,
        )
        expect(result).toBe(1010.1)
      })
    })

    describe('when employee is excluded', () => {
      it('returns 0', () => {
        const jobs: Job[] = [
          {
            uuid: jobUuid,
            title: 'Salaried Nonexempt',
            primary: true,
            compensations: [
              {
                rate: '100.00',
                uuid: 'compensation-123',
                paymentUnit: PaymentUnit.Hour,
                flsaStatus: FlsaStatusType.SalariedNonexempt,
                effectiveDate: '2022-01-01',
              },
            ],
          },
        ]

        const employee = createEmployee(jobs)
        const paySchedule = createPaySchedule()
        const compensation = createEmployeeCompensation(
          [],
          [
            { name: 'Reimbursement', amount: '101.01' },
            { name: "Owner's Draw", amount: '1010.10' },
          ],
          [],
          true,
        )

        const result = calculateGrossPay(
          compensation,
          employee,
          compensationEffectiveDate,
          paySchedule,
        )
        expect(result).toBe(0)
      })
    })

    describe('edge cases', () => {
      it('returns 0 when employee has no jobs', () => {
        const employee = createEmployee([])
        const paySchedule = createPaySchedule()
        const compensation = createEmployeeCompensation()

        const result = calculateGrossPay(
          compensation,
          employee,
          compensationEffectiveDate,
          paySchedule,
        )
        expect(result).toBe(0)
      })

      it('returns 0 when job has no compensations', () => {
        const jobs: Job[] = [
          {
            uuid: jobUuid,
            title: 'Empty Job',
            primary: true,
            compensations: [],
          },
        ]

        const employee = createEmployee(jobs)
        const paySchedule = createPaySchedule()
        const compensation = createEmployeeCompensation()

        const result = calculateGrossPay(
          compensation,
          employee,
          compensationEffectiveDate,
          paySchedule,
        )
        expect(result).toBe(0)
      })

      it('returns 0 when no effective compensation found', () => {
        const jobs: Job[] = [
          {
            uuid: jobUuid,
            title: 'Future Compensation Job',
            primary: true,
            compensations: [
              {
                rate: '100.00',
                uuid: 'compensation-123',
                paymentUnit: PaymentUnit.Hour,
                flsaStatus: FlsaStatusType.Nonexempt,
                effectiveDate: '2025-01-01', // Future date
              },
            ],
          },
        ]

        const employee = createEmployee(jobs)
        const paySchedule = createPaySchedule()
        const compensation = createEmployeeCompensation()

        const result = calculateGrossPay(
          compensation,
          employee,
          compensationEffectiveDate,
          paySchedule,
        )
        expect(result).toBe(0)
      })
    })
  })

  describe('getPayrollType', () => {
    it('returns External when payroll is external', () => {
      const payroll = { external: true, offCycle: false }
      expect(getPayrollType(payroll)).toBe('External')
    })

    it('returns Off-Cycle when payroll is off-cycle but not external', () => {
      const payroll = { external: false, offCycle: true }
      expect(getPayrollType(payroll)).toBe('Off-Cycle')
    })

    it('returns Regular when payroll is neither external nor off-cycle', () => {
      const payroll = { external: false, offCycle: false }
      expect(getPayrollType(payroll)).toBe('Regular')
    })

    it('returns External when both external and off-cycle are true (external takes precedence)', () => {
      const payroll = { external: true, offCycle: true }
      expect(getPayrollType(payroll)).toBe('External')
    })

    it('returns Regular when properties are undefined', () => {
      const payroll = {}
      expect(getPayrollType(payroll)).toBe('Regular')
    })
  })

  describe('getPayrollTypeLabel', () => {
    it('returns External when payroll is external', () => {
      const payroll = { external: true, offCycle: false }
      expect(getPayrollTypeLabel(payroll)).toBe('External')
    })

    it('returns the offCycleReason when payroll is off-cycle with a short reason', () => {
      const payroll = { external: false, offCycle: true, offCycleReason: 'Bonus' }
      expect(getPayrollTypeLabel(payroll)).toBe('Bonus')
    })

    it('returns Transition for transition payrolls', () => {
      const payroll = {
        external: false,
        offCycle: true,
        offCycleReason: 'Transition from old pay schedule',
      }
      expect(getPayrollTypeLabel(payroll)).toBe('Transition')
    })

    it('returns Dismissal for dismissed employee payrolls', () => {
      const payroll = { external: false, offCycle: true, offCycleReason: 'Dismissed employee' }
      expect(getPayrollTypeLabel(payroll)).toBe('Dismissal')
    })

    it('returns Correction for correction payrolls', () => {
      const payroll = { external: false, offCycle: true, offCycleReason: 'Correction' }
      expect(getPayrollTypeLabel(payroll)).toBe('Correction')
    })

    it('returns Off-Cycle when payroll is off-cycle without a reason', () => {
      const payroll = { external: false, offCycle: true, offCycleReason: null }
      expect(getPayrollTypeLabel(payroll)).toBe('Off-Cycle')
    })

    it('returns Off-Cycle when payroll is off-cycle with undefined reason', () => {
      const payroll = { external: false, offCycle: true }
      expect(getPayrollTypeLabel(payroll)).toBe('Off-Cycle')
    })

    it('returns Regular when payroll is neither external nor off-cycle', () => {
      const payroll = { external: false, offCycle: false }
      expect(getPayrollTypeLabel(payroll)).toBe('Regular')
    })

    it('returns External when both external and off-cycle are true (external takes precedence)', () => {
      const payroll = { external: true, offCycle: true, offCycleReason: 'Bonus' }
      expect(getPayrollTypeLabel(payroll)).toBe('External')
    })

    it('returns Regular when properties are undefined', () => {
      const payroll = {}
      expect(getPayrollTypeLabel(payroll)).toBe('Regular')
    })

    it('returns friendly labels for all off-cycle reason types', () => {
      const reasonToLabel: Record<string, string> = {
        Bonus: 'Bonus',
        Correction: 'Correction',
        'Transition from old pay schedule': 'Transition',
        'Dismissed employee': 'Dismissal',
        'Hired employee': 'New Hire',
        'Benefit reversal': 'Benefit Reversal',
        'Wage correction': 'Wage Correction',
        'Tax reconciliation': 'Tax Reconciliation',
        Reversal: 'Reversal',
        'Disability insurance distribution': 'Disability Insurance',
      }

      for (const [reason, expectedLabel] of Object.entries(reasonToLabel)) {
        const payroll = { offCycle: true, offCycleReason: reason }
        expect(getPayrollTypeLabel(payroll)).toBe(expectedLabel)
      }
    })
  })

  describe('getPayPeriodOrCheckDateLabel', () => {
    const dateFormatter = {
      formatPayPeriodRange: (start?: string | Date | null, end?: string | Date | null) =>
        formatPayPeriodRange(start, end),
      formatShortWithYear: (date?: string | Date | null) => formatDateShortWithYear(date),
    } as unknown as ReturnType<typeof useDateFormatter>

    it('returns the formatted pay-period range when both dates are present', () => {
      const payroll = { payPeriod: { startDate: '2025-01-01', endDate: '2025-01-15' } }
      expect(getPayPeriodOrCheckDateLabel(payroll, dateFormatter)).toBe(
        formatPayPeriodRange('2025-01-01', '2025-01-15'),
      )
    })

    it('falls back to the formatted check date when the pay period is null', () => {
      const payroll = {
        payPeriod: { startDate: null, endDate: null },
        checkDate: '2026-09-30',
      }
      expect(getPayPeriodOrCheckDateLabel(payroll, dateFormatter)).toBe(
        formatDateShortWithYear('2026-09-30'),
      )
    })

    it('falls back to the formatted check date when the pay period is missing entirely', () => {
      const payroll = { checkDate: '2026-09-30' }
      expect(getPayPeriodOrCheckDateLabel(payroll, dateFormatter)).toBe(
        formatDateShortWithYear('2026-09-30'),
      )
    })

    it('falls back to the formatted check date when only one pay-period date is present', () => {
      const payroll = {
        payPeriod: { startDate: '2025-01-01', endDate: null },
        checkDate: '2026-09-30',
      }
      expect(getPayPeriodOrCheckDateLabel(payroll, dateFormatter)).toBe(
        formatDateShortWithYear('2026-09-30'),
      )
    })
  })

  describe('getAdditionalEarningsCompensations', () => {
    const primaryJobUuid = 'job-123'
    const fixedCompensationTypes: PayrollFixedCompensationTypesType[] = [
      { name: 'Bonus' },
      { name: 'Commission' },
      { name: 'Paycheck Tips' },
      { name: 'Cash Tips' },
      { name: 'Correction Payment' },
      { name: 'Reimbursement' },
    ]

    it('returns existing compensations filtered and sorted when employee is owner', () => {
      const existingFixedCompensations = [
        { name: 'Bonus', amount: '100.00', jobUuid: primaryJobUuid },
        { name: 'Reimbursement', amount: '50.00', jobUuid: primaryJobUuid },
        { name: 'Commission', amount: '200.00', jobUuid: primaryJobUuid },
      ]

      const result = getAdditionalEarningsCompensations({
        flsaStatus: FlsaStatusType.Owner,
        existingFixedCompensations,
        primaryJobUuid,
        fixedCompensationTypes,
        excludedTypes: ['Reimbursement', "Owner's Draw", 'Minimum Wage Adjustment'],
      })

      expect(result).toEqual([
        { name: 'Bonus', amount: '100.00', jobUuid: primaryJobUuid },
        { name: 'Commission', amount: '200.00', jobUuid: primaryJobUuid },
      ])
    })

    it('returns existing compensations when no primary job UUID', () => {
      const existingFixedCompensations = [
        { name: 'Bonus', amount: '100.00', jobUuid: primaryJobUuid },
        { name: 'Commission', amount: '200.00', jobUuid: primaryJobUuid },
      ]

      const result = getAdditionalEarningsCompensations({
        flsaStatus: FlsaStatusType.Nonexempt,
        existingFixedCompensations,
        primaryJobUuid: undefined,
        fixedCompensationTypes,
        excludedTypes: ['Reimbursement'],
      })

      expect(result).toEqual([
        { name: 'Bonus', amount: '100.00', jobUuid: primaryJobUuid },
        { name: 'Commission', amount: '200.00', jobUuid: primaryJobUuid },
      ])
    })

    it('returns existing compensations when no fixed compensation types', () => {
      const existingFixedCompensations = [
        { name: 'Bonus', amount: '100.00', jobUuid: primaryJobUuid },
      ]

      const result = getAdditionalEarningsCompensations({
        flsaStatus: FlsaStatusType.Nonexempt,
        existingFixedCompensations,
        primaryJobUuid,
        fixedCompensationTypes: [],
        excludedTypes: ['Reimbursement'],
      })

      expect(result).toEqual([{ name: 'Bonus', amount: '100.00', jobUuid: primaryJobUuid }])
    })

    it('creates missing compensations for non-owner employees', () => {
      const existingFixedCompensations = [
        { name: 'Bonus', amount: '100.00', jobUuid: primaryJobUuid },
      ]

      const result = getAdditionalEarningsCompensations({
        flsaStatus: FlsaStatusType.Nonexempt,
        existingFixedCompensations,
        primaryJobUuid,
        fixedCompensationTypes,
        excludedTypes: ['Reimbursement', "Owner's Draw", 'Minimum Wage Adjustment'],
      })

      expect(result).toEqual([
        { name: 'Bonus', amount: '100.00', jobUuid: primaryJobUuid },
        { name: 'Cash Tips', amount: '0.00', jobUuid: primaryJobUuid },
        { name: 'Commission', amount: '0.00', jobUuid: primaryJobUuid },
        { name: 'Correction Payment', amount: '0.00', jobUuid: primaryJobUuid },
        { name: 'Paycheck Tips', amount: '0.00', jobUuid: primaryJobUuid },
      ])
    })

    it('filters out excluded types and sorts results', () => {
      const existingFixedCompensations = [
        { name: 'Commission', amount: '200.00', jobUuid: primaryJobUuid },
        { name: 'Reimbursement', amount: '50.00', jobUuid: primaryJobUuid },
        { name: 'Bonus', amount: '100.00', jobUuid: primaryJobUuid },
        { name: "Owner's Draw", amount: '1000.00', jobUuid: primaryJobUuid },
      ]

      const result = getAdditionalEarningsCompensations({
        flsaStatus: FlsaStatusType.Nonexempt,
        existingFixedCompensations,
        primaryJobUuid,
        fixedCompensationTypes,
        excludedTypes: ['Reimbursement', "Owner's Draw", 'Minimum Wage Adjustment'],
      })

      expect(result).toEqual([
        { name: 'Bonus', amount: '100.00', jobUuid: primaryJobUuid },
        { name: 'Cash Tips', amount: '0.00', jobUuid: primaryJobUuid },
        { name: 'Commission', amount: '200.00', jobUuid: primaryJobUuid },
        { name: 'Correction Payment', amount: '0.00', jobUuid: primaryJobUuid },
        { name: 'Paycheck Tips', amount: '0.00', jobUuid: primaryJobUuid },
      ])
    })

    it('handles empty existing compensations for non-owners', () => {
      const result = getAdditionalEarningsCompensations({
        flsaStatus: FlsaStatusType.Nonexempt,
        existingFixedCompensations: [],
        primaryJobUuid,
        fixedCompensationTypes,
        excludedTypes: ['Reimbursement', "Owner's Draw", 'Minimum Wage Adjustment'],
      })

      expect(result).toEqual([
        { name: 'Bonus', amount: '0.00', jobUuid: primaryJobUuid },
        { name: 'Cash Tips', amount: '0.00', jobUuid: primaryJobUuid },
        { name: 'Commission', amount: '0.00', jobUuid: primaryJobUuid },
        { name: 'Correction Payment', amount: '0.00', jobUuid: primaryJobUuid },
        { name: 'Paycheck Tips', amount: '0.00', jobUuid: primaryJobUuid },
      ])
    })

    it('filters out compensation types with undefined names', () => {
      const fixedCompensationTypesWithNulls: PayrollFixedCompensationTypesType[] = [
        { name: 'Bonus' },
        { name: 'Commission' },
        { name: undefined },
      ]

      const result = getAdditionalEarningsCompensations({
        flsaStatus: FlsaStatusType.Nonexempt,
        existingFixedCompensations: [],
        primaryJobUuid,
        fixedCompensationTypes: fixedCompensationTypesWithNulls,
        excludedTypes: [],
      })

      expect(result).toEqual([
        { name: 'Bonus', amount: '0.00', jobUuid: primaryJobUuid },
        { name: 'Commission', amount: '0.00', jobUuid: primaryJobUuid },
      ])
    })
  })

  describe('cleanupReimbursements', () => {
    it('passes through named entries with descriptions trimmed', () => {
      const result = cleanupReimbursements([
        { description: '  Travel expenses  ', amount: '250.00', uuid: 'reimb-1' },
        { description: 'Office supplies', amount: '50.00' },
      ])

      expect(result).toEqual([
        { description: 'Travel expenses', amount: '250.00', uuid: 'reimb-1' },
        { description: 'Office supplies', amount: '50.00' },
      ])
    })

    it('drops zero-amount rows that have no uuid (new no-op entries)', () => {
      const result = cleanupReimbursements([
        { description: '', amount: '0', uuid: null },
        { description: 'Travel', amount: '25.00' },
      ])

      expect(result).toEqual([{ description: 'Travel', amount: '25.00' }])
    })

    it('keeps zero-amount rows that have a uuid (soft-delete signal)', () => {
      const result = cleanupReimbursements([
        { description: 'Travel', amount: '0', uuid: 'reimb-1' },
      ])

      expect(result).toEqual([{ description: 'Travel', amount: '0', uuid: 'reimb-1' }])
    })

    it('consolidates multiple unnamed rows into a single unnamed entry', () => {
      const result = cleanupReimbursements([
        { description: null, amount: '15.00' },
        { description: '   ', amount: '7.25' },
        { description: 'Office supplies', amount: '50.00' },
      ])

      expect(result).toEqual([
        { description: 'Office supplies', amount: '50.00' },
        { amount: '22.25' },
      ])
    })

    it('returns an empty array when there are no reimbursements to send', () => {
      expect(cleanupReimbursements([])).toEqual([])
      expect(
        cleanupReimbursements([
          { description: '', amount: '0' },
          { description: null, amount: '0', uuid: null },
        ]),
      ).toEqual([])
    })

    it('maps null description from the read shape to omitted description on write', () => {
      const result = cleanupReimbursements([{ description: null, amount: '100.00' }])

      expect(result).toEqual([{ amount: '100.00' }])
    })

    it('omits the unnamed entry entirely when the consolidated total is zero', () => {
      const result = cleanupReimbursements([
        { description: null, amount: '0' },
        { description: '', amount: '0.00' },
      ])

      expect(result).toEqual([])
    })

    it('omits the unnamed entry when it represents removal of a server orphan (sum is zero, no uuid)', () => {
      const result = cleanupReimbursements([{ description: null, amount: '0', uuid: null }])

      expect(result).toEqual([])
    })

    it('omits a named row whose amount was zeroed and has no uuid (still in-progress add)', () => {
      const result = cleanupReimbursements([
        { description: 'Office supplies', amount: '0' },
        { description: 'Travel', amount: '25.00' },
      ])

      expect(result).toEqual([{ description: 'Travel', amount: '25.00' }])
    })
  })

  describe('canCancelPayroll', () => {
    const cancellableStatusMeta = {
      cancellable: true,
      expectedCheckDate: '2024-01-20',
      initialCheckDate: '2024-01-20',
      expectedDebitTime: '2024-01-15T23:00:00Z',
      payrollLate: false,
      initialDebitCutoffTime: '2024-01-15T23:00:00Z',
    }

    const createMockPayroll = (overrides: Partial<Payroll> = {}): Payroll => ({
      payrollUuid: 'test-payroll-id',
      processed: true,
      external: false,
      offCycle: false,
      payrollDeadline: new Date('2024-01-15T23:00:00Z'),
      payrollStatusMeta: cancellableStatusMeta,
      ...overrides,
    })

    beforeEach(() => {
      vi.useFakeTimers()
      vi.setSystemTime(new Date('2024-01-14T20:00:00Z'))
    })

    afterEach(() => {
      vi.useRealTimers()
    })

    describe('payroll type', () => {
      it('returns true for a processed regular payroll flagged cancellable before the cutoff', () => {
        expect(canCancelPayroll(createMockPayroll())).toBe(true)
      })

      it.each([
        OffCycleReasonType.Bonus,
        OffCycleReasonType.Correction,
        OffCycleReasonType.Adhoc,
        OffCycleReasonType.BenefitReversal,
        OffCycleReasonType.HiredEmployee,
        OffCycleReasonType.DismissedEmployee,
        OffCycleReasonType.TransitionFromOldPaySchedule,
      ])('returns true for a "%s" off-cycle payroll flagged cancellable', offCycleReason => {
        const payroll = createMockPayroll({ offCycle: true, offCycleReason })

        expect(canCancelPayroll(payroll)).toBe(true)
      })

      it.each([
        OffCycleReasonType.Reversal,
        OffCycleReasonType.DisabilityInsuranceDistribution,
        OffCycleReasonType.WageCorrection,
        OffCycleReasonType.TaxReconciliation,
      ])(
        'returns false for a "%s" off-cycle payroll even when flagged cancellable',
        offCycleReason => {
          const payroll = createMockPayroll({ offCycle: true, offCycleReason })

          expect(canCancelPayroll(payroll)).toBe(false)
        },
      )

      it('returns false for an off-cycle payroll with no reason even when flagged cancellable', () => {
        const payroll = createMockPayroll({ offCycle: true, offCycleReason: null })

        expect(canCancelPayroll(payroll)).toBe(false)
      })

      it('returns false for an external payroll even when flagged cancellable', () => {
        const payroll = createMockPayroll({ external: true })

        expect(canCancelPayroll(payroll)).toBe(false)
      })
    })

    describe('cancellable flag', () => {
      it('returns false when payrollStatusMeta.cancellable is false', () => {
        const payroll = createMockPayroll({
          payrollStatusMeta: { ...cancellableStatusMeta, cancellable: false },
        })

        expect(canCancelPayroll(payroll)).toBe(false)
      })

      it('returns false when payrollStatusMeta was not included in the response', () => {
        const payroll = createMockPayroll({ payrollStatusMeta: undefined })

        expect(canCancelPayroll(payroll)).toBe(false)
      })

      it('returns false when payrollStatusMeta omits the cancellable flag', () => {
        const payroll = createMockPayroll({
          payrollStatusMeta: { ...cancellableStatusMeta, cancellable: undefined },
        })

        expect(canCancelPayroll(payroll)).toBe(false)
      })
    })

    describe('processing state', () => {
      it('returns false when payroll is not processed', () => {
        const payroll = createMockPayroll({ processed: false })

        expect(canCancelPayroll(payroll)).toBe(false)
      })

      it('returns false when payrollDeadline is missing', () => {
        const payroll = createMockPayroll({ payrollDeadline: undefined })

        expect(canCancelPayroll(payroll)).toBe(false)
      })
    })

    describe('4 PM PT deadline', () => {
      it('returns true when processed and before 4 PM PT on deadline day', () => {
        vi.setSystemTime(new Date('2024-01-15T22:00:00Z'))

        const payroll = createMockPayroll({ payrollDeadline: new Date('2024-01-15T23:00:00Z') })

        expect(canCancelPayroll(payroll)).toBe(true)
      })

      it('returns false when after 4 PM PT on deadline day', () => {
        vi.setSystemTime(new Date('2024-01-16T00:30:00Z'))

        const payroll = createMockPayroll({ payrollDeadline: new Date('2024-01-15T23:00:00Z') })

        expect(canCancelPayroll(payroll)).toBe(false)
      })

      it('returns false days past the cutoff even when the flag still says cancellable', () => {
        vi.setSystemTime(new Date('2024-01-17T18:00:00Z'))

        const payroll = createMockPayroll({ payrollDeadline: new Date('2024-01-15T23:00:00Z') })

        expect(canCancelPayroll(payroll)).toBe(false)
      })

      it('returns true when before deadline day', () => {
        vi.setSystemTime(new Date('2024-01-14T20:00:00Z'))

        const payroll = createMockPayroll({ payrollDeadline: new Date('2024-01-15T23:00:00Z') })

        expect(canCancelPayroll(payroll)).toBe(true)
      })

      it('handles DST transitions correctly - PDT (summer)', () => {
        vi.setSystemTime(new Date('2024-07-15T22:00:00Z'))

        const payroll = createMockPayroll({ payrollDeadline: new Date('2024-07-15T23:00:00Z') })

        expect(canCancelPayroll(payroll)).toBe(true)
      })

      it('handles DST transitions correctly - PST (winter)', () => {
        vi.setSystemTime(new Date('2024-12-14T23:00:00Z'))

        const payroll = createMockPayroll({ payrollDeadline: new Date('2024-12-15T00:00:00Z') })

        expect(canCancelPayroll(payroll)).toBe(true)
      })

      it('returns false exactly at 4:00 PM PT on deadline day', () => {
        vi.setSystemTime(new Date('2024-01-16T00:00:00Z'))

        const payroll = createMockPayroll({ payrollDeadline: new Date('2024-01-15T23:00:00Z') })

        expect(canCancelPayroll(payroll)).toBe(false)
      })

      it('PST: returns false after 4 PM when deadline UTC date is the day after the PT date', () => {
        // deadline = Dec 15 00:00 UTC = Dec 14 16:00 PST; PT deadline date = Dec 14
        // 4 PM PT on Dec 14 = Dec 15 00:00 UTC
        const deadlineDate = new Date('2024-12-15T00:00:00Z')
        vi.setSystemTime(new Date('2024-12-15T00:30:00Z')) // Dec 14 16:30 PST

        const payroll = createMockPayroll({ payrollDeadline: deadlineDate })

        expect(canCancelPayroll(payroll)).toBe(false)
      })

      it('PDT: returns true before 4 PM when deadline UTC date is the day after the PT date', () => {
        // deadline = Jul 16 00:00 UTC = Jul 15 17:00 PDT; PT deadline date = Jul 15
        // 4 PM PT on Jul 15 = Jul 15 23:00 UTC
        const deadlineDate = new Date('2024-07-16T00:00:00Z')
        vi.setSystemTime(new Date('2024-07-15T22:30:00Z')) // Jul 15 15:30 PDT

        const payroll = createMockPayroll({ payrollDeadline: deadlineDate })

        expect(canCancelPayroll(payroll)).toBe(true)
      })

      it('PDT: returns false after 4 PM when deadline UTC date is the day after the PT date', () => {
        // deadline = Jul 16 00:00 UTC = Jul 15 17:00 PDT; PT deadline date = Jul 15
        // 4 PM PT on Jul 15 = Jul 15 23:00 UTC
        const deadlineDate = new Date('2024-07-16T00:00:00Z')
        vi.setSystemTime(new Date('2024-07-15T23:30:00Z')) // Jul 15 16:30 PDT

        const payroll = createMockPayroll({ payrollDeadline: deadlineDate })

        expect(canCancelPayroll(payroll)).toBe(false)
      })

      it('cutoff is 4 PM PT on the deadline PT date, not the payrollDeadline timestamp itself', () => {
        // deadline = Jan 16 02:00 UTC = Jan 15 18:00 PST (after 4 PM PT on Jan 15)
        // The payrollDeadline timestamp is AFTER 4 PM PT, but the cutoff is still 4 PM PT on Jan 15.
        // now = Jan 16 00:30 UTC = Jan 15 16:30 PST → after 4 PM PT cutoff → false
        const deadlineDate = new Date('2024-01-16T02:00:00Z') // Jan 15 18:00 PST
        vi.setSystemTime(new Date('2024-01-16T00:30:00Z')) // Jan 15 16:30 PST

        const payroll = createMockPayroll({ payrollDeadline: deadlineDate })

        expect(canCancelPayroll(payroll)).toBe(false)
      })

      it('cutoff is 4 PM PT on the deadline PT date: returns true when before 4 PM even if before payrollDeadline', () => {
        // deadline = Jan 16 02:00 UTC = Jan 15 18:00 PST (after 4 PM on Jan 15)
        // now = Jan 15 23:30 UTC = Jan 15 15:30 PST → before 4 PM PT cutoff → true
        const deadlineDate = new Date('2024-01-16T02:00:00Z') // Jan 15 18:00 PST
        vi.setSystemTime(new Date('2024-01-15T23:30:00Z')) // Jan 15 15:30 PST

        const payroll = createMockPayroll({ payrollDeadline: deadlineDate })

        expect(canCancelPayroll(payroll)).toBe(true)
      })
    })

    describe('timezone sensitivity', () => {
      beforeEach(() => {
        vi.stubEnv('TZ', 'Europe/Paris')
      })

      afterEach(() => {
        vi.unstubAllEnvs()
      })

      it.fails(
        'returns false when now is past 4 PM PT on the deadline PT date, near the PT spring DST transition',
        () => {
          // Bug: getPacificTimeOffset computes DST boundaries using new Date(year, 2, X)
          // (local midnight), but the actual PT spring-forward is at 2 AM PT = 10:00 UTC.
          // In Europe/Paris (UTC+1 in early March, before Paris's own DST on March 31),
          // that boundary lands on March 9 23:00 UTC — 11 hours before the real PT transition.
          // Deadlines between March 9 23:00 UTC and March 10 10:00 UTC get offset -7 instead of -8,
          // shifting the computed cutoff date forward by one day.
          //
          // deadline = 2024-03-10T07:30:00Z = March 9 23:30 PST (PT deadline date = March 9)
          // Correct 4 PM PT cutoff = March 9 16:00 PST = March 10 00:00 UTC
          // now = 2024-03-10T01:00:00Z = March 9 17:00 PST — 1 hour past the cutoff → should be false
          const deadlineDate = new Date('2024-03-10T07:30:00Z') // March 9 23:30 PST
          vi.setSystemTime(new Date('2024-03-10T01:00:00Z')) // March 9 17:00 PST

          const payroll = createMockPayroll({ payrollDeadline: deadlineDate })
          expect(canCancelPayroll(payroll)).toBe(false)
        },
      )
    })
  })

  describe('isOvertimeEligibleFlsaStatus', () => {
    it.each(['Nonexempt', 'Salaried Nonexempt', 'Commission Only Nonexempt'])(
      'returns true for the nonexempt status %s',
      status => {
        expect(isOvertimeEligibleFlsaStatus(status)).toBe(true)
      },
    )

    it.each(['Exempt', 'Owner', 'Commission Only Exempt'])(
      'returns false for the non-eligible status %s',
      status => {
        expect(isOvertimeEligibleFlsaStatus(status)).toBe(false)
      },
    )

    it('returns false for an unknown or undefined status', () => {
      expect(isOvertimeEligibleFlsaStatus('Something Else')).toBe(false)
      expect(isOvertimeEligibleFlsaStatus(undefined)).toBe(false)
    })
  })

  describe('getMaxPayPeriodHours', () => {
    it('allows 24 hours for a pay period that starts and ends on the same day', () => {
      expect(getMaxPayPeriodHours({ startDate: '2025-06-02', endDate: '2025-06-02' })).toBe(24)
    })

    it('counts both the start and end dates of a multi-day pay period', () => {
      expect(getMaxPayPeriodHours({ startDate: '2025-06-01', endDate: '2025-06-14' })).toBe(336)
    })

    it('returns undefined when the pay period has no end date', () => {
      expect(getMaxPayPeriodHours({ startDate: '2025-06-01', endDate: null })).toBeUndefined()
    })
  })

  describe('isWorkedHoursCompensationName', () => {
    it('counts only the exact regular, overtime, and double-overtime names', () => {
      const names = ['Regular Hours', 'Overtime', 'Double overtime', 'Double Overtime']

      expect(names.filter(isWorkedHoursCompensationName)).toEqual([
        'Regular Hours',
        'Overtime',
        'Double overtime',
      ])
    })
  })

  describe('getEntriesExceedingMaxPayPeriodHours', () => {
    it('returns every entry holding hours once the total is over the cap', () => {
      const entries = [
        { id: 'regular', hours: '20' },
        { id: 'overtime', hours: '5' },
        { id: 'double-overtime', hours: '' },
      ]

      expect(getEntriesExceedingMaxPayPeriodHours(entries, 24)).toEqual([
        { id: 'regular', hours: '20' },
        { id: 'overtime', hours: '5' },
      ])
    })

    it('adds decimal hours exactly, so a total equal to the cap passes', () => {
      const entries = [{ hours: '6.4' }, { hours: '9.8' }, { hours: '7.8' }]

      expect(getEntriesExceedingMaxPayPeriodHours(entries, 24)).toEqual([])
    })
  })
})
