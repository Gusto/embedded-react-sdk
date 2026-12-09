type DayFields = {
  frequency: string
  customTwicePerMonth?: string
  firstPayPeriodPayDay?: number | null
  secondPayPeriodPayDay?: number | null
  firstPayPeriodEndDay?: number | null
  secondPayPeriodEndDay?: number | null
}

/**
 * Selects applicable day fields for preview, create and update requests.
 *
 * @param values - Current frequency, strategy and day values.
 * @returns Applicable days with the standard semimonthly preset resolved.
 * @internal
 */
export function getPayScheduleDayFields(values: DayFields) {
  const semimonthly = values.frequency === 'Twice per month'
  const preset = semimonthly && values.customTwicePerMonth === '1st15th'
  const day = (value: number | null | undefined) =>
    value != null && Number.isInteger(value) && value >= 1 && value <= 31 ? value : undefined

  return {
    firstPayPeriodPayDay: preset
      ? 15
      : semimonthly || values.frequency === 'Monthly'
        ? day(values.firstPayPeriodPayDay)
        : undefined,
    secondPayPeriodPayDay: preset
      ? 31
      : semimonthly
        ? day(values.secondPayPeriodPayDay)
        : undefined,
    firstPayPeriodEndDay: semimonthly ? day(values.firstPayPeriodEndDay) : undefined,
    secondPayPeriodEndDay: semimonthly ? day(values.secondPayPeriodEndDay) : undefined,
  }
}
