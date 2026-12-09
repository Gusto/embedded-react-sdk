---
title: Migrate pay schedule fields for API 2026-12-01
description: Replace the removed pay schedule day defaults, metadata keys, and Field components with explicit pay-day names.
---

# Migrate pay schedule fields for API 2026-12-01

The SDK release adopting API `2026-12-01` removes the ambiguous pay schedule day names. There are no compatibility aliases. Update custom forms and default values before upgrading.

## Rename public SDK fields

| Removed name               | Replacement                                 |
| -------------------------- | ------------------------------------------- |
| `defaultValues.day1`       | `defaultValues.firstPayPeriodPayDay`        |
| `defaultValues.day2`       | `defaultValues.secondPayPeriodPayDay`       |
| `form.Fields.Day1`         | `form.Fields.FirstPayPeriodPayDay`          |
| `form.Fields.Day2`         | `form.Fields.SecondPayPeriodPayDay`         |
| `form.fieldsMetadata.day1` | `form.fieldsMetadata.firstPayPeriodPayDay`  |
| `form.fieldsMetadata.day2` | `form.fieldsMetadata.secondPayPeriodPayDay` |
| `Day1FieldProps`           | `FirstPayPeriodPayDayFieldProps`            |
| `Day2FieldProps`           | `SecondPayPeriodPayDayFieldProps`           |

These names also change in `PayScheduleFormData`, `PayScheduleField`, `PayScheduleDefaultValues`, and `optionalFieldsToRequire`. Replace old keys in validation configuration and saved form defaults.

For example, a monthly default becomes:

```tsx
import { usePayScheduleForm } from '@gusto/embedded-react-sdk'

function useMonthlySchedule(companyId: string) {
  return usePayScheduleForm({
    companyId,
    defaultValues: {
      frequency: 'Monthly',
      firstPayPeriodPayDay: 15,
    },
  })
}
```

In custom forms, replace `<Fields.Day1 />` with `<Fields.FirstPayPeriodPayDay />` and `<Fields.Day2 />` with `<Fields.SecondPayPeriodPayDay />`. Continue checking that each conditional Field is defined before rendering it. Monthly schedules expose the first pay-day Field; custom twice-per-month schedules expose both. The existing 15th-and-last-day preset remains available.

## Keep pay days and period-end days separate

`firstPayPeriodPayDay` and `secondPayPeriodPayDay` specify when employees are paid. Each value is a day of the month from 1 to 31; 31 means the last day of the month.

`firstPayPeriodEndDay` and `secondPayPeriodEndDay` specify flexible semimonthly period boundaries. They are separate form values, not replacements for `day1` and `day2`. The SDK retains existing period-end values when loading, previewing, and saving a flexible schedule. These are advanced pass-through defaults, not editable Fields. They cannot be promoted through `optionalFieldsToRequire`. Supply both end days when configuring a flexible schedule directly; otherwise leave them unspecified. Empty form values (`0` or `NaN`) are omitted from requests; valid wire days are integers from 1 to 31. This release does not add a new flexible-schedule editor.

Never copy a pay-day value into a period-end value. For example, pay days of 5 and 20 with period-end days of 31 and 15 retain those four distinct values on preview and save. Switching to Monthly omits both period-end days and the second pay day; switching to a weekly frequency omits all four day-of-month fields.

## Update direct API requests

If you also build pay schedule requests directly, replace `day_1` and `day_2` with `first_pay_period_pay_day` and `second_pay_period_pay_day`. Flexible schedules additionally use `first_pay_period_end_day` and `second_pay_period_end_day`. The generated TypeScript client uses the corresponding camelCase names.

December rejects legacy wire fields even when their values are `null`. Omit unspecified fields on partial updates to preserve their saved values. Pay days alone configure a regular semimonthly schedule; do not replace saved period-end days with pay-day values.

## Check your integration

Confirm that monthly and semimonthly defaults populate the intended pay days, and that an existing flexible schedule keeps its pay dates and period boundaries after saving. Preview requests for existing schedules include the schedule UUID so the API can preserve existing scheduling rules. Preview errors now appear in the form's error handling.
