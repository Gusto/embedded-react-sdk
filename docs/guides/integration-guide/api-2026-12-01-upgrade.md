---
title: Upgrade to API 2026-12-01
description: Breaking changes, integration updates, and migration checks for the React SDK release adopting API 2026-12-01.
---

# Upgrade to API 2026-12-01

This guide covers the React SDK release that moves from API `2026-06-15` to `2026-12-01`. Review the breaking changes before updating, especially if you use form hooks, API model types, custom request code, or a custom query client.

## Changes that require an integration update

| Area                        | What changes                                                                                                                                                      | What to update                                                                                                                                                                                                            |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pay schedule forms          | `day1`/`day2` defaults and `Fields.Day1`/`Fields.Day2` are removed. There are no aliases.                                                                         | Use `firstPayPeriodPayDay`/`secondPayPeriodPayDay` and `Fields.FirstPayPeriodPayDay`/`Fields.SecondPayPeriodPayDay`. Rename metadata keys, Field prop types, and optional-field configuration too.                        |
| Pay schedule API requests   | `day_1` and `day_2` are rejected, including when `null`.                                                                                                          | Use the explicit pay-day fields. Keep flexible period-end days separate, and omit unspecified values on partial updates.                                                                                                  |
| Split payments              | Fixed `split_amount` values are expressed in dollars.                                                                                                             | Remove cents conversions in custom displays and request builders. For a fixed $25 allocation, send the decimal string `"25.00"`, not `2500`. Percentage splits remain percentages.                                        |
| Contractor identity         | Contractor responses use `maskedEin` instead of the removed `ein` property. Document fields can carry `maskedValue` and `hasValue`.                               | Update model consumers. Treat masked values as display values; do not submit them as new tax identifiers or require re-entry solely because the original value is hidden.                                                 |
| Payroll compensation models | Hourly compensation responses no longer include `compensationMultiplier`.                                                                                         | Remove the property from model consumers and fixtures. Server-calculated amounts remain authoritative.                                                                                                                    |
| Payroll show requests       | `totals` is removed from the payroll show operation's `include` values.                                                                                           | Remove it from direct show requests. The payroll list operation has its own include contract.                                                                                                                             |
| Off-cycle reimbursements    | Named `Reimbursement` fixed-compensation entries are no longer the write format.                                                                                  | Use each employee compensation's dedicated `reimbursements` array. Do not send both representations.                                                                                                                      |
| Money and rates             | Payroll tax amounts are decimal strings; job rates can be `null`.                                                                                                 | Parse plain decimal strings only where arithmetic is needed. Display a missing rate as unavailable, rather than zero. Do not parse display-formatted currency such as `"$2,100.00"` with a universal `Number` conversion. |
| Company bank accounts       | Multiple accounts can be enabled; array order does not identify the default or the payroll's funding account. Response models include additional required fields. | Use the default-account designation for default selection and the payroll's selected funding method for payroll details. Update typed account fixtures.                                                                   |
| Tax payment models          | Tax payment responses include required nullable `taxFilingUuid` and `paymentSentOn` fields.                                                                       | Include these fields in typed fixtures and handle `null` when reading them.                                                                                                                                               |

For the complete pay schedule rename and a public-hook example, see [Migrate pay schedule fields](./pay-schedule-field-migration.md).

For `useSplitPaymentsForm`, form inputs and `data.splits[].splitAmount` use numeric dollars in Amount mode. Remove any cents conversion applied to those working values. `data.paymentMethod.splits` retains the generated API representation, including dollar strings. Percentage allocations remain numeric integers, and an Amount remainder remains `null`.

## Payroll and form behavior updates

Pay schedule previews retain the existing schedule's identity and surface preview errors through the form's error handling. Unchanged saved anchor dates and newly entered dates can have different validation rules.

Draft payroll estimates classify standard Regular Hours, Overtime, and Double overtime names without a response multiplier. Name matching is case-insensitive. Unknown names use the existing regular-rate fallback for estimation and are not classified as overtime. This does not replace the API's calculated pay amounts.

Both employee editors use itemized reimbursement arrays for regular and off-cycle payrolls. Adding or removing reimbursements must preserve their amounts without also creating named fixed-compensation reimbursement entries.

Custom integrations that create or prepare off-cycle payrolls must respect the 25-employee limit per request. Newly supplied employees are added to the roster rather than being added as excluded employees. Review batching and retry behavior if you call these endpoints directly.

Payrolls with more than 25 items require asynchronous deletion. A `202` response means deletion has been queued; it does not establish that the payroll has been deleted. Any custom completion handling must wait for deletion to be confirmed.

Compensation updates can be rejected with a `422` after processing. The API can also enforce compensation effective-date windows and reset calculated drafts when compensation changes. Surface validation messages and account for earlier successful saves if a custom action makes multiple requests.

Wire-in requests are returned newest first. Do not use the first array entry as a substitute for matching the intended request.

## API version and query cache

The SDK uses the dated December client and sends `X-Gusto-API-Version: 2026-12-01`. The SDK-managed query cache uses the resolved December package namespace. If you supply your own query client or custom invalidation logic, review any hardcoded June namespace and ensure mutation success invalidates the intended queries.

The adopted generated client requires Zod `^3.25.0 || ^4.6.6`; the SDK upgrade is verified with Zod `4.6.7`. Check compatibility if you import generated validators directly or manage Zod separately.

## Additional response and validation changes

Pay-stub gross and net pay strings use two decimal places. Other money fields can have different formatting contracts; check each field before applying numeric conversions.

Duplicate-EIN errors can have updated messages. Payment configuration requests can return `422` for companies that are not partner-managed, and tax-payment requests can return `422` for unknown jurisdictions. Display the returned validation details rather than matching exact error text to control application behavior.

The generated models also add tipped-occupation codes and payroll eligible-funding-method types. Update exhaustive handling when adopting newly available values.

## Before deploying

Compile custom hook forms and typed fixtures against the new SDK. Exercise monthly and semimonthly schedules, split-payment amounts, masked identity fields, reimbursement edits, and funding-account displays wherever your integration uses them. Verify that custom API calls and query invalidation use the December contract, and confirm that your validation and pending states remain visible when requests fail or take longer to complete.
