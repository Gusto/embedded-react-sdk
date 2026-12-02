import { describe, expect, it } from 'vitest'
import { isBankHoliday } from './bankBusinessDays'
import { addDays, formatDateToStringDate } from './dateFormatting'

const listBankHolidays = (year: number) => {
  const holidays: Array<string | null> = []
  for (let date = new Date(year, 0, 1); date.getFullYear() === year; date = addDays(date, 1)) {
    if (isBankHoliday(date)) {
      holidays.push(formatDateToStringDate(date))
    }
  }
  return holidays
}

describe('isBankHoliday', () => {
  it("matches the API's observed bank holiday calendar", () => {
    expect(listBankHolidays(2027)).toEqual([
      '2027-01-01',
      '2027-01-18',
      '2027-02-15',
      '2027-05-31',
      '2027-06-19',
      '2027-07-05',
      '2027-09-06',
      '2027-10-11',
      '2027-11-11',
      '2027-11-25',
      '2027-12-25',
    ])
  })
})
