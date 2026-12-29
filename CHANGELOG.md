# Changelog

## [0.63.2](https://github.com/Gusto/embedded-react-sdk/compare/v0.63.1...v0.63.2) (2026-12-29)

### Fixes

- Fix state tax requirements failing to load when the API returns `null` validation for a tax rate field ([#3451](https://github.com/Gusto/embedded-react-sdk/issues/3451))
- Fix payroll receipts showing only the first page of employees, which also made the employee count and totals row wrong on larger payrolls ([#3450](https://github.com/Gusto/embedded-react-sdk/issues/3450))
- Show street address API errors on their corresponding form fields ([#3426](https://github.com/Gusto/embedded-react-sdk/issues/3426))

### Chores & Maintenance

- Bump dependencies: runtime `@hookform/resolvers`, `dompurify`, `react-hook-form`, and `react-i18next`; dev `@microsoft/api-extractor`, `@typescript-eslint/*`, `typescript-eslint`, `msw`, `sass-embedded`, `stylelint`, `ts-morph`, and other dev tooling ([#3432](https://github.com/Gusto/embedded-react-sdk/issues/3432), [#3439](https://github.com/Gusto/embedded-react-sdk/issues/3439), [#3444](https://github.com/Gusto/embedded-react-sdk/issues/3444), [#3455](https://github.com/Gusto/embedded-react-sdk/issues/3455))

## [0.63.1](https://github.com/Gusto/embedded-react-sdk/compare/v0.63.0...v0.63.1) (2026-12-22)

### Fixes

- Fix state tax requirements forms blocking submission on hidden fields that were not shown to the user ([#3424](https://github.com/Gusto/embedded-react-sdk/issues/3424))

## [0.63.0](https://github.com/Gusto/embedded-react-sdk/compare/v0.62.1...v0.63.0) (2026-12-22)

### ⚠ BREAKING CHANGES

- The `dictionary` prop on `InformationRequestsFlow` is now keyed by language and then namespace, the same shape `GustoProvider` accepts, so an override can reach the request list and response form as well as the submission alert. Nest an existing override under the `InformationRequests` namespace key ([#3399](https://github.com/Gusto/embedded-react-sdk/issues/3399)).

  ```tsx
  // Before
  dictionary={{ en: { alerts: { informationRequestResponded: { title: 'Thanks' } } } }}

  // After
  dictionary={{
    en: { InformationRequests: { alerts: { informationRequestResponded: { title: 'Thanks' } } } },
  }}
  ```

- The `dictionary` prop on the alpha `CompanyManagement.LocationsFlow`, `CompanyManagement.BankAccountFlow`, `CompanyManagement.StateTaxesFlow`, and `CompanyManagement.CompanyFormsFlow` is now keyed by language and then namespace. Nest an existing override under the flow's namespace key: `Company.Locations`, `Company.BankAccount`, `Company.StateTaxes`, or `Company.DocumentList` for `CompanyFormsFlow` ([#3375](https://github.com/Gusto/embedded-react-sdk/issues/3375)).

  ```tsx
  // Before
  <CompanyManagement.LocationsFlow dictionary={{ en: overrides }} />

  // After
  <CompanyManagement.LocationsFlow dictionary={{ en: { 'Company.Locations': overrides } }} />
  ```

### Features & Enhancements

- Flows accept a `dictionary` prop keyed by language and then namespace, the same shape as the `GustoProvider` `dictionary`, so an override can reach any screen the flow renders, including forms it reuses from other components. Added to `CompanyManagement.PayScheduleFlow` ([#3355](https://github.com/Gusto/embedded-react-sdk/issues/3355)); the company management `DashboardFlow` and `TaxPaymentsFlow` ([#3375](https://github.com/Gusto/embedded-react-sdk/issues/3375)); `CompanyOnboarding.OnboardingFlow`, `EmployeeOnboarding.OnboardingFlow`, `OnboardingExecutionFlow`, and `SelfOnboardingFlow` ([#3378](https://github.com/Gusto/embedded-react-sdk/issues/3378)); the employee management `DashboardFlow`, `TerminationFlow`, and `EmployeeListFlow`, plus `PayrollFlow`, `PayrollExecutionFlow`, `OffCycleFlow`, and `DismissalFlow` ([#3379](https://github.com/Gusto/embedded-react-sdk/issues/3379)); and the contractor onboarding, self-onboarding, list, dashboard, and payment flows, plus `TimeOffFlow` ([#3385](https://github.com/Gusto/embedded-react-sdk/issues/3385)). Flow overrides apply SDK-wide and persist after the flow unmounts. See the Translation guide.
- The company settings dashboard is released. `CompanyManagement.Dashboard`, `CompanyManagement.DashboardFlow`, the section cards, and the forms and flows their actions open are available without the `companySettingsDashboard` unstable flag ([#3391](https://github.com/Gusto/embedded-react-sdk/issues/3391)). The federal taxes edit form shows the legal entity name and EIN as read-only once each is on file, because the API rejects changes to them after onboarding.
- Pay schedule management is released: `CompanyManagement.PayScheduleFlow`, `PayScheduleOverview`, `PayScheduleEditForm`, `PayScheduleCreateForm`, `PayScheduleAssignmentTypeSelect`, and `PayScheduleAssignmentForm` no longer need the `managePaySchedules` unstable flag ([#3369](https://github.com/Gusto/embedded-react-sdk/issues/3369)).
- Company tax payments are released: `TaxPaymentsFlow`, `TaxPaymentsList`, and `TaxPaymentDetail` no longer need the `taxPayments` unstable flag, and the dashboard always shows the Tax payments card ([#3376](https://github.com/Gusto/embedded-react-sdk/issues/3376)).
- Employee compensation history is released: `CompensationHistory` no longer needs the `compensationHistory` unstable flag, and the Compensation card shows its **View history** button whenever the employee has a job ([#3374](https://github.com/Gusto/embedded-react-sdk/issues/3374)).
- Contractor payment history is released: `PaymentsCard` and `useContractorPaymentsList` no longer need the `contractorPaymentHistory` unstable flag, and the contractor dashboard's Pay tab always shows the Recent payments card. Cancelled payments are a documented known limitation ([#3377](https://github.com/Gusto/embedded-react-sdk/issues/3377)).
- The `UnstableFeatures` interface is now empty after these releases. Remove `managePaySchedules`, `compensationHistory`, `contractorPaymentHistory`, `taxPayments`, and `companySettingsDashboard` from `unstableFeatures` on `GustoProvider`; the prop remains for future alpha features.
- `CompanyManagement.StateTaxesCard` shows a menu on each state row with that state's setup action and **Manage tax rates**. The dashboard opens the state's requirements form (the new `CompanyManagement.StateTaxesEditForm`) or its tax rate history directly, skipping the **Manage** list, which stays. The card raises the new `COMPANY_MANAGEMENT_STATE_TAXES_STATE_EDIT_REQUESTED` and `COMPANY_MANAGEMENT_STATE_TAXES_RATES_REQUESTED` events, each with `{ companyId, state }`. The `company/stateTaxes/updated` event now carries `{ state, requirementSets }`, and `TaxRateManagement` accepts `hideBackButton` ([#3365](https://github.com/Gusto/embedded-react-sdk/issues/3365)).

### Fixes

- Signing a contractor W-9 no longer fails with "does not match the contractor's profile" for an individual contractor, which blocked **Continue** on the documents step of self-onboarding. The non-applicable `N/A` taxpayer ID is now left out of the sign request so the API uses the profile value ([#3421](https://github.com/Gusto/embedded-react-sdk/issues/3421)).
- The payment date picker and validation for direct deposit off-cycle payrolls block weekends and bank holidays, as they already did for check-only payrolls, instead of letting the API reject the date on submit ([#3380](https://github.com/Gusto/embedded-react-sdk/issues/3380)).
- Skipping or unskipping an employee on an off-cycle payroll no longer fails when the payday requires a check. The request now sends only the excluded flag instead of resending the employee's whole compensation ([#3381](https://github.com/Gusto/embedded-react-sdk/issues/3381)).

### Chores & Maintenance

- Bump dependencies: runtime `@hookform/resolvers` and `i18next`; dev `@playwright/test`, Storybook packages, `@types/react`, `@typescript-eslint/*`, `msw`, `prettier`, `react-router-dom`, `tsx`, `typescript-eslint`, and `stylelint` 18 ([#3371](https://github.com/Gusto/embedded-react-sdk/issues/3371), [#3387](https://github.com/Gusto/embedded-react-sdk/issues/3387), [#3409](https://github.com/Gusto/embedded-react-sdk/issues/3409), [#3410](https://github.com/Gusto/embedded-react-sdk/issues/3410))
- Sync translations from Lokalise ([#3423](https://github.com/Gusto/embedded-react-sdk/issues/3423))

## [0.62.1](https://github.com/Gusto/embedded-react-sdk/compare/v0.62.0...v0.62.1) (2026-12-16)

### Features & Enhancements

- `CompanyManagement.LocationsCard` has an **Add address** button next to **Manage**. It raises the new `COMPANY_MANAGEMENT_LOCATIONS_ADD_REQUESTED` event (`company/management/locations/addRequested`), which `CompanyManagement.DashboardFlow` routes to the new `@alpha` `CompanyManagement.LocationAddForm`. After the address saves, the dashboard returns with a success alert. New translation keys: `addCta` and `addAriaLabel` in `Company.Management.Locations` ([#3363](https://github.com/Gusto/embedded-react-sdk/issues/3363)).

### Fixes

- `LocationsList` in `CompanyOnboarding` and `CompanyManagement` shows an **Edit** button on each address row instead of an actions menu that held only one item. The button's accessible name includes the address. The `hamburgerTitle` translation key in `Company.Locations` is replaced by `editAriaLabel` ([#3362](https://github.com/Gusto/embedded-react-sdk/issues/3362)).
- `ConfirmWireDetails` keeps the selected wire request in sync with the current request list. Before, if the selected request stopped awaiting funds, the wire instructions modal showed "No wire instructions available" and hid the request dropdown, even while other requests were still waiting ([#3347](https://github.com/Gusto/embedded-react-sdk/issues/3347)).
- `ConfirmWireDetails` labels a payroll wire request by its requested amount when its pay period isn't available, instead of showing a blank pay period in the banner title, banner list, and request dropdown. New translation keys: `banner.titleWithPayrollAmount` and `banner.requestLabelPayrollAmount` in `Payroll.ConfirmWireDetailsBanner`, and `selectLabelPayrollAmount` in `Payroll.WireInstructions` ([#3347](https://github.com/Gusto/embedded-react-sdk/issues/3347)).
- Company state tax fields in `StateTaxes` and `StateTaxesForm` no longer show a required marker. These fields can be saved partially, and some account numbers are issued weeks after setup ([#3328](https://github.com/Gusto/embedded-react-sdk/issues/3328)).

### Chores & Maintenance

- Bump dependencies: runtime `i18next` ([#3350](https://github.com/Gusto/embedded-react-sdk/issues/3350)); dev `@playwright/test`, Storybook packages, `@typescript-eslint/rule-tester`, `msw`

## [0.62.0](https://github.com/Gusto/embedded-react-sdk/compare/v0.61.0...v0.62.0) (2026-12-14)

### ⚠ BREAKING CHANGES

- The `isSelfOnboardingEnabled` prop is removed from `EmployeeOnboarding.OnboardingFlow`, `EmployeeOnboarding.OnboardingExecutionFlow`, `EmployeeOnboarding.Profile`, and `EmployeeManagement.EmployeeListFlow`. Employee self-onboarding is now controlled by the `employeeSelfOnboarding` flag in `features` on `GustoProvider`, which defaults to `true` ([#3312](https://github.com/Gusto/embedded-react-sdk/issues/3312)).

  ```tsx
  // Before
  <GustoProvider config={config}>
    <EmployeeOnboarding.OnboardingFlow companyId={companyId} isSelfOnboardingEnabled={false} onEvent={onEvent} />
  </GustoProvider>

  // After
  <GustoProvider config={config} features={{ employeeSelfOnboarding: false }}>
    <EmployeeOnboarding.OnboardingFlow companyId={companyId} onEvent={onEvent} />
  </GustoProvider>
  ```

- The `EDIT_CANCELLED` and `ALERT_DISMISSED` company management event constants are removed from `componentEvents`, for example `COMPANY_MANAGEMENT_BANK_ACCOUNT_EDIT_CANCELLED` and `COMPANY_MANAGEMENT_BANK_ACCOUNT_ALERT_DISMISSED`. This covers the industry, locations, federal taxes, bank account, state taxes, signatory, and company forms events. No component raised them, so remove any handlers that reference them ([#3281](https://github.com/Gusto/embedded-react-sdk/issues/3281)).

  ```ts
  // Before
  if (eventType === componentEvents.COMPANY_MANAGEMENT_BANK_ACCOUNT_EDIT_CANCELLED) {
    closeEditor()
  }

  // After: delete the branch. The event is never emitted.
  ```

### Features & Enhancements

- `features` on `GustoProvider` is now public, with the `Features` type and an `employeeSelfOnboarding` flag. Set it to `false` to keep employee onboarding on the admin path and hide the self-onboarding warning in the state tax list ([#3311](https://github.com/Gusto/embedded-react-sdk/issues/3311), [#3312](https://github.com/Gusto/embedded-react-sdk/issues/3312))
- Add a view action to `EmployeeOnboarding.DocumentList` ([#3330](https://github.com/Gusto/embedded-react-sdk/issues/3330))
- Show the masked account number in the employee onboarding payment method bank account list ([#3326](https://github.com/Gusto/embedded-react-sdk/issues/3326))
- Add `autoComplete` to `TextInputProps`, `InputProps`, and `TextInputHookFieldProps`, and set autocomplete tokens on personal and address fields ([#3310](https://github.com/Gusto/embedded-react-sdk/issues/3310))
- `@alpha` `CompanyManagement` now exports `BankAccountFlow` with its `BankAccountDetail`, `BankAccountForm`, and `BankAccountVerifyForm` blocks, replacing `CompanyManagement.BankAccount` and `BankAccountDictionary` ([#3260](https://github.com/Gusto/embedded-react-sdk/issues/3260))
- `@alpha` `CompanyManagement` now exports `StateTaxesFlow` with its `StateTaxesList` and `StateTaxesForm` blocks, and `CompanyFormsFlow` with its `DocumentList` and `SignatureForm` blocks. These replace `CompanyManagement.StateTaxes`, `CompanyManagement.CompanyForms`, `StateTaxesDictionary`, and `CompanyFormsDictionary`. `DocumentList` gains a `showContinueButton` prop ([#3261](https://github.com/Gusto/embedded-react-sdk/issues/3261))

### Fixes

- Weekends and bank holidays can no longer be picked as payment dates for check-only off-cycle payrolls ([#3338](https://github.com/Gusto/embedded-react-sdk/issues/3338))
- State tax forms no longer submit answers the user never provided ([#3327](https://github.com/Gusto/embedded-react-sdk/issues/3327))
- Per-workweek values are kept when you reopen an employee with partial breakdowns ([#3325](https://github.com/Gusto/embedded-react-sdk/issues/3325))
- Give the Run Payroll, contractor Change SSN/EIN, employee document View, and information request Respond buttons unique, descriptive accessible names ([#3305](https://github.com/Gusto/embedded-react-sdk/issues/3305), [#3296](https://github.com/Gusto/embedded-react-sdk/issues/3296), [#3297](https://github.com/Gusto/embedded-react-sdk/issues/3297), [#3298](https://github.com/Gusto/embedded-react-sdk/issues/3298))
- Associate the accepted file types hint with the upload button ([#3307](https://github.com/Gusto/embedded-react-sdk/issues/3307))
- Use `h2` for the employee section headings in Edit Payroll ([#3308](https://github.com/Gusto/embedded-react-sdk/issues/3308))
- Render the SDK root as a `section` instead of an `article` ([#3309](https://github.com/Gusto/embedded-react-sdk/issues/3309))

### Chores & Maintenance

- Update runtime dependencies: `react-hook-form` 7.93.0, `@hookform/resolvers` 7.0.12, `i18next` 27.2.11, `dompurify` 3.5.1, `react-error-boundary` 6.1.7, and `@internationalized/number` 3.6.10

## [0.61.0](https://github.com/Gusto/embedded-react-sdk/compare/v0.60.1...v0.61.0) (2026-12-04)

### ⚠ BREAKING CHANGES

- Remove the single-card `EmployeeManagement` wrappers `Profile`, `HomeAddress`, `WorkAddress`, `FederalTaxes`, `StateTaxes`, `Documents`, `Deductions`, `PaymentMethod`, and `Compensation` ([#3257](https://github.com/Gusto/embedded-react-sdk/issues/3257)). Each wrapper swapped its own card for its form with no awareness of the cards around it, so two of them could not share a page.

  **Migration:** render `EmployeeManagement.DashboardFlow` for the full employee experience, or render the exported card (for example `HomeAddressCard`) and show its edit form (for example `HomeAddressEditForm`) when the card emits its `*Requested` event, returning to the card on the form's submit or cancel event.

  ```tsx
  // Before
  <EmployeeManagement.HomeAddress employeeId={employeeId} onEvent={onEvent} />

  // After
  <EmployeeManagement.DashboardFlow employeeId={employeeId} onEvent={onEvent} />
  ```

  - Rendering a success alert after a save is now up to you. `DashboardFlow` still shows its own.
  - The `employee/management/{profile,stateTaxes,paymentMethod,deductions,federalTaxes,compensation}/alertDismissed` events are removed.
  - The `alerts.*` translation keys in the `Employee.Management.Profile`, `StateTaxes`, `PaymentMethod`, `Deductions`, `FederalTaxes`, and `Compensation` namespaces are removed, so dictionary overrides that set them no longer have any effect. `DashboardFlow`'s alerts use the `Employee.Dashboard` namespace and are unchanged.
  - `PaymentMethod`'s `initialState` and `isAdmin` props have no direct replacement. For `initialState`, render the matching block directly: `PaymentMethodCard` for `'list'`, `PaymentMethodBankForm` for `'add'`, and `PaymentMethodSplitForm` for `'split'`. `isAdmin` was never read, so dropping it changes nothing.
  - For `Compensation`, render `CompensationCard` and show `CompensationEditForm`, `CompensationAddJobForm`, `CompensationAddAnotherJobForm`, or `CompensationHistory` for the card's matching `*Requested` event.

- `PayrollList` is now backed by the public `usePayrollList` hook, and the `payrollListHooks` unstable feature flag and `UNSTABLE_PayrollList` component are removed ([#2893](https://github.com/Gusto/embedded-react-sdk/issues/2893)). Use `PayrollList` directly.

### Features & Enhancements

- Add support for recording historical contractor payments, made outside of Gusto ([#3287](https://github.com/Gusto/embedded-react-sdk/issues/3287)). `ContractorManagement.PaymentsList` shows a "Record a historical payment" call to action. `ContractorManagement.PaymentFlow` routes that event to the `ContractorManagement.HistoricalPaymentFlow`. `CreateHistoricalPayment` and `HistoricalPaymentSummary` are also available as standalone blocks. This was previously available behind the `historicalPayments` unstable feature flag; the flag is removed and this is now the default behavior.
- Add the public `usePayrollList` hook, which exposes the payroll list's data, status, and `onSkip` / `onDelete` actions so you can build your own payroll list UI ([#2893](https://github.com/Gusto/embedded-react-sdk/issues/2893)). Every query error now reaches `errorHandling`, so `retryQueries` refetches as expected, and the `payroll/skipped` and `payroll/deleted` events now include the affected payroll in their payload.
- Reshape the alpha `CompanyManagement` blocks to follow the dashboard component architecture ([#3250](https://github.com/Gusto/embedded-react-sdk/issues/3250), [#3256](https://github.com/Gusto/embedded-react-sdk/issues/3256), [#3258](https://github.com/Gusto/embedded-react-sdk/issues/3258)):
  - Add `PayScheduleFlow`, `PayScheduleOverview`, `PayScheduleEditForm`, `PayScheduleCreateForm`, `PayScheduleAssignmentTypeSelect`, and `PayScheduleAssignmentForm`.
  - Add `LocationsFlow`, `LocationsList`, and `LocationForm`. `LocationsList` takes an opt-in `showContinueButton` prop.
  - Add `IndustryEditForm`, `FederalTaxesEditForm`, and `SignatoryEditForm`.
  - Remove the orchestrated `CompanyManagement.PaySchedule`, `Industry`, `FederalTaxes`, `Signatory`, and `Locations` blocks and the standalone `PayScheduleAssignment` wizard they replace.

### Fixes

- Fix several issues found in test fest for the Company Settings dashboard ([#3247](https://github.com/Gusto/embedded-react-sdk/issues/3247)):
  - Show a 9-digit message for invalid bank routing and account numbers.
  - Preselect the signatory title when the API returns it in a different casing.
  - Format tax rate and percent columns as percentages in rate history.
  - Show the company addresses list with the standard street formatting.
  - Add a back arrow to "Back to tax payments".
  - Add an empty state to "Manage tax rates" when a state has no rate groups.
- Show a readable name for every backend tax code in the tax liabilities table instead of the raw code ([#3247](https://github.com/Gusto/embedded-react-sdk/issues/3247), [#3280](https://github.com/Gusto/embedded-react-sdk/issues/3280))

### Chores & Maintenance

- Bump `@hookform/resolvers` and dev dependencies (`react-router-dom`, `@commitlint/cli`, `@commitlint/config-conventional`, `@storybook/addon-docs`, `@storybook/addon-onboarding`, `cspell`, `markdownlint-cli2`, `typescript-eslint`, `vite-plugin-checker`)
- Sync translations from Lokalise ([#3282](https://github.com/Gusto/embedded-react-sdk/issues/3282))

## [0.60.1](https://github.com/Gusto/embedded-react-sdk/compare/v0.60.0...v0.60.1) (2026-12-02)

### Fixes

- Fix missing horizontal padding on pagination inside a boxed `DataView` ([#3215](https://github.com/Gusto/embedded-react-sdk/issues/3215))
- Only offer off-cycle payment dates the API accepts ([#3216](https://github.com/Gusto/embedded-react-sdk/issues/3216))
- Stop calling payroll prepare once the payroll is submitted ([#3196](https://github.com/Gusto/embedded-react-sdk/issues/3196))
- Improve screen reader support for radio and checkbox groups, which are now named by their legend ([#3226](https://github.com/Gusto/embedded-react-sdk/issues/3226))
- Give row action menu buttons unique, row-specific accessible names, and name the menus "Actions" instead of "Menu" ([#3227](https://github.com/Gusto/embedded-react-sdk/issues/3227), [#3230](https://github.com/Gusto/embedded-react-sdk/issues/3230), [#3237](https://github.com/Gusto/embedded-react-sdk/issues/3237))
- Give card Edit and Manage buttons descriptive accessible names ([#3232](https://github.com/Gusto/embedded-react-sdk/issues/3232))
- Give paystub download buttons and the contractor W-9 download link unique, descriptive names ([#3231](https://github.com/Gusto/embedded-react-sdk/issues/3231), [#3240](https://github.com/Gusto/embedded-react-sdk/issues/3240))
- Mark up pagination as a navigation landmark with list markup ([#3228](https://github.com/Gusto/embedded-react-sdk/issues/3228))
- Hide decorative breadcrumb separators from screen readers ([#3234](https://github.com/Gusto/embedded-react-sdk/issues/3234))
- Name the date range filter popover dialog ([#3235](https://github.com/Gusto/embedded-react-sdk/issues/3235))
- Shorten the payroll summary table accessible name ([#3236](https://github.com/Gusto/embedded-react-sdk/issues/3236))
- Use "Status" as the hidden column header on the pay schedule list ([#3238](https://github.com/Gusto/embedded-react-sdk/issues/3238))
- Use correct heading levels on the Termination Summary, contractor document requirement titles, and gross pay amount ([#3225](https://github.com/Gusto/embedded-react-sdk/issues/3225), [#3223](https://github.com/Gusto/embedded-react-sdk/issues/3223), [#3233](https://github.com/Gusto/embedded-react-sdk/issues/3233))
- Use description list markup on the employee documents overview ([#3229](https://github.com/Gusto/embedded-react-sdk/issues/3229))
- Announce dynamic gross pay updates to screen readers ([#3224](https://github.com/Gusto/embedded-react-sdk/issues/3224))

### Chores & Maintenance

- Update dependencies including `i18next`, `@types/react`, and `@mswjs/interceptors` ([#3218](https://github.com/Gusto/embedded-react-sdk/issues/3218), [#3219](https://github.com/Gusto/embedded-react-sdk/issues/3219), [#3220](https://github.com/Gusto/embedded-react-sdk/issues/3220), [#3221](https://github.com/Gusto/embedded-react-sdk/issues/3221), [#3222](https://github.com/Gusto/embedded-react-sdk/issues/3222), [#3242](https://github.com/Gusto/embedded-react-sdk/issues/3242), [#3243](https://github.com/Gusto/embedded-react-sdk/issues/3243), [#3244](https://github.com/Gusto/embedded-react-sdk/issues/3244), [#3245](https://github.com/Gusto/embedded-react-sdk/issues/3245), [#3246](https://github.com/Gusto/embedded-react-sdk/issues/3246))

## [0.60.0](https://github.com/Gusto/embedded-react-sdk/compare/v0.59.2...v0.60.0) (2026-11-30)

### ⚠ BREAKING CHANGES

- In `EmployeeManagement.EmployeeList`, the "Edit employee" action for an employee who hasn't finished onboarding is now "Continue onboarding". For an employee who was invited to self-onboard, finished, and is awaiting admin review, it's now "Review employee". Both actions fire `employee/management/continueOnboarding` instead of `employee/update`, with `employeeId` and `onboardingStatus` in the event payload ([#3167](https://github.com/Gusto/embedded-react-sdk/issues/3167)).

  `EmployeeManagement.EmployeeListFlow` handles this event for you by rendering `EmployeeOnboarding.OnboardingExecutionFlow` for that employee, so no change is needed if you use the flow. If you render `EmployeeManagement.EmployeeList` on its own and handle its events in `onEvent`, handle both events. "Edit employee" still fires `employee/update` for employees who finished onboarding:

  ```tsx
  // Before
  onEvent={(eventType, data) => {
    if (eventType === componentEvents.EMPLOYEE_UPDATE) {
      openEmployee(data.employeeId)
    }
  }}

  // After
  onEvent={(eventType, data) => {
    if (eventType === componentEvents.EMPLOYEE_UPDATE) {
      // Employee finished onboarding (edit)
      openEmployee(data.employeeId)
    }
    if (eventType === componentEvents.EMPLOYEE_MANAGEMENT_CONTINUE_ONBOARDING) {
      // Employee still onboarding (continue or review)
      continueOnboarding(data.employeeId)
    }
  }}
  ```

### Features & Enhancements

- `EmployeeManagement.EmployeeList` now offers the same actions as `EmployeeOnboarding.EmployeeList` for employees who are still onboarding: "Continue onboarding", "Review employee", "Cancel self-onboarding" (with confirmation), and "Delete employee" (previously "Cancel onboarding"). "Edit employee" remains for employees who finished onboarding ([#3167](https://github.com/Gusto/embedded-react-sdk/issues/3167))

### Fixes

- Cap the upcoming payroll date range end date at 3 months out ([#3190](https://github.com/Gusto/embedded-react-sdk/issues/3190))
- Treat cleared fields as zero in contractor payments ([#3213](https://github.com/Gusto/embedded-react-sdk/issues/3213))
- Stabilize the `useSanitizedObservability` return value ([#3214](https://github.com/Gusto/embedded-react-sdk/issues/3214))

### Chores & Maintenance

- Bump dependencies (`@hookform/resolvers`, `dompurify`, `i18next`, `react-i18next`, `react-router-dom`) and dev tooling

## [0.59.2](https://github.com/Gusto/embedded-react-sdk/compare/v0.59.1...v0.59.2) (2026-11-24)

### Features & Enhancements

- Export `useContractorList` as a public hook ([#3143](https://github.com/Gusto/embedded-react-sdk/issues/3143))
- `Payroll.PayrollOverview`'s fast ACH blocker now shows an acceptance checkbox instead of a redundant radio button when there's only one unblock option ([#3135](https://github.com/Gusto/embedded-react-sdk/issues/3135))
- Add the alpha `CompanyManagement.FederalTaxes` block for reviewing and managing a company's federal tax setup. Gated behind the `companySettingsDashboard` flag in `UnstableFeatures` ([#3162](https://github.com/Gusto/embedded-react-sdk/issues/3162))
- Add the alpha `CompanyManagement.Locations` block for reviewing and managing a company's work locations. Gated behind the `companySettingsDashboard` flag in `UnstableFeatures` ([#3163](https://github.com/Gusto/embedded-react-sdk/issues/3163))

### Fixes

- Stop refetching queries when returning to the tab after a 401 ([#3179](https://github.com/Gusto/embedded-react-sdk/issues/3179))
- Mark the `features` config as internal ([#3188](https://github.com/Gusto/embedded-react-sdk/issues/3188))

### Chores & Maintenance

- Bump dependencies (`@hookform/resolvers`, `@mswjs/interceptors`, `@storybook/addon-a11y`, `@storybook/addon-docs`, `@storybook/addon-onboarding`, `@storybook/test-runner`, `@testing-library/user-event`, `@testing-library/jest-dom`, `@typescript-eslint/rule-tester`, `@vitest/coverage-v8`, `axe-core`, `cspell`, `dompurify`, `eslint-plugin-storybook`, `i18next`, `lint-staged`, `markdownlint-cli2`, `msw`, `react-i18next`, `typescript-eslint`, `vite-plugin-stylelint`, `vitest`)

## [0.59.1](https://github.com/Gusto/embedded-react-sdk/compare/v0.59.0...v0.59.1) (2026-11-17)

### Features & Enhancements

- Add the alpha `CompanyManagement.StateTaxes` flow and export `CompanyManagement.TaxRateManagement`, for reviewing a state's rate history and scheduling future SUI rate changes outside onboarding. `TaxRateManagement` emits a new `company/stateTaxes/rateScheduled` event, and `CompanyManagement.DashboardFlow`'s State taxes section now uses this flow. Gated behind the `companySettingsDashboard` flag in `UnstableFeatures` ([#3122](https://github.com/Gusto/embedded-react-sdk/issues/3122))
- Add the alpha `EmployeeManagement.CompensationHistory` view, showing an employee's past, current, and upcoming pay rates across all jobs. `EmployeeManagement.CompensationCard` gains a "View history" action when enabled. Gated behind the new `compensationHistory` flag in `UnstableFeatures` ([#3101](https://github.com/Gusto/embedded-react-sdk/issues/3101))

### Fixes

- Fix `PayrollOverview` showing a generic error when submitting a payroll whose calculation is out of date. It now recalculates in place, shows the refreshed totals with a notice of whether the total changed, and emits `runPayroll/recalculated` so the user can review and submit again ([#3129](https://github.com/Gusto/embedded-react-sdk/issues/3129))
- Fix default and boundary dates shifting by one day in timezones ahead of UTC (contractor start date, compensation effective date, and the contractor payments date range). Time off policy employee selection now relies on the API for eligibility instead of a client-side hire date check ([#3102](https://github.com/Gusto/embedded-react-sdk/issues/3102))

### Chores & Maintenance

- Bump runtime dependencies (`react-hook-form`)
- Bump dev dependencies (`@playwright/test`, `@storybook/*`, `@testing-library/user-event`, `@typescript-eslint/*`, `typescript-eslint`, `cspell`, `prettier`, `sass-embedded`, `vite`)
- Register `CompanyManagement` in the reference docs ([#3105](https://github.com/Gusto/embedded-react-sdk/issues/3105))

## [0.59.0](https://github.com/Gusto/embedded-react-sdk/compare/v0.58.1...v0.59.0) (2026-11-12)

### Breaking Changes

#### `ContractorManagement.ContractorListFlow` handles `contractor/rehire` itself ([#3029](https://github.com/Gusto/embedded-react-sdk/issues/3029))

Selecting "Rehire" on a dismissed contractor now opens the new `ContractorManagement.Rehire` step inside the flow. Before, the event passed through to `onEvent` with nothing rendered. If your handler opens its own rehire screen on `contractor/rehire`, both screens now open. Remove that handler, or mount `ContractorManagement.ContractorList` directly to keep owning the step.

```tsx
// Before
<ContractorManagement.ContractorListFlow
  companyId={companyId}
  onEvent={(eventType, data) => {
    if (eventType === componentEvents.CONTRACTOR_REHIRE) {
      openRehireScreen(data.contractorId)
    }
  }}
/>

// After: the flow renders the rehire step
<ContractorManagement.ContractorListFlow companyId={companyId} onEvent={onEvent} />
```

#### Contractor documents card view events can carry `formId` instead of `documentUuid` ([#3038](https://github.com/Gusto/embedded-react-sdk/issues/3038))

`ContractorManagement.DocumentsCard` now lists a contractor's 1099s alongside the W-9. The `contractor/management/documents/card/viewRequested` and `contractor/management/documents/card/viewed` events send `{ contractorId, formId }` for a 1099 row and `{ contractorId, documentUuid }` for a document row. Handlers that always read `documentUuid` get `undefined` for a 1099 row.

```tsx
// Before
if (eventType === componentEvents.CONTRACTOR_MANAGEMENT_DOCUMENTS_CARD_VIEWED) {
  handleDocumentViewed(data.documentUuid)
}

// After: branch on which key is present
if (eventType === componentEvents.CONTRACTOR_MANAGEMENT_DOCUMENTS_CARD_VIEWED) {
  if (data.formId) handleTaxFormViewed(data.formId)
  else handleDocumentViewed(data.documentUuid)
}
```

### Features & Enhancements

- Add `ContractorManagement.Rehire` and the `useContractorRehireForm` hook for scheduling a dismissed contractor's start date, with a new `contractor/rehire/scheduled` event. `useDismissal` is now exported too ([#3029](https://github.com/Gusto/embedded-react-sdk/issues/3029))
- Show recent payments on the contractor dashboard Pay tab ([#3039](https://github.com/Gusto/embedded-react-sdk/issues/3039))
- Show saved 4- and 5-digit NAICS codes in the industry selector. These used to render blank, so a classified company looked unclassified ([#3023](https://github.com/Gusto/embedded-react-sdk/issues/3023))
- Add the alpha `CompanyManagement.Dashboard` and `CompanyManagement.DashboardFlow` company settings hub, with `BankAccountCard` on the Pay tab, `TaxPaymentsCard` on the Taxes tab, and `SignatoryCard` on a new Documents tab. Gated behind the new `companySettingsDashboard` flag in `UnstableFeatures` ([#3058](https://github.com/Gusto/embedded-react-sdk/issues/3058), [#3066](https://github.com/Gusto/embedded-react-sdk/issues/3066), [#3087](https://github.com/Gusto/embedded-react-sdk/issues/3087), [#3088](https://github.com/Gusto/embedded-react-sdk/issues/3088))

### Fixes

- Fix `ContractorManagement.DocumentsCard` not showing a contractor's 1099s. Tokens without the `contractor_forms:read` scope still see the W-9 ([#3038](https://github.com/Gusto/embedded-react-sdk/issues/3038))
- Fix the pay date and submit-by time shown for unprocessed off-cycle payrolls, including dismissal payrolls ([#3093](https://github.com/Gusto/embedded-react-sdk/issues/3093))
- Fix child support deductions showing the wrong withholding amount. They now show the per-paycheck dollar amount when set, then the percentage ([#3094](https://github.com/Gusto/embedded-react-sdk/issues/3094))
- Fix `PayrollConfiguration` showing an error when an employee is terminated after the payroll was calculated ([#3104](https://github.com/Gusto/embedded-react-sdk/issues/3104))
- Fix the payroll employee editor failing to load when a company has a custom earning type with a category the SDK didn't recognize, and tolerate unrecognized payroll blocker types ([#3091](https://github.com/Gusto/embedded-react-sdk/issues/3091))

### Chores & Maintenance

- Upgrade `i18next` to 27 and `react-i18next` to 18 ([#3115](https://github.com/Gusto/embedded-react-sdk/issues/3115))
- Bump runtime dependencies (`@hookform/resolvers`)
- Bump dev dependencies (`@playwright/test`, `@storybook/*`, `cspell`, `dotenv`, `eslint-plugin-storybook`, `msw`, `sass-embedded`, `vite-plugin-checker`)
- Add a troubleshooting docs page covering SDK version headers, `406 invalid_api_version` errors, and CORS allowlists ([#3080](https://github.com/Gusto/embedded-react-sdk/issues/3080))

## [0.58.1](https://github.com/Gusto/embedded-react-sdk/compare/v0.58.0...v0.58.1) (2026-11-06)

### Features & Enhancements

- Show unused PTO hours on dismissal payrolls ([#3065](https://github.com/Gusto/embedded-react-sdk/issues/3065))

### Fixes

- Add a view action to `Company.DocumentList` for completed forms ([#3075](https://github.com/Gusto/embedded-react-sdk/issues/3075))
- Fix reimbursements not showing on RRoP when editing an employee without a bank account ([#3067](https://github.com/Gusto/embedded-react-sdk/issues/3067))
- Fix `EmployeeOnboarding.OnboardingFlow` getting stuck after clicking Continue ([#3076](https://github.com/Gusto/embedded-react-sdk/issues/3076))

### Chores & Maintenance

- Bump dev dependencies (`vitest`, `@storybook/*`, `eslint-plugin-storybook`, `release-it`, `sass-embedded`, `@microsoft/api-extractor`, `@mswjs/interceptors`, `globals`)
- Bump runtime dependencies (`@hookform/resolvers`, `i18next`, `react-i18next`, `react-router-dom`)

## [0.58.0](https://github.com/Gusto/embedded-react-sdk/compare/v0.57.3...v0.58.0) (2026-11-02)

### Breaking Changes

#### Removed `Payroll.TransitionFlow`, `Payroll.TransitionPayroll`, and `Payroll.TransitionCreation` ([#3030](https://github.com/Gusto/embedded-react-sdk/issues/3030))

The API now creates transition payrolls, so the SDK no longer has a creation step. These components are removed along with their props types, `TransitionCreationFormData`, the `Payroll.Transition` and `Payroll.TransitionCreation` translation namespaces, and the `transition/created` event (`componentEvents.TRANSITION_CREATED`).

Render `Payroll.PayrollFlow` to run transition payrolls. It routes them to `Payroll.TransitionConfiguration`, then to `PayrollConfiguration` and the rest of the execution steps.

```tsx
// Before
<Payroll.TransitionFlow
  companyId={companyId}
  startDate={startDate}
  endDate={endDate}
  payScheduleUuid={payScheduleUuid}
  onEvent={onEvent}
/>

// After
<Payroll.PayrollFlow companyId={companyId} onEvent={onEvent} />
```

If you compose the payroll screens yourself, render `Payroll.TransitionConfiguration` with the transition payroll's ID:

```tsx
<Payroll.TransitionConfiguration companyId={companyId} payrollId={payrollId} onEvent={onEvent} />
```

#### `PayrollList` emits `transition/payrollSelected` for transition payrolls ([#3021](https://github.com/Gusto/embedded-react-sdk/issues/3021))

Clicking a transition payroll row in `PayrollList` no longer emits `runPayroll/selected`. It now emits `transition/payrollSelected` with the same `{ payrollUuid, payPeriod }` payload.

```tsx
// Before
if (eventType === componentEvents.RUN_PAYROLL_SELECTED) {
  // fired for regular and transition payrolls
}

// After
if (eventType === componentEvents.RUN_PAYROLL_SELECTED) {
  // regular payrolls only
}
if (eventType === componentEvents.TRANSITION_PAYROLL_SELECTED) {
  // render Payroll.TransitionConfiguration with data.payrollUuid
}
```

#### Regular rate of pay graduated from `UnstableFeatures` to `Features` ([#3009](https://github.com/Gusto/embedded-react-sdk/issues/3009))

`GustoProvider` has a new `features` prop for released functionality that is on by default. `UnstableFeatures.payrollRegularRateOfPay` is replaced by `Features.regularRateOfPay`, which defaults to `true`. Only an explicit `false` turns it off. The `@alpha` `disableWorkweekStartDayEditing` prop is removed from `PaySchedule` and `usePayScheduleForm`.

```tsx
// Before: opt in
<GustoProvider config={config} unstableFeatures={{ payrollRegularRateOfPay: true }}>

// After: on by default. To opt out:
<GustoProvider config={config} features={{ regularRateOfPay: false }}>
```

### Features & Enhancements

- `Payroll.TransitionConfiguration` is now public. It updates the settings of an API-created transition payroll and hands off to `PayrollConfiguration` ([#3000](https://github.com/Gusto/embedded-react-sdk/issues/3000), [#3050](https://github.com/Gusto/embedded-react-sdk/issues/3050))
- `PayrollFlow` routes transition payrolls to `TransitionConfiguration`, then continues to `PayrollConfiguration` for the same payroll ([#3021](https://github.com/Gusto/embedded-react-sdk/issues/3021))
- The transition payroll alert lists every open transition payroll, with its own Run and Skip buttons. Run and skip events include the payroll ID. A calculated transition payroll offers Review and submit and emits `payroll/review` ([#3008](https://github.com/Gusto/embedded-react-sdk/issues/3008), [#3021](https://github.com/Gusto/embedded-react-sdk/issues/3021))
- The `PaySchedule` workweek start day API is now public ([#3009](https://github.com/Gusto/embedded-react-sdk/issues/3009))
- Payroll employee editors show approved PTO request hours separately from additional hours entered during payroll. Approved hours are read only. The headless payroll form exposes approved hours so custom editors can show the same split ([#2986](https://github.com/Gusto/embedded-react-sdk/issues/2986))
- Sort `ContractorManagement.ContractorList` by last name. `TableProps` gains optional `sortDescriptor` and `onSortChange` for sortable columns in custom component adapters ([#2997](https://github.com/Gusto/embedded-react-sdk/issues/2997))
- Add `getOptionDescription` to `RadioGroupHookField` for per-option descriptions ([#2996](https://github.com/Gusto/embedded-react-sdk/issues/2996))

### Fixes

- Prevent a fast double-click from submitting a composed form twice, which could create duplicate records such as a second job ([#3028](https://github.com/Gusto/embedded-react-sdk/issues/3028))
- Create dismissal payroll for the selected employee when two dismissed employees share a pay period ([#3024](https://github.com/Gusto/embedded-react-sdk/issues/3024))
- Default off-cycle payroll withholding to the company's pay schedule frequency instead of always every other week ([#3040](https://github.com/Gusto/embedded-react-sdk/issues/3040))
- Show the correct compensation type (for example "Salary/Eligible for overtime") on the single-job `Compensation` card ([#3042](https://github.com/Gusto/embedded-react-sdk/issues/3042))
- Show the compensation type for salaried employees in the payroll overview's Hours worked table ([#3031](https://github.com/Gusto/embedded-react-sdk/issues/3031))
- Show estimated total pay instead of $0.00 when the API leaves out gross pay ([#3025](https://github.com/Gusto/embedded-react-sdk/issues/3025))
- Stop a pay schedule with a `null` custom name from failing the whole pay schedule list ([#3049](https://github.com/Gusto/embedded-react-sdk/issues/3049))
- Let "View checks" submit after switching print check stock types with a cleared starting number ([#3032](https://github.com/Gusto/embedded-react-sdk/issues/3032))
- Remove the misleading Totals row from the payroll receipt's tax table. Lines like SDI and Paid Family Leave are not part of the tax debit, which the Debited section still shows ([#3027](https://github.com/Gusto/embedded-react-sdk/issues/3027))

### Chores & Maintenance

- Bump runtime dependencies (`i18next`, `react-i18next`) ([#3018](https://github.com/Gusto/embedded-react-sdk/issues/3018), [#3020](https://github.com/Gusto/embedded-react-sdk/issues/3020))
- Bump dev dependencies (`@microsoft/api-extractor`, `@mswjs/interceptors`, Storybook addons, `typescript-eslint`, `sass-embedded`, `pixelmatch`) ([#3044](https://github.com/Gusto/embedded-react-sdk/issues/3044), [#3036](https://github.com/Gusto/embedded-react-sdk/issues/3036), [#3045](https://github.com/Gusto/embedded-react-sdk/issues/3045), [#3035](https://github.com/Gusto/embedded-react-sdk/issues/3035), [#3034](https://github.com/Gusto/embedded-react-sdk/issues/3034), [#3033](https://github.com/Gusto/embedded-react-sdk/issues/3033), [#3047](https://github.com/Gusto/embedded-react-sdk/issues/3047), [#3037](https://github.com/Gusto/embedded-react-sdk/issues/3037), [#3043](https://github.com/Gusto/embedded-react-sdk/issues/3043), [#3019](https://github.com/Gusto/embedded-react-sdk/issues/3019))

## [0.57.3](https://github.com/Gusto/embedded-react-sdk/compare/v0.57.2...v0.57.3) (2026-10-27)

### Features & Enhancements

- Add department- and employee-level pay schedule assignment to the in-development `CompanyManagement.PaySchedule` flow. Released as `@alpha` behind the existing `managePaySchedules` flag in `UnstableFeatures` ([#2949](https://github.com/Gusto/embedded-react-sdk/issues/2949), [#2956](https://github.com/Gusto/embedded-react-sdk/issues/2956))

### Fixes

- Include reimbursements in the Total pay column shown before payroll calculation ([#3010](https://github.com/Gusto/embedded-react-sdk/issues/3010))
- Preserve pay schedule assignment selections when navigating back and forth between steps ([#2948](https://github.com/Gusto/embedded-react-sdk/issues/2948))
- Include the visible filter text, not just the icon label, in the date filter trigger's accessible name ([#2985](https://github.com/Gusto/embedded-react-sdk/issues/2985))
- Reduce redundant API calls on the contractor/employee self-onboarding `Landing` screen ([#2989](https://github.com/Gusto/embedded-react-sdk/issues/2989))

### Chores & Maintenance

- Bump `@gusto/embedded-api` from `0.3.1` to `0.3.2` ([#2988](https://github.com/Gusto/embedded-react-sdk/issues/2988))
- Bump `@hookform/resolvers` from `5.9.1` to `6.0.0` ([#2979](https://github.com/Gusto/embedded-react-sdk/issues/2979))
- Bump runtime dependencies (`i18next`, `react-i18next`, `react-hook-form`) ([#2983](https://github.com/Gusto/embedded-react-sdk/issues/2983), [#3003](https://github.com/Gusto/embedded-react-sdk/issues/3003), [#2993](https://github.com/Gusto/embedded-react-sdk/issues/2993), [#3004](https://github.com/Gusto/embedded-react-sdk/issues/3004), [#3015](https://github.com/Gusto/embedded-react-sdk/issues/3015), [#3014](https://github.com/Gusto/embedded-react-sdk/issues/3014))
- Bump dev dependencies (`storybook`, `typescript-eslint`, `dotenv`, `sass-embedded`, `vite`, `globals`, `@storybook/addon-onboarding`, docs site `vitest`, `postcss-selector-parser`, docs site `qs`)

## [0.57.2](https://github.com/Gusto/embedded-react-sdk/compare/v0.57.1...v0.57.2) (2026-10-22)

### Fixes

- Fix off-cycle and transition payroll dates being sent one day early for users in timezones ahead of UTC. Dates picked in `OffCycleCreation` and `TransitionCreation` are now sent exactly as picked ([#2976](https://github.com/Gusto/embedded-react-sdk/issues/2976))
- Fix the cancel payroll dialog crashing with `RangeError: timeZone is not supported` when the host app polyfills `Intl.DateTimeFormat`. The deadline in `PayrollOverview` and `PayrollHistory` now uses the SDK locale, and translations can place `{{time}}` and `{{date}}` separately. Existing `{{deadline}}` overrides keep working ([#2968](https://github.com/Gusto/embedded-react-sdk/issues/2968))
- Align the pay schedule management forms with design, including a "Run payroll by" deadline and a description for the first pay period end date ([#2947](https://github.com/Gusto/embedded-react-sdk/issues/2947))

### Chores & Maintenance

- Bump runtime dependencies (`i18next`, `react-i18next`) ([#2971](https://github.com/Gusto/embedded-react-sdk/issues/2971), [#2972](https://github.com/Gusto/embedded-react-sdk/issues/2972))
- Bump dev dependencies (`@playwright/test`, `@commitlint/cli`, `@storybook/addon-a11y`, `smol-toml`, docs site `launch-editor`)

## [0.57.1](https://github.com/Gusto/embedded-react-sdk/compare/v0.57.0...v0.57.1) (2026-10-21)

### Features & Enhancements

- Add `Payroll.TaxPaymentsFlow`, a tax payments hub with a payment list and detail view built on the tax payments endpoints. Released as `@alpha` behind the new `taxPayments` flag in `UnstableFeatures` ([#2872](https://github.com/Gusto/embedded-react-sdk/issues/2872))
- Show a recoverable screen instead of a hard error when a payroll is no longer calculated, so the payroll can be recalculated in place ([#2955](https://github.com/Gusto/embedded-react-sdk/issues/2955))

### Fixes

- Fix Payroll History crashing for a company when the API returns an off-cycle reason outside the documented enum (e.g. `Max out 401k`, `Other`) — those payrolls now render as generic off-cycle payrolls instead of failing response validation for the whole list ([#2919](https://github.com/Gusto/embedded-react-sdk/issues/2919))
- Fix "Payroll is not calculated" being thrown for processed payrolls that never run the calculate step — wage corrections, reversals, disability distributions, external payrolls, and tax reconciliations are now viewable ([#2922](https://github.com/Gusto/embedded-react-sdk/issues/2922))
- Block the exponent characters `e` / `E` in numeric `Input` fields. The DOM coerced a lone `e` to an empty string, so the value was silently dropped on save and the field reverted with no error. Sign keys (`+` / `-`) are unaffected ([#2847](https://github.com/Gusto/embedded-react-sdk/issues/2847))
- Only offer the cancel action on payrolls the API will actually accept for cancellation, instead of surfacing a cancel that fails server-side ([#2936](https://github.com/Gusto/embedded-react-sdk/issues/2936))
- Validate generated check URLs in `PrintChecksForm` before opening them ([#2937](https://github.com/Gusto/embedded-react-sdk/issues/2937))
- Show server-side field errors on `StateTaxesForm`, including value errors from every requirement set ([#2917](https://github.com/Gusto/embedded-react-sdk/issues/2917))
- Keep workweek inputs usable in Run Regular Payroll when a pay period has many workweek columns — inputs now have a fixed column width and the workweek tables scroll horizontally, instead of being crushed beside their adornments ([#2939](https://github.com/Gusto/embedded-react-sdk/issues/2939))
- Label `DataCards` footer values with their column titles when footers are keyed by column key (e.g. `PayrollOverview` totals), which previously rendered as bare values ([#2933](https://github.com/Gusto/embedded-react-sdk/issues/2933))

### Chores & Maintenance

- Bump runtime dependencies (`i18next`, `react-hook-form`, `robot3`, `dompurify`) ([#2929](https://github.com/Gusto/embedded-react-sdk/issues/2929), [#2945](https://github.com/Gusto/embedded-react-sdk/issues/2945), [#2931](https://github.com/Gusto/embedded-react-sdk/issues/2931), [#2961](https://github.com/Gusto/embedded-react-sdk/issues/2961), [#2927](https://github.com/Gusto/embedded-react-sdk/issues/2927))
- Bump dev dependencies (`vitest`, `typescript-eslint`, `prettier`, `sass-embedded`, `cspell`, `lint-staged`, `@microsoft/api-extractor`, `@testing-library/user-event`, Storybook packages, Playwright accessibility tooling)

## [0.57.0](https://github.com/Gusto/embedded-react-sdk/compare/v0.56.7...v0.57.0) (2026-10-15)

### ⚠ BREAKING CHANGES

- `customErrorSanitizer` and `customMetricSanitizer` (via `ObservabilityProvider`'s `sanitization` config) now run **inside** the SDK's own redaction instead of replacing it — your function receives already-redacted input, and its output is redacted again before being forwarded. Raw errors are stripped unless `includeRawError: true`, even if your sanitizer re-adds them, and this applies independently of `enabled: false`. Built-in sensitive-key coverage has also expanded ([#2908](https://github.com/Gusto/embedded-react-sdk/issues/2908))

  ```tsx
  // Before — sanitizer output was forwarded as-is, so returning the raw
  // error bypassed SDK redaction entirely.
  sanitization={{
    customErrorSanitizer: (error) => ({ ...error, raw: originalError }),
  }}

  // After — raw is stripped again after your sanitizer runs unless you opt in.
  sanitization={{
    includeRawError: true,
    customErrorSanitizer: (error) => ({ ...error, raw: originalError }),
  }}
  ```

### Features & Enhancements

- Add support for assignment by compensation type ([#2881](https://github.com/Gusto/embedded-react-sdk/issues/2881))

### Fixes

- Fix external payrolls incorrectly appearing in the payroll list and history ([#2909](https://github.com/Gusto/embedded-react-sdk/issues/2909))
- `@gusto/embedded-api` queries and mutations now run regardless of network state, instead of silently stalling when the browser reports itself offline ([#2895](https://github.com/Gusto/embedded-react-sdk/issues/2895))
- Trim whitespace from name fields and clarify the invalid-name error copy ([#2896](https://github.com/Gusto/embedded-react-sdk/issues/2896))
- Fix payroll employee edit defaults being skipped for employees with a `constructor`, `toString`, or other inherited `Object.prototype` key as their UUID ([#2900](https://github.com/Gusto/embedded-react-sdk/issues/2900))

### Chores & Maintenance

- Bump dev dependencies (`@internationalized/number`, `@playwright/test`, `@storybook/addon-a11y`, `@storybook/addon-onboarding`, `axe-core`, `cspell`, `eslint-plugin-tsdoc`, `vite`, `vite-plugin-dts`) ([#2907](https://github.com/Gusto/embedded-react-sdk/issues/2907), [#2905](https://github.com/Gusto/embedded-react-sdk/issues/2905), [#2912](https://github.com/Gusto/embedded-react-sdk/issues/2912), [#2903](https://github.com/Gusto/embedded-react-sdk/issues/2903), [#2914](https://github.com/Gusto/embedded-react-sdk/issues/2914), [#2851](https://github.com/Gusto/embedded-react-sdk/issues/2851), [#2904](https://github.com/Gusto/embedded-react-sdk/issues/2904), [#2915](https://github.com/Gusto/embedded-react-sdk/issues/2915), [#2913](https://github.com/Gusto/embedded-react-sdk/issues/2913))
- Bump `msw` to 3.0.3 ([#2916](https://github.com/Gusto/embedded-react-sdk/issues/2916))
- Bump `katex` in `/docs-site` ([#2891](https://github.com/Gusto/embedded-react-sdk/issues/2891))

## [0.56.7](https://github.com/Gusto/embedded-react-sdk/compare/v0.56.6...v0.56.7) (2026-10-13)

### Fixes

- Fix employees going missing from the payroll configuration screen when the API returns a deduction amount as a decimal string rather than a number. Prepare-payroll failures now surface as errors instead of silently rendering an incomplete employee list ([#2890](https://github.com/Gusto/embedded-react-sdk/issues/2890))

### Chores & Maintenance

- Bump `dompurify` to 3.4.16 ([#2888](https://github.com/Gusto/embedded-react-sdk/issues/2888))
- Bump dev dependencies (`prettier`, `typescript-eslint`, `sass-embedded`, `dotenv`) ([#2852](https://github.com/Gusto/embedded-react-sdk/issues/2852), [#2853](https://github.com/Gusto/embedded-react-sdk/issues/2853), [#2854](https://github.com/Gusto/embedded-react-sdk/issues/2854), [#2855](https://github.com/Gusto/embedded-react-sdk/issues/2855))
- Bump transitive dependencies for security advisories (`axios`, `brace-expansion`, `markdown-it`, `shell-quote`, `undici`, `qs`, `ip-address`, and others) ([#2857](https://github.com/Gusto/embedded-react-sdk/issues/2857), [#2858](https://github.com/Gusto/embedded-react-sdk/issues/2858), [#2888](https://github.com/Gusto/embedded-react-sdk/issues/2888), [#2889](https://github.com/Gusto/embedded-react-sdk/issues/2889))

## [0.56.6](https://github.com/Gusto/embedded-react-sdk/compare/v0.56.5...v0.56.6) (2026-10-12)

### Features & Enhancements

- Add the alpha `AutoPilotDialog` to `CompanyManagement.PaySchedule`'s overview, letting a company toggle AutoPilot for its pay schedule and see any blocking eligibility issues inline. Gated behind the `managePaySchedules` unstable feature flag ([#2871](https://github.com/Gusto/embedded-react-sdk/issues/2871))
- Add `isSelfOnboardingEnabled` and `withEmployeeI9` props to `EmployeeListFlow`, matching the options already available on the standalone onboarding flow ([#2885](https://github.com/Gusto/embedded-react-sdk/issues/2885))

### Fixes

- Stop stale alerts from persisting across payroll run screens after transitioning between states ([#2879](https://github.com/Gusto/embedded-react-sdk/issues/2879))
- Stop stale alerts from reappearing in the contractor payment information-request round-trip and on the wire-confirmation screen ([#2882](https://github.com/Gusto/embedded-react-sdk/issues/2882))

## [0.56.5](https://github.com/Gusto/embedded-react-sdk/compare/v0.56.4...v0.56.5) (2026-10-07)

### Features & Enhancements

- Add a standalone `Dismissal` component (via `useDismissal`) for scheduling a contractor's dismissal date. `ContractorListFlow`'s "Dismiss contractor" action now opens this flow instead of only emitting an event ([#2862](https://github.com/Gusto/embedded-react-sdk/issues/2862))
- Add an optional `DocumentEmbed` override to `ComponentsContext`, letting you replace the SDK's default PDF rendering — useful if your Content Security Policy can't allow `object-src`. Falls back to the existing rendering when no override is supplied ([#2876](https://github.com/Gusto/embedded-react-sdk/issues/2876))

### Fixes

- Show the receipt ID and the correct recipient name on the contractor payment receipt, sourced from the receipt payload itself ([#2867](https://github.com/Gusto/embedded-react-sdk/issues/2867))
- Cap payroll hours (99999) and reimbursement amounts (1,000,000) client-side to match server limits, so an out-of-range value is caught before submit instead of failing with a 422 ([#2870](https://github.com/Gusto/embedded-react-sdk/issues/2870))
- Allow breadcrumb navigation from the receipts screen back to overview, instead of silently no-opping ([#2878](https://github.com/Gusto/embedded-react-sdk/issues/2878))

## [0.56.4](https://github.com/Gusto/embedded-react-sdk/compare/v0.56.3...v0.56.4) (2026-10-02)

### Fixes

- Keep the required-field asterisk out of the field's accessible name, so screen readers no longer announce it as part of the label ([#2865](https://github.com/Gusto/embedded-react-sdk/issues/2865))

## [0.56.3](https://github.com/Gusto/embedded-react-sdk/compare/v0.56.2...v0.56.3) (2026-10-01)

### Features & Enhancements

- Mark required form fields with an asterisk (`*`) instead of appending an `(optional)` suffix to non-required fields. The asterisk is CSS-generated, so each field's accessible name is unchanged ([#2770](https://github.com/Gusto/embedded-react-sdk/issues/2770))
- Add the alpha `CompanyManagement.PaySchedule` component with `PayScheduleOverview`, surfacing a company's pay schedule name, frequency, and AutoPilot status. Gated behind the `managePaySchedules` unstable feature flag ([#2746](https://github.com/Gusto/embedded-react-sdk/issues/2746))
- Add the alpha `CompanyManagement.PayScheduleAssignment`, a standalone flow for assigning a single pay schedule (type selector, schedule picker with inline creation, and a review-and-submit step) that can be mounted directly or launched from `PayScheduleOverview` ([#2762](https://github.com/Gusto/embedded-react-sdk/issues/2762))

### Fixes

- Update the bundled `@gusto/embedded-api` client to stable `0.3.1` ([#2863](https://github.com/Gusto/embedded-react-sdk/issues/2863))
- Handle Gusto-created tax reconciliation payrolls, which have no pay period and previously crashed `PayrollOverview` and left blank dates in `PayrollHistory` ([#2859](https://github.com/Gusto/embedded-react-sdk/issues/2859))
- Prepare transition payrolls without sending an employee roster, which the API rejects for a transition payroll ([#2850](https://github.com/Gusto/embedded-react-sdk/issues/2850))
- Disable transition payroll actions while a payroll blocker exists ([#2848](https://github.com/Gusto/embedded-react-sdk/issues/2848))
- Strip leading zeros from payroll number inputs ([#2831](https://github.com/Gusto/embedded-react-sdk/issues/2831))
- Stop the RFI payroll-blocker screen from crashing on unauthorized or unknown data ([#2833](https://github.com/Gusto/embedded-react-sdk/issues/2833))
- Fix the Calculate button loading state in the gross-up modal ([#2718](https://github.com/Gusto/embedded-react-sdk/issues/2718))
- Hide pagination page-size options that would render identically to a smaller one ([#2856](https://github.com/Gusto/embedded-react-sdk/issues/2856))
- Show a friendly message for incomplete state tax requirement sets ([#2829](https://github.com/Gusto/embedded-react-sdk/issues/2829))

### Chores & Maintenance

- Bump dev dependencies (`typescript-eslint`, `dotenv`)
- Apply grouped Dependabot security updates ([#2837](https://github.com/Gusto/embedded-react-sdk/issues/2837), [#2838](https://github.com/Gusto/embedded-react-sdk/issues/2838))

## [0.56.2](https://github.com/Gusto/embedded-react-sdk/compare/v0.56.1...v0.56.2) (2026-09-25)

### Fixes

- Preserve edited hours when saving from the legacy `PayrollEditEmployee` editor by omitting stale per-workweek breakdowns from the update, so the hours you enter are the ones that persist ([#2839](https://github.com/Gusto/embedded-react-sdk/issues/2839))
- Clarify the overtime premium alert copy in `UNSTABLE_PayrollEditEmployee` to explain which earnings affect the overtime premium and that earnings for other periods belong on a separate off-cycle payroll ([#2795](https://github.com/Gusto/embedded-react-sdk/issues/2795))

### Chores & Maintenance

- Bump dev dependencies (`@commitlint/cli`, `react-error-boundary`, `tsx`, `vite-plugin-dts`)

## [0.56.1](https://github.com/Gusto/embedded-react-sdk/compare/v0.56.0...v0.56.1) (2026-09-22)

### Features & Enhancements

- Add `Payroll.TransitionPayroll`, a standalone block that resolves an existing transition payroll for a pay-schedule change (or creates one) and can be composed directly, and rework `Payroll.TransitionFlow` to build on it. `TransitionFlow` keeps its optional `payrollUuid` prop, and the `runPayroll/employee/edit` event now includes `payrollId`. ([#2822](https://github.com/Gusto/embedded-react-sdk/issues/2822))

### Fixes

- Handle the `partner_tos_not_accepted` payroll blocker so it surfaces correctly instead of failing on an unrecognized enum value ([#2825](https://github.com/Gusto/embedded-react-sdk/issues/2825))
- Submit `0` for a previously-loaded workweek cell that is cleared, so clearing a loaded value now persists instead of being dropped ([#2817](https://github.com/Gusto/embedded-react-sdk/issues/2817))

### Chores & Maintenance

- Sync translations from Lokalise ([#2800](https://github.com/Gusto/embedded-react-sdk/issues/2800))
- Bump dev dependencies (`dotenv`, `release-it`)

## [0.56.0](https://github.com/Gusto/embedded-react-sdk/compare/v0.55.8...v0.56.0) (2026-09-21)

### ⚠ Breaking Changes

- **The default portal container for SDK overlays (`Select`, `ComboBox`, `Menu`, `DatePicker`, `MultiSelectComboBox`) is no longer the SDK's in-place root element — it's now a dedicated root appended to `document.body`** ([#2808](https://github.com/Gusto/embedded-react-sdk/issues/2808)). This fixes overlays collapsing (`max-height: 0`) when a host page puts `position`, `transform`, `filter`, or `contain` on any ancestor between the SDK root and the viewport. Three things to check:

  - If you have CSS descendant selectors scoped to the SDK root that expect overlay content to render in-place (e.g. `.your-scope .GSDK [role="listbox"]`), they'll no longer match. Pass an explicit `portalContainer` to `GustoProvider` to restore in-place rendering:

    ```diff
     <GustoProvider
    -  config={config}
    +  config={config}
    +  portalContainer={myContainerRef.current}
     >
    ```

  - If you render the SDK inside a shadow root, `portalContainer` is now **required** — `document.body` sits outside every shadow boundary, so without one, overlays escape your shadow root's style encapsulation entirely.
  - The new default portal root carries both the `GSDK` and `GSDK-portal-root` classes. If you have a global `.GSDK { ... }` override on the host page, it now also reaches the portal root — scope it to `.GSDK:not(.GSDK-portal-root)` if that's not intended.

  See the [theming guide](https://github.com/Gusto/embedded-react-sdk/blob/main/docs/guides/theming.md) for details.

### Features & Enhancements

- `MultiSelectComboBox` accepts a `portalContainer` prop, matching `Select`, `ComboBox`, `Menu`, and `DatePicker` ([#2808](https://github.com/Gusto/embedded-react-sdk/issues/2808))

### Fixes

- Align payroll receipt sub-tables to full receipt width ([#2807](https://github.com/Gusto/embedded-react-sdk/issues/2807))
- Return to the employee list when exiting, cancelling, or completing an offboarding payroll launched from `TerminationFlow` ([#2814](https://github.com/Gusto/embedded-react-sdk/issues/2814))
- Show a "Last day" badge instead of the dismiss action for employees with a termination already scheduled, and expose the effective date via `useEmployeeList`'s new `EmployeeWithActions.pendingDismissalDate` field ([#2814](https://github.com/Gusto/embedded-react-sdk/issues/2814))
- Harden payroll polling against dropped notifications and inconclusive reads ([#2794](https://github.com/Gusto/embedded-react-sdk/issues/2794))
- Show a `$` symbol on the gross-up net amount field ([#2802](https://github.com/Gusto/embedded-react-sdk/issues/2802))
- Show a hint to calculate before applying in the gross-up modal ([#2804](https://github.com/Gusto/embedded-react-sdk/issues/2804))
- Apply `className` to the `Flex` root instead of an unstyled wrapper ([#2815](https://github.com/Gusto/embedded-react-sdk/issues/2815))
- Show the specific reason a payroll is blocked (e.g. a suspended company) when creating an off-cycle payroll, matching the detail already shown in the regular payroll flow ([#2816](https://github.com/Gusto/embedded-react-sdk/issues/2816))

### Chores & Maintenance

- Bump dev dependencies (`cspell`, `dotenv`, `eslint-plugin-tsdoc`, `prettier`, `react-router-dom`)

## [0.55.8](https://github.com/Gusto/embedded-react-sdk/compare/v0.55.7...v0.55.8) (2026-09-18)

### Features & Enhancements

- Group additional earnings by overtime impact in the edit-employee prototype, splitting by workweek only when overtime is added ([#2785](https://github.com/Gusto/embedded-react-sdk/issues/2785), [#2787](https://github.com/Gusto/embedded-react-sdk/issues/2787))
- Add a workweek start day to `CompanyOnboarding.PaySchedule` ([#2796](https://github.com/Gusto/embedded-react-sdk/issues/2796))

### Fixes

- Support the `className` prop consistently across all SDK components ([#2738](https://github.com/Gusto/embedded-react-sdk/issues/2738))
- Keep payroll review action buttons from overflowing at narrow widths ([#2608](https://github.com/Gusto/embedded-react-sdk/issues/2608))
- Fix employee name reflow at a 320px viewport width ([#2754](https://github.com/Gusto/embedded-react-sdk/issues/2754))
- Right-align the paystub column header with its download buttons ([#2788](https://github.com/Gusto/embedded-react-sdk/issues/2788))
- Default the payroll history end date to three months ahead ([#2792](https://github.com/Gusto/embedded-react-sdk/issues/2792))
- Include onboarded employees with future hire dates in payroll ([#2801](https://github.com/Gusto/embedded-react-sdk/issues/2801))
- Constrain the Cancel and Save actions in `UNSTABLE_PayrollEditEmployee` ([#2786](https://github.com/Gusto/embedded-react-sdk/issues/2786))
- Suppress the wire details loader on the payroll landing screen to avoid a double load ([#2793](https://github.com/Gusto/embedded-react-sdk/issues/2793))

### Chores & Maintenance

- Make `FieldCaption` an overridable component adapter ([#2769](https://github.com/Gusto/embedded-react-sdk/issues/2769))
- Bump dependencies (`react-hook-form`, `react-i18next`, `dompurify`, `sass-embedded`, `vitest`, `@vitest/coverage-v8`, `@testing-library/dom`, `@types/react-dom`, `@microsoft/api-extractor`, `cspell`, `eslint-plugin-storybook`, `yaml`, `release-it`, `@release-it/conventional-changelog`)

## [0.55.7](https://github.com/Gusto/embedded-react-sdk/compare/v0.55.6...v0.55.7) (2026-09-14)

### Features & Enhancements

- Add `ContractorListFlow`, a flow component for listing and managing a company's contractors ([#2694](https://github.com/Gusto/embedded-react-sdk/issues/2694))
- Send an `X-Gusto-SDK-Version` header on every API request so the installed SDK version is visible server-side ([#2737](https://github.com/Gusto/embedded-react-sdk/issues/2737))
- Continue building out the alpha `UNSTABLE_PayrollEditEmployee` component: rebuild the edit-employee UI on the new form hook, collapse overtime handling to a single flag, and add a workweek info alert ([#2748](https://github.com/Gusto/embedded-react-sdk/issues/2748), [#2747](https://github.com/Gusto/embedded-react-sdk/issues/2747), [#2755](https://github.com/Gusto/embedded-react-sdk/issues/2755), [#2757](https://github.com/Gusto/embedded-react-sdk/issues/2757))

### Fixes

- Fix an off-by-one week assignment where an unsplit whole-period payroll breakdown was pinned to week 1 ([#2740](https://github.com/Gusto/embedded-react-sdk/issues/2740))
- Hide the redundant visible "Status" column header label in data tables ([#2719](https://github.com/Gusto/embedded-react-sdk/issues/2719))
- Prevent an incomplete date range from being applied in the date range filter ([#2717](https://github.com/Gusto/embedded-react-sdk/issues/2717))
- Match legacy date bounds when selecting off-cycle payroll pay periods ([#2702](https://github.com/Gusto/embedded-react-sdk/issues/2702))
- Populate compensation type for employees who have no hourly line items ([#2722](https://github.com/Gusto/embedded-react-sdk/issues/2722))
- Strip raw API error bodies out of user-facing error messages ([#2735](https://github.com/Gusto/embedded-react-sdk/issues/2735))
- Commit the contractor list tab structure only once new data has loaded, avoiding a flash of stale tabs ([#2711](https://github.com/Gusto/embedded-react-sdk/issues/2711))
- Show a contractor's middle initial on the `DashboardFlow` overview ([#2709](https://github.com/Gusto/embedded-react-sdk/issues/2709))
- Accept a contractor first/last name that has surrounding whitespace instead of rejecting it ([#2707](https://github.com/Gusto/embedded-react-sdk/issues/2707))
- Fixes to the alpha `UNSTABLE_PayrollEditEmployee` component: invalidate the prepared payroll cache after save, match the reimbursement UI to the stable version, persist edited regular hours when adding overtime, remove non-dynamic gross pay, and render additional earnings as a single employee-level section ([#2728](https://github.com/Gusto/embedded-react-sdk/issues/2728), [#2756](https://github.com/Gusto/embedded-react-sdk/issues/2756), [#2758](https://github.com/Gusto/embedded-react-sdk/issues/2758), [#2761](https://github.com/Gusto/embedded-react-sdk/issues/2761), [#2768](https://github.com/Gusto/embedded-react-sdk/issues/2768))

### Chores & Maintenance

- Bump runtime dependencies (`i18next`, `@internationalized/date`, `@internationalized/number`)
- Bump dev dependencies (`typescript-eslint`, `@playwright/test`, `@storybook/*`, `sass-embedded`, `cspell`, `lint-staged`, `vite-plugin-dts`, `globals`, `@testing-library/user-event`, `@types/react-dom`)
- Apply grouped Dependabot security updates ([#2724](https://github.com/Gusto/embedded-react-sdk/issues/2724), [#2726](https://github.com/Gusto/embedded-react-sdk/issues/2726))

## [0.55.6](https://github.com/Gusto/embedded-react-sdk/compare/v0.55.5...v0.55.6) (2026-09-08)

### Fixes

- Default the payment method to check when an employee has no bank account on file ([#2683](https://github.com/Gusto/embedded-react-sdk/issues/2683))
- Give contractor row action-menu buttons a row-specific accessible name ([#2647](https://github.com/Gusto/embedded-react-sdk/issues/2647))
- Add an accessible label to the completed-step checkmark icon ([#2672](https://github.com/Gusto/embedded-react-sdk/issues/2672))
- Freeze `PaySchedule`'s initial routing decision so it no longer changes mid-flow ([#2703](https://github.com/Gusto/embedded-react-sdk/issues/2703))
- Right-align numeric `DataView` columns (currency, hours, tax rate) that aren't the last column in the table ([#2648](https://github.com/Gusto/embedded-react-sdk/issues/2648))
- Add helper text under the off-cycle Payment date ([#2701](https://github.com/Gusto/embedded-react-sdk/issues/2701))
- Recover from a failed payroll calculation instead of stalling forever ([#2700](https://github.com/Gusto/embedded-react-sdk/issues/2700))
- Include reimbursements in the employee take-home Payment total ([#2699](https://github.com/Gusto/embedded-react-sdk/issues/2699))
- Persist `0` when an additional-earning field is cleared instead of dropping it ([#2649](https://github.com/Gusto/embedded-react-sdk/issues/2649))
- Make the cancel payroll dialog describe cancelling ([#2652](https://github.com/Gusto/embedded-react-sdk/issues/2652))
- Fix payroll calculation, submission, and check-generation screens getting stuck (e.g. an unresolving "Loading payroll..." state) when a status update was missed ([#2715](https://github.com/Gusto/embedded-react-sdk/issues/2715))
- Cap the hourly rate input at the server's inline validation limit ([#2710](https://github.com/Gusto/embedded-react-sdk/issues/2710))
- Save a contractor's email address when edited from the management Profile form ([#2696](https://github.com/Gusto/embedded-react-sdk/issues/2696))

### Chores & Maintenance

- Bump `@gusto/embedded-api` to `0.3.0-rc.2` ([#2678](https://github.com/Gusto/embedded-react-sdk/issues/2678))
- Bump dependencies (`react-error-boundary`, `react-hook-form`)
- Bump dev dependencies (`react-router-dom`, `@typescript-eslint/parser`, `typescript-eslint`, `json-schema-to-typescript`, `lint-staged`, `tsx`)

## [0.55.5](https://github.com/Gusto/embedded-react-sdk/compare/v0.55.4...v0.55.5) (2026-08-31)

### Fixes

- Fix `InformationRequests` modal visibility so it is driven by the component's state machine ([#2662](https://github.com/Gusto/embedded-react-sdk/issues/2662))

## [0.55.4](https://github.com/Gusto/embedded-react-sdk/compare/v0.55.3...v0.55.4) (2026-08-31)

### Features & Enhancements

- Add explanatory copy for tax withholding and a disclaimer note for off-cycle payrolls ([#2618](https://github.com/Gusto/embedded-react-sdk/issues/2618))

### Fixes

- Add Suspense boundaries so components no longer throw a React error while i18n resources are loading ([#2654](https://github.com/Gusto/embedded-react-sdk/issues/2654))
- Fix reimbursement amount validation ([#2630](https://github.com/Gusto/embedded-react-sdk/issues/2630))
- Fix duplicate requirement keys colliding in the tax rate history so each entry is handled independently ([#2637](https://github.com/Gusto/embedded-react-sdk/issues/2637))
- Correctly evaluate conditional (`applicable_if`) fields against non-editable sibling fields ([#2636](https://github.com/Gusto/embedded-react-sdk/issues/2636))
- Show a loading indicator during data grid pagination transitions ([#2638](https://github.com/Gusto/embedded-react-sdk/issues/2638))
- Show a loading indicator while a paystub downloads in `PayrollOverview` ([#2653](https://github.com/Gusto/embedded-react-sdk/issues/2653))
- Prevent re-preparing a payroll from wiping an already-completed calculation ([#2656](https://github.com/Gusto/embedded-react-sdk/issues/2656))
- Keep the current page visible during paginated list navigation instead of showing a loading fallback on every page change ([#2639](https://github.com/Gusto/embedded-react-sdk/issues/2639))
- Disable invalid payment dates in the off-cycle payroll date picker ([#2650](https://github.com/Gusto/embedded-react-sdk/issues/2650))
- Reject negative additional-earning amounts before submit ([#2651](https://github.com/Gusto/embedded-react-sdk/issues/2651))

### Chores & Maintenance

- Bump dependencies (`react-hook-form`, `react-i18next`, `dompurify`, `sass-embedded`, `@storybook/*`, `@testing-library/*`, `@types/react-dom`, `@typescript-eslint/*`, `eslint-plugin-storybook`, `cspell`)

## [0.55.3](https://github.com/Gusto/embedded-react-sdk/compare/v0.55.2...v0.55.3) (2026-08-24)

### Features & Enhancements

- Add a `readOnly` prop to `PayrollOverview` to hide the edit and cancel actions while keeping submit and receipt/paystub actions available, for read-only payroll review deep links ([#2616](https://github.com/Gusto/embedded-react-sdk/issues/2616))
- Increase the default pagination page size from 10 to 25 in `PayrollConfiguration` and `PayrollOverview` employee tables ([#2614](https://github.com/Gusto/embedded-react-sdk/issues/2614))
- Add partner dictionary overrides for form descriptions ([#2613](https://github.com/Gusto/embedded-react-sdk/issues/2613))
- Show employee job titles in the off-cycle payroll employee picker ([#2617](https://github.com/Gusto/embedded-react-sdk/issues/2617))

### Fixes

- Always show the payroll deadline banner, regardless of payment method ([#2611](https://github.com/Gusto/embedded-react-sdk/issues/2611))
- Fix a validation error when updating an employee's hire date while a secondary job has a future-dated effective date ([#2628](https://github.com/Gusto/embedded-react-sdk/issues/2628))

### Chores & Maintenance

- Bump dev dependencies (`@microsoft/api-extractor`, `@storybook/addon-a11y`, `@vitest/coverage-v8`)

## [0.55.2](https://github.com/Gusto/embedded-react-sdk/compare/v0.55.1...v0.55.2) (2026-08-21)

### Features & Enhancements

- Add `PrintChecks` component for generating and printing payroll checks, embedded in `PayrollOverview` with a banner prompt and full form/summary/failure screens ([#2584](https://github.com/Gusto/embedded-react-sdk/issues/2584), [#2585](https://github.com/Gusto/embedded-react-sdk/issues/2585), [#2586](https://github.com/Gusto/embedded-react-sdk/issues/2586), [#2587](https://github.com/Gusto/embedded-react-sdk/issues/2587), [#2588](https://github.com/Gusto/embedded-react-sdk/issues/2588))
- Add `withOffcyclePayroll` prop to control off-cycle payroll CTA visibility in `PayrollLanding` ([#2612](https://github.com/Gusto/embedded-react-sdk/issues/2612))
- Make license text in payroll receipts a clickable link ([#2606](https://github.com/Gusto/embedded-react-sdk/issues/2606))

### Fixes

- Fix form validation incorrectly running base validators on dynamically excluded fields ([#2602](https://github.com/Gusto/embedded-react-sdk/issues/2602))
- Show an already-processed banner and cancel-only overview in `PayrollConfiguration` when the payroll has already been processed ([#2605](https://github.com/Gusto/embedded-react-sdk/issues/2605))
- Sort payroll employee lists alphabetically by last name ([#2607](https://github.com/Gusto/embedded-react-sdk/issues/2607))

### Chores & Maintenance

- Bump dev dependencies (`@hookform/resolvers`)

## [0.55.1](https://github.com/Gusto/embedded-react-sdk/compare/v0.55.0...v0.55.1) (2026-08-20)

### Features & Enhancements

- Add an opt-in `unstableFeatures` prop to `GustoProvider` for enabling alpha SDK functionality ahead of general availability ([#2583](https://github.com/Gusto/embedded-react-sdk/issues/2583))
- Add alpha support for recording historical contractor payments in `PaymentsFlow`, available via `unstableFeatures={{ historicalPayments: true }}` ([#2589](https://github.com/Gusto/embedded-react-sdk/issues/2589), [#2552](https://github.com/Gusto/embedded-react-sdk/issues/2552))

### Fixes

- Fix `AccountNumber` input to render the `metadata.prefix` value as an input adornment ([#2569](https://github.com/Gusto/embedded-react-sdk/issues/2569))
- Fix incorrect contractor payment totals ([#2596](https://github.com/Gusto/embedded-react-sdk/issues/2596))
- Fix select item selected-state styling to use the correct theme token ([#2582](https://github.com/Gusto/embedded-react-sdk/issues/2582))
- Remove duplicate `compensationRateFormats` translation key ([#2571](https://github.com/Gusto/embedded-react-sdk/issues/2571))

### Chores & Maintenance

- Bump dev dependencies (`@axe-core/playwright`, `@commitlint/cli`, `@commitlint/config-conventional`, `@hookform/resolvers`, `@storybook/*`, `@testing-library/user-event`, `@typescript-eslint/*`, `eslint-plugin-storybook`, `globals`, `mermaid`, `react-error-boundary`, `sass-embedded`, `tsx`, `typescript-eslint`)

## [0.55.0](https://github.com/Gusto/embedded-react-sdk/compare/v0.54.1...v0.55.0) (2026-08-13)

### Features & Enhancements

- Add optional `signatoryId` prop to `Company.OnboardingFlow`, forwarded to the document-signing step. When set and matching the company's current signatory, the SDK pre-populates form fields and enables document signing. ([#2561](https://github.com/Gusto/embedded-react-sdk/issues/2561))

### Chores & Maintenance

- Bump dev dependencies (`release-it`, `@testing-library/jest-dom`)

## [0.54.1](https://github.com/Gusto/embedded-react-sdk/compare/v0.54.0...v0.54.1) (2026-08-13)

- drop Cursor cloud agent step from publish workflow ([#2530](https://github.com/Gusto/embedded-react-sdk/issues/2530)) ([9fe07f1](https://github.com/Gusto/embedded-react-sdk/commit/9fe07f1c9517f85cd45238e8e5fa6cef48309588))

### Features & Enhancements

- **SDK-1128:** finish historical contractor payments end-to-end ([#2532](https://github.com/Gusto/embedded-react-sdk/issues/2532)) ([0893408](https://github.com/Gusto/embedded-react-sdk/commit/0893408c1191ea02d5d881a2f537434568208753))
- **SDK-484:** enforce accessibility testing in CI ([#2505](https://github.com/Gusto/embedded-react-sdk/issues/2505)) ([26f7e13](https://github.com/Gusto/embedded-react-sdk/commit/26f7e13e04e16316f57e0fe37d939a807363c7ef)), references [AxeBuilder#include](https://github.com/AxeBuilder/issues/include)

### Fixes

- contain flow-step i18n suspense within each component's boundary ([#2554](https://github.com/Gusto/embedded-react-sdk/issues/2554)) ([d5ee962](https://github.com/Gusto/embedded-react-sdk/commit/d5ee96231d0fd0f4955dcc44f96cc1b5e09dd529)), references [#426](https://github.com/Gusto/embedded-react-sdk/issues/426)
- require frequency option for twice-per-month pay schedules ([#2542](https://github.com/Gusto/embedded-react-sdk/issues/2542)) ([a539722](https://github.com/Gusto/embedded-react-sdk/commit/a5397224e0b6417caa3838c30f9bb6af402bcf5d))
- **SDK-484:** accessibility fixes surfaced by the axe testing gate ([#2521](https://github.com/Gusto/embedded-react-sdk/issues/2521)) ([487ff7e](https://github.com/Gusto/embedded-react-sdk/commit/487ff7e1781826ff50f0b6a00d5c8df5753df29b))

### Chores & Maintenance

- bump @hookform/resolvers from 5.5.7 to 5.6.0 ([#2518](https://github.com/Gusto/embedded-react-sdk/issues/2518)) ([a63add5](https://github.com/Gusto/embedded-react-sdk/commit/a63add5a416d0cb1f9df4bf4aa16af0cfaf315ef))
- bump @hookform/resolvers from 5.6.0 to 5.7.1 ([#2529](https://github.com/Gusto/embedded-react-sdk/issues/2529)) ([99c01fc](https://github.com/Gusto/embedded-react-sdk/commit/99c01fc77a7d62e73035da65a6e6855f9fe8d079))
- bump @storybook/addon-a11y from 10.5.5 to 10.5.7 ([#2547](https://github.com/Gusto/embedded-react-sdk/issues/2547)) ([b5afec6](https://github.com/Gusto/embedded-react-sdk/commit/b5afec6030a666743d44c82759f4f832b019e038))
- bump @storybook/addon-docs from 10.5.5 to 10.5.7 ([#2544](https://github.com/Gusto/embedded-react-sdk/issues/2544)) ([98527b9](https://github.com/Gusto/embedded-react-sdk/commit/98527b93d7662dc74db509e4680cb30f1c159d06))
- bump @storybook/addon-onboarding from 10.5.5 to 10.5.6 ([#2537](https://github.com/Gusto/embedded-react-sdk/issues/2537)) ([755a37f](https://github.com/Gusto/embedded-react-sdk/commit/755a37fe6aa768097915670766b5c1286e4b3c6d))
- bump @storybook/addon-onboarding from 10.5.6 to 10.5.7 ([#2548](https://github.com/Gusto/embedded-react-sdk/issues/2548)) ([7fba225](https://github.com/Gusto/embedded-react-sdk/commit/7fba225394c2c8005eb4e47958fee6219d4ee868))
- bump @storybook/react-vite from 10.5.5 to 10.5.7 ([#2551](https://github.com/Gusto/embedded-react-sdk/issues/2551)) ([8870831](https://github.com/Gusto/embedded-react-sdk/commit/88708315d9b6b97c775e73bf198a3eda1add42bd))
- bump @testing-library/user-event from 14.6.1 to 14.6.3 ([#2535](https://github.com/Gusto/embedded-react-sdk/issues/2535)) ([76e7d11](https://github.com/Gusto/embedded-react-sdk/commit/76e7d11835c6cc20713eafb09090526e9b88b7fd))
- bump @typescript-eslint/parser from 8.65.0 to 8.66.0 ([#2543](https://github.com/Gusto/embedded-react-sdk/issues/2543)) ([95751a0](https://github.com/Gusto/embedded-react-sdk/commit/95751a04db73d3ba4f18d39281170684b17993cc))
- bump @typescript-eslint/rule-tester from 8.65.0 to 8.66.0 ([#2536](https://github.com/Gusto/embedded-react-sdk/issues/2536)) ([9614a32](https://github.com/Gusto/embedded-react-sdk/commit/9614a32e4d0396b1d450adf68f011b604e1745b3))
- bump axe-core from 4.12.1 to 4.13.0 ([#2550](https://github.com/Gusto/embedded-react-sdk/issues/2550)) ([2561442](https://github.com/Gusto/embedded-react-sdk/commit/25614426646bebfae2507fc0fbc6c968a5da56b1))
- bump dompurify from 3.4.12 to 3.4.13 in the npm_and_yarn group across 1 directory ([#2539](https://github.com/Gusto/embedded-react-sdk/issues/2539)) ([6bb146e](https://github.com/Gusto/embedded-react-sdk/commit/6bb146e14c0b679cd634ea84131ba40b30894a75))
- bump eslint-plugin-storybook from 10.5.5 to 10.5.7 ([#2549](https://github.com/Gusto/embedded-react-sdk/issues/2549)) ([f626d60](https://github.com/Gusto/embedded-react-sdk/commit/f626d6098b1d228e04e42dc199d5be0e918cf653))
- bump fast-uri from 3.1.4 to 3.1.5 in the npm_and_yarn group across 1 directory ([#2533](https://github.com/Gusto/embedded-react-sdk/issues/2533)) ([c5cb667](https://github.com/Gusto/embedded-react-sdk/commit/c5cb6676c916bc742605300c3e41bac5ff0d96b3))
- bump globals from 17.8.0 to 17.9.0 ([#2528](https://github.com/Gusto/embedded-react-sdk/issues/2528)) ([4ca919b](https://github.com/Gusto/embedded-react-sdk/commit/4ca919bf85cf1c459c78c0b475065a2fc451a9aa))
- bump react-hook-form from 7.84.0 to 7.85.0 ([#2553](https://github.com/Gusto/embedded-react-sdk/issues/2553)) ([9d78921](https://github.com/Gusto/embedded-react-sdk/commit/9d789215dfbe6d4d8a4768f3332b160aa846f1c3))
- bump the npm_and_yarn group across 1 directory with 2 updates ([#2534](https://github.com/Gusto/embedded-react-sdk/issues/2534)) ([7a3f00e](https://github.com/Gusto/embedded-react-sdk/commit/7a3f00ef48a9c56cfceaeafc8aea69f288328d44))
- bump the npm_and_yarn group across 1 directory with 2 updates ([#2541](https://github.com/Gusto/embedded-react-sdk/issues/2541)) ([b8c7f3f](https://github.com/Gusto/embedded-react-sdk/commit/b8c7f3fe9e7e2fcbb5dcec4a2be1cab207272ec3))
- bump tsx from 4.23.1 to 4.23.5 ([#2527](https://github.com/Gusto/embedded-react-sdk/issues/2527)) ([0ac287c](https://github.com/Gusto/embedded-react-sdk/commit/0ac287ca4fd2c14371b2bcc9ed3a68504b2777da))
- bump tsx from 4.23.5 to 4.23.11 ([#2546](https://github.com/Gusto/embedded-react-sdk/issues/2546)) ([1361d05](https://github.com/Gusto/embedded-react-sdk/commit/1361d0577194f18163d85fa74736bd41246c747e))
- bump typescript-eslint from 8.65.0 to 8.66.0 ([#2545](https://github.com/Gusto/embedded-react-sdk/issues/2545)) ([153745b](https://github.com/Gusto/embedded-react-sdk/commit/153745b83a2dff373ec1c0039f61d46e897fde44))

## [0.54.0](https://github.com/Gusto/embedded-react-sdk/compare/v0.53.0...v0.54.0) (2026-08-06)

### Features & Enhancements

- Added contractor management components under the `ContractorManagement` namespace, each with a read-only card and an edit form: `ContractorManagement.Profile`, `ContractorManagement.Address`, `ContractorManagement.PaymentMethod`, `ContractorManagement.Compensation`, and `ContractorManagement.DocumentsCard`. ([#2469](https://github.com/Gusto/embedded-react-sdk/issues/2469), [#2470](https://github.com/Gusto/embedded-react-sdk/issues/2470), [#2474](https://github.com/Gusto/embedded-react-sdk/issues/2474), [#2475](https://github.com/Gusto/embedded-react-sdk/issues/2475), [#2476](https://github.com/Gusto/embedded-react-sdk/issues/2476))
- Added a contractor dashboard — `ContractorManagement.Dashboard` and the orchestrated `ContractorManagement.DashboardFlow` — providing a tabbed overview that ties the contractor management surfaces together. ([#2477](https://github.com/Gusto/embedded-react-sdk/issues/2477))
- Added components for recording historical (off-platform) contractor payments: `ContractorManagement.HistoricalPaymentContractors` for selecting which contractors to include, and `ContractorManagement.HistoricalPaymentAmounts` for entering their amounts. ([#2500](https://github.com/Gusto/embedded-react-sdk/issues/2500), [#2511](https://github.com/Gusto/embedded-react-sdk/issues/2511))
- Hook-based components now honor a custom `LoaderComponent`, so your loading UI renders consistently across them. ([#2493](https://github.com/Gusto/embedded-react-sdk/issues/2493))

### Fixes

- Onboarding blocks (`Compensation`, `Deductions`, and `DocumentSigner`) no longer become unresponsive after their step-completion event fires. Previously, once a block signaled "done" it entered a terminal state, so its "Edit" and "Add another" actions silently stopped working until you navigated away from the block and back. ([#2522](https://github.com/Gusto/embedded-react-sdk/issues/2522))
- Fixed the W-9 TIN section copy in contractor onboarding to correctly reflect whether the contractor is an individual or a business. ([#2479](https://github.com/Gusto/embedded-react-sdk/issues/2479))
- `PayrollOverview` no longer throws when its `calculatedAt` value is momentarily stale right after a payroll is calculated. ([#2501](https://github.com/Gusto/embedded-react-sdk/issues/2501))
- Payroll landing and list views now stretch their columns to fill the available width instead of leaving unused horizontal space. ([#2523](https://github.com/Gusto/embedded-react-sdk/issues/2523))
- The `EmployeeList` row actions menu is now hidden for dismissed employees. ([#2480](https://github.com/Gusto/embedded-react-sdk/issues/2480))
- Company locations queries are now cached, avoiding a refetch on every mount. ([#2471](https://github.com/Gusto/embedded-react-sdk/issues/2471))
- Removed the "unprocessed" payroll status badge. ([#2426](https://github.com/Gusto/embedded-react-sdk/issues/2426))

### Chores & Maintenance

- Clarified the project license as Apache 2.0. ([#2519](https://github.com/Gusto/embedded-react-sdk/issues/2519))
- Bump runtime dependencies (`react-hook-form`, `react-router-dom`, `@hookform/resolvers`, `@internationalized/date`).
- Bump dev and build dependencies (`storybook` and its addons, `@playwright/test`, `release-it`, `@release-it/conventional-changelog`, `@vitejs/plugin-react-swc`, `vite-plugin-checker`, `lint-staged`, `@testing-library/jest-dom`, `jest-axe`, `@types/react`, `@types/react-dom`, `postcss`, `webpack-dev-server`, and related tooling).

## [0.53.0](https://github.com/Gusto/embedded-react-sdk/compare/v0.52.2...v0.53.0) (2026-07-24)

### ⚠ Breaking Changes

- **`BoxProps.children` is now optional** ([#2427](https://github.com/Gusto/embedded-react-sdk/issues/2427)). If you have a custom `Box` adapter with `children` typed as required, update it to accept `undefined`:

  ```diff
   interface BoxProps {
  -  children: ReactNode
  +  children?: ReactNode
   }
  ```

  Runtime behavior is unchanged — React renders nothing when `children` is `undefined`.

### Features & Enhancements

- `StateTaxes` gained a "Manage tax rates" view showing each state's effective-dated rate history (current, scheduled, and historical), with the ability to schedule a new rate for a future effective date. ([#2462](https://github.com/Gusto/embedded-react-sdk/issues/2462))
- `GustoProvider` and `GustoProviderCustomUIAdapter` accept a new `nonce` prop for partners with a strict `style-src 'nonce-…'` Content Security Policy, so the SDK's runtime-injected styles no longer require `unsafe-inline`. The nonce is also exposed to custom UI components via a new `useNonce` hook. ([#2191](https://github.com/Gusto/embedded-react-sdk/issues/2191))
- `PaymentMethod` onboarding now shows the bank account form inline when Direct Deposit is selected, instead of requiring an extra click to reveal it. ([#2420](https://github.com/Gusto/embedded-react-sdk/issues/2420))
- Added `ContractorManagement.ContractorList`, a tabbed (Active/Onboarding/Dismissed) contractor list for management flows with view, dismiss, rehire, and cancel-dismissal/cancel-rehire actions. ([#2443](https://github.com/Gusto/embedded-react-sdk/issues/2443))

### Fixes

- Fixed off-by-one date bugs across `DatePicker` defaults and date serialization, where dates near a timezone boundary could display or submit one day off. ([#2430](https://github.com/Gusto/embedded-react-sdk/issues/2430))
- Fixed an off-by-one bug in `StateTaxes`' effective date display. ([#2429](https://github.com/Gusto/embedded-react-sdk/issues/2429))
- The "Continue" button in `PaymentMethod` onboarding is now disabled when Direct Deposit is selected but no bank account has been added yet. ([#2419](https://github.com/Gusto/embedded-react-sdk/issues/2419))
- Field-level errors returned by the API are now cleared as soon as the user edits the field, instead of persisting until the next submit. ([#2415](https://github.com/Gusto/embedded-react-sdk/issues/2415))
- `BankAccount`, `DocumentSigner`, and `PaySchedule` no longer get stuck read-only after their "done" event fires — they remain editable, matching `StateTaxes`. ([#2428](https://github.com/Gusto/embedded-react-sdk/issues/2428))
- `PayrollList` filters now apply and display a sensible default date range instead of an empty one. ([#2441](https://github.com/Gusto/embedded-react-sdk/issues/2441))

### Chores & Maintenance

- Bump dev dependencies (`storybook` and its addons, `typescript-eslint`, `@typescript-eslint/rule-tester`, `@microsoft/api-extractor`, `prettier`, `markdownlint-cli2`, `eslint-plugin-storybook`, `axios`)
- Bump dependencies (`react-i18next`, `react-hook-form`, `js-yaml`, `shell-quote`)

## [0.52.2](https://github.com/Gusto/embedded-react-sdk/compare/v0.52.1...v0.52.2) (2026-07-17)

### Features & Enhancements

- The contractor W-9 signature form now shows an on-file SSN/EIN as a masked, disabled field with a "Change SSN"/"Change EIN" button, rather than exposing it as an editable value. ([#2406](https://github.com/Gusto/embedded-react-sdk/issues/2406))
- While a contractor is mid self-onboarding, the admin's contractor list menu no longer offers "Edit" — only "Cancel self-onboarding" and "Delete" — so the admin must cancel self-onboarding to regain edit access. ([#2407](https://github.com/Gusto/embedded-react-sdk/issues/2407))
- Admins editing a contractor's profile or address now see a warning when the contractor already has a signed W-9 on file, since the edit will require collecting an updated, signed W-9. ([#2394](https://github.com/Gusto/embedded-react-sdk/issues/2394))

### Fixes

- Fix `StateTaxes` getting stuck on the list view after clicking "Continue" — state rows are now still editable afterward instead of becoming permanently inert. ([#2416](https://github.com/Gusto/embedded-react-sdk/issues/2416))

### Chores & Maintenance

- Bump dev dependencies (`@typescript-eslint/parser`, `typescript-eslint`, `eslint-plugin-storybook`, `fuse.js`, `tsx`)

## [0.52.1](https://github.com/Gusto/embedded-react-sdk/compare/v0.52.0...v0.52.1) (2026-07-14)

### Features & Enhancements

- Contractor self-onboarding now mirrors the employee self-onboarding experience, giving contractors a guided flow to complete their own profile, address, and signature steps. ([#2385](https://github.com/Gusto/embedded-react-sdk/issues/2385))
- The Contractor `Submit` step now lets contractors download their signed W-9. ([#2392](https://github.com/Gusto/embedded-react-sdk/issues/2392))

### Fixes

- The contractor new hire report is now only triggered during the initial onboarding pass, so re-editing an already-onboarded contractor no longer re-files the report. ([#2386](https://github.com/Gusto/embedded-react-sdk/issues/2386))

### Chores & Maintenance

- Bump dev dependencies (`storybook` and its addons to 10.5.0, `eslint`, `@eslint/js`, `@typescript-eslint/rule-tester`, `@typescript-eslint/utils`)
- Bump dependencies (`dompurify`)

## [0.52.0](https://github.com/Gusto/embedded-react-sdk/compare/v0.51.2...v0.52.0) (2026-07-10)

### ⚠ Breaking Changes

- **`@gusto/embedded-api` is now pinned to the dated `v2026-06-15` package** ([#2371](https://github.com/Gusto/embedded-react-sdk/issues/2371)). Update your dependency and imports from `@gusto/embedded-api-v-2026-02-01` to `@gusto/embedded-api-v-2026-06-15`.
  - `EmployeeCompensations` money fields (`grossPay`, `netPay`, `checkAmount`) are now `string` instead of `number`.
  - `@gusto/embedded-api/models/components/payroll` was renamed to `@gusto/embedded-api/models/components/payrollshow`.
  - Company tax requirement records now report `setupStatus` instead of `setupComplete`.
  - A few exports were renamed: `WageType` → `ContractorWageType`, `SortOrder` → `QueryParamSortOrder`, `Include` → `GetV1CompaniesCompanyIdEmployeesQueryParamInclude`, `ContractorOnboardingStatus1` → `OnboardingStatus`.
- **`ApiProvider` and `ApiProviderProps` are no longer exported** ([#2376](https://github.com/Gusto/embedded-react-sdk/issues/2376)). If you composed the provider stack manually, use `GustoProvider` or `GustoProviderCustomUIAdapter` instead — both wrap `ApiProvider` internally.
- **`ObservabilityProvider`, `useObservability`, `ObservabilityProviderProps`, and `ObservabilityContextValue` are no longer exported** ([#2376](https://github.com/Gusto/embedded-react-sdk/issues/2376)). Configure observability via the `observability` field on the `config` prop passed to `GustoProvider` / `GustoProviderCustomUIAdapter` instead.
- **`GustoApiProps` (the props type for `GustoProvider`) was renamed to `GustoProviderProps`** ([#2376](https://github.com/Gusto/embedded-react-sdk/issues/2376)). The previous `GustoProviderProps` (props for `GustoProviderCustomUIAdapter`) was renamed to `GustoBaseProviderProps`. Update any direct references to these type names.

### Features & Enhancements

- Added `FormBox`, a UI primitive for grouping form sections, alongside the existing `Box` component. Override it via the component adapter like any other UI primitive. ([#2359](https://github.com/Gusto/embedded-react-sdk/issues/2359))
- `StateTaxes` and `StateTaxesList` accept a new `showContinueButton` prop (defaults to `true`) to hide the Continue button when either is embedded as a step inside a larger flow with its own navigation. ([#2381](https://github.com/Gusto/embedded-react-sdk/issues/2381))

### Fixes

- `OnboardingSummary` now shows confirmation copy instead of a "Missing requirements" checklist when an employee has been invited to self-onboard, since those steps are owned by the employee rather than the admin. ([#2369](https://github.com/Gusto/embedded-react-sdk/issues/2369))
- `Contractor.SignatureForm` now includes the "U.S. person" definition below the W-9 certification checklist. ([#2382](https://github.com/Gusto/embedded-react-sdk/issues/2382))

### Chores & Maintenance

- Bump dev dependencies (`@commitlint/cli`, `msw`, `prettier`, `ws`)
- Bump dependencies (`i18next`, `react-i18next`)

## [0.51.2](https://github.com/Gusto/embedded-react-sdk/compare/v0.51.1...v0.51.2) (2026-07-07)

### Fixes

- **Company:** prevent Enter key from cancelling State Taxes and Location edit forms ([#2361](https://github.com/Gusto/embedded-react-sdk/issues/2361)) ([343c78f](https://github.com/Gusto/embedded-react-sdk/commit/343c78f96ce8972cfe40eec992990bd7703411cb))
- **Contractor/DocumentsList:** key signature status off signedAt and guard unpreparable W-9s ([#2362](https://github.com/Gusto/embedded-react-sdk/issues/2362)) ([8191e91](https://github.com/Gusto/embedded-react-sdk/commit/8191e910885613cbb7e754f7227603986f4c8640))

## [0.51.1](https://github.com/Gusto/embedded-react-sdk/compare/v0.51.0...v0.51.1) (2026-07-07)

### Features & Enhancements

- The SDK now emits page-view analytics events through `gusto-analytics` ([#2347](https://github.com/Gusto/embedded-react-sdk/issues/2347))
- `Contractor.SignatureForm` groups the W-9 sections into distinct boxes and merges the consent into the signing step for a clearer layout ([#2357](https://github.com/Gusto/embedded-react-sdk/issues/2357))

### Chores & Maintenance

- Bump dev dependencies (`typescript-eslint`, `vitest`) ([#2352](https://github.com/Gusto/embedded-react-sdk/issues/2352), [#2353](https://github.com/Gusto/embedded-react-sdk/issues/2353), [#2354](https://github.com/Gusto/embedded-react-sdk/issues/2354), [#2355](https://github.com/Gusto/embedded-react-sdk/issues/2355), [#2356](https://github.com/Gusto/embedded-react-sdk/issues/2356))

## [0.51.0](https://github.com/Gusto/embedded-react-sdk/compare/v0.50.0...v0.51.0) (2026-07-06)

### ⚠ Breaking Changes

- **`@gusto/embedded-api` is now pinned to the dated `v2026-02-01` package** ([#2255](https://github.com/Gusto/embedded-react-sdk/issues/2255)). Update your dependency and imports from `@gusto/embedded-api` to `@gusto/embedded-api-v-2026-02-01`. The `react-query`, `models`, and `errors` subpaths are otherwise unchanged.

- **Form-hook APIs are now accessed through `form.Fields` and `form.getFormSubmissionValues()`.** The building blocks that used to be exported alongside each hook are no longer part of the public API — reach for them via the hook instead:
  - **Field components** (e.g. `NameField`, `RoutingNumberField`, `SignatureField`) and the raw `*HookField` primitives (`TextInputHookField`, `SelectHookField`, `CheckboxHookField`, `NumberInputHookField`, `DatePickerHookField`, `RadioGroupHookField`, `SwitchHookField`) → render them from `form.Fields`.
  - **`create*Schema` factories** (e.g. `createBankFormSchema`, `createJobSchema`, `createEmployeeDetailsSchema`) → removed; the hook builds and applies its schema internally.
  - **`*FormOutputs` types** (e.g. `BankFormOutputs`, `JobFormOutputs`) → removed; type `defaultValues` against the hook's `*FormData` type and read parsed values from `form.getFormSubmissionValues()`.

  ```tsx
  const { form } = useBankForm({ employeeId })
  const { Name, RoutingNumber, AccountNumber, AccountType } = form.Fields
  // render <Name />, <RoutingNumber />, etc.
  const values = form.getFormSubmissionValues() // typed as the hook's FormData
  ```

- **Some field-interface types were renamed to the `*FormFields` convention.** If you reference them directly, update the names:
  - `ContractorAddressFields` → `ContractorAddressFormFields`
  - `ContractorDetailsFields` → `ContractorDetailsFormFields`
  - `PayScheduleFields` → `PayScheduleFormFields`
  - `FederalTaxesFields` → `FederalTaxesFormFields`
  - `SignEmployeeFormFieldComponents` → `SignEmployeeFormFields`
  - `EmployeeDetailsFields` → `EmployeeDetailsFormFields`
  - `HomeAddressFields` → `HomeAddressFormFields`
  - `WorkAddressFields` → `WorkAddressFormFields`

- **`form.getFormSubmissionValues()` now returns the hook's typed `FormData`** instead of `Record<string, unknown>` ([#2341](https://github.com/Gusto/embedded-react-sdk/issues/2341)). Code that indexed arbitrary keys off the result may need updating to the concrete field names.

- **`EMAIL_REQUIRED_FOR_SELF_ONBOARDING` was removed from `EmployeeDetailsErrorCodes`** ([#2341](https://github.com/Gusto/embedded-react-sdk/issues/2341)). The `Fields.Email` `validationMessages` type is narrowed to `REQUIRED | INVALID_EMAIL`, and an empty email during self-onboarding now emits `REQUIRED`. Update any custom copy keyed on the old code.

### Features & Enhancements

- bump @gusto/embedded-api to v2026-02-01 ([#2255](https://github.com/Gusto/embedded-react-sdk/issues/2255)) ([75f7b0a](https://github.com/Gusto/embedded-react-sdk/commit/75f7b0ab7f42dfe660371a7d11c66fbf69254573))
- **Contractor.SignatureForm:** add contractor W-9 signature form component ([#2319](https://github.com/Gusto/embedded-react-sdk/issues/2319)) ([e998f5f](https://github.com/Gusto/embedded-react-sdk/commit/e998f5fe21a38a78a539d7ba1c2512ec49585220)), closes [#2321](https://github.com/Gusto/embedded-react-sdk/issues/2321)
- **ContractorOnboarding.SelfOnboardingFlow:** add contractor self-onboarding flow ([#2337](https://github.com/Gusto/embedded-react-sdk/issues/2337)) ([53c2b9b](https://github.com/Gusto/embedded-react-sdk/commit/53c2b9b155bcd97b0f65c7772dc7b5212208218f))
- **hooks:** extract precise fieldMetadata types ([#2341](https://github.com/Gusto/embedded-react-sdk/issues/2341)) ([6834988](https://github.com/Gusto/embedded-react-sdk/commit/6834988f8d3e8062d280bae3bffa3d1ad62a0ff3))
- **i18n:** browsable `Resources` reference with per-key English defaults ([#2327](https://github.com/Gusto/embedded-react-sdk/issues/2327)) ([c4edbc3](https://github.com/Gusto/embedded-react-sdk/commit/c4edbc39b763e4992ac9af4cd3728f0991173250))
- promotable conditional requiredness for form schemas ([#2336](https://github.com/Gusto/embedded-react-sdk/issues/2336)) ([37a65b1](https://github.com/Gusto/embedded-react-sdk/commit/37a65b1e3f40a3ddf850feda08376c7521a04c62))
- **sdk-app:** design comments tooling for internal review ([#2329](https://github.com/Gusto/embedded-react-sdk/issues/2329)) ([7ff40e5](https://github.com/Gusto/embedded-react-sdk/commit/7ff40e542fb661e1bfa62a84c1d5ed73b3d0bf89))
- **useContractorSignatureForm:** add contractor W-9 signature form hook ([#2318](https://github.com/Gusto/embedded-react-sdk/issues/2318)) ([f51a0e5](https://github.com/Gusto/embedded-react-sdk/commit/f51a0e5c70f8d6a0985a192807e3fc1d88d90d52))

### Fixes

- **Badge:** increase padding and use pill radius ([#2333](https://github.com/Gusto/embedded-react-sdk/issues/2333)) ([f7b1b5f](https://github.com/Gusto/embedded-react-sdk/commit/f7b1b5f6e8f8eab96d3781c3a5381789639a7d61))
- **Contractor/PaymentMethod:** tighten form field spacing ([#2343](https://github.com/Gusto/embedded-react-sdk/issues/2343)) ([55bdb7e](https://github.com/Gusto/embedded-react-sdk/commit/55bdb7e1c20d36376e7f8c917d953812a8425cdb))
- **Contractor:** align submit-button loading UX across onboarding ([#2344](https://github.com/Gusto/embedded-react-sdk/issues/2344)) ([da045db](https://github.com/Gusto/embedded-react-sdk/commit/da045db61f5eff90d7688da43f6ed9270324945f))
- **SDK-1075:** align admin missing-requirements UI with company onboarding overview ([#2334](https://github.com/Gusto/embedded-react-sdk/issues/2334)) ([9d9c09a](https://github.com/Gusto/embedded-react-sdk/commit/9d9c09a0bfe418d0df58312ab3a5f93f703cd5b7))
- **sdk-app:** register ContractorOnboarding.SelfOnboardingFlow entity requirements ([#2339](https://github.com/Gusto/embedded-react-sdk/issues/2339)) ([8931422](https://github.com/Gusto/embedded-react-sdk/commit/8931422424f03b38acceeb448d4d4169a02ee255))

### Chores & Maintenance

- add docs skills and update doc guides ([#2284](https://github.com/Gusto/embedded-react-sdk/issues/2284)) ([ed2f543](https://github.com/Gusto/embedded-react-sdk/commit/ed2f54395683c033e7460ec10313845b763900a9))
- allow search engine indexing ([#2330](https://github.com/Gusto/embedded-react-sdk/issues/2330)) ([84b5ba0](https://github.com/Gusto/embedded-react-sdk/commit/84b5ba06776aab27062c87160b3ccb02ad75e6fb))
- **ContractorOnboarding.SelfOnboardingFlow:** note isAdmin=false for standalone Profile ([#2340](https://github.com/Gusto/embedded-react-sdk/issues/2340)) ([e3659de](https://github.com/Gusto/embedded-react-sdk/commit/e3659deb561d94b0223c6cd6c20cf8f621b82734))
- **deps-dev:** bump markdownlint-cli2 from 0.22.1 to 0.23.0 ([#2331](https://github.com/Gusto/embedded-react-sdk/issues/2331)) ([7bec35a](https://github.com/Gusto/embedded-react-sdk/commit/7bec35aaab73e6097e1ee9141590dd1b63d0d7b9))
- **deps-dev:** bump tsx from 4.22.4 to 4.23.0 ([#2346](https://github.com/Gusto/embedded-react-sdk/issues/2346)) ([66629e9](https://github.com/Gusto/embedded-react-sdk/commit/66629e928693241b8ba7cd1028e3aaff1132036a))
- **deps:** bump react-hook-form from 7.80.0 to 7.81.0 ([#2345](https://github.com/Gusto/embedded-react-sdk/issues/2345)) ([423c769](https://github.com/Gusto/embedded-react-sdk/commit/423c7695720883aafec5b592ba2d5220d7e4a2d8))
- **OnboardingOverview:** use Box header for MissingRequirements title ([#2335](https://github.com/Gusto/embedded-react-sdk/issues/2335)) ([796b851](https://github.com/Gusto/embedded-react-sdk/commit/796b85178990bdd081fa42c6c75bab3c8c651dce))
- remove erroneously restored docs/hooks directory ([#2338](https://github.com/Gusto/embedded-react-sdk/issues/2338)) ([802c7c1](https://github.com/Gusto/embedded-react-sdk/commit/802c7c10000a8451850ce4246978d3bb70e05cbb))
- **SDK-1071:** reference-docs consistency & accuracy pass ([#2332](https://github.com/Gusto/embedded-react-sdk/issues/2332)) ([1ed7119](https://github.com/Gusto/embedded-react-sdk/commit/1ed71196cee29970dc5c07e2137b8d6cd67811b5))
- standardize form hooks on the exemplar shape and lock it with lint ([#2326](https://github.com/Gusto/embedded-react-sdk/issues/2326)) ([bf9cfb8](https://github.com/Gusto/embedded-react-sdk/commit/bf9cfb8fbfa5b7ea68e7df17ae6ab2211d208389))

## [0.50.0](https://github.com/Gusto/embedded-react-sdk/compare/v0.49.0...v0.50.0) (2026-07-01)

### ⚠ Breaking Changes

- **The field exports `NameField`, `RoutingNumberField`, `AccountNumberField`, `AccountTypeField`, and `ContractorPaymentMethodTypeField` have been removed** ([#2303](https://github.com/Gusto/embedded-react-sdk/issues/2303)). These fields depend on their form's context and were never functional when imported and rendered on their own, so this only affects direct imports of the symbols. Access them from the relevant hook's `form.Fields`, which wires up the required context:

  ```tsx
  const { form } = useContractorBankAccountForm({ contractorId })
  const { Name, RoutingNumber, AccountNumber, AccountType } = form.Fields
  // ...render <Name />, <RoutingNumber />, etc.

  const paymentMethodForm = useContractorPaymentMethodForm({ contractorId })
  const { Type } = paymentMethodForm.form.Fields // was ContractorPaymentMethodTypeField
  ```

### Features & Enhancements

- Add `useContractorBankAccountForm` and `useContractorPaymentMethodForm` hooks for building contractor payment-method and bank-account forms, each exposing its field components on `form.Fields` ([#2301](https://github.com/Gusto/embedded-react-sdk/issues/2301), [#2302](https://github.com/Gusto/embedded-react-sdk/issues/2302))
- `Contractor.PaymentMethod` now composes the new payment-method and bank-account hooks ([#2303](https://github.com/Gusto/embedded-react-sdk/issues/2303))
- Expand const-derived reference types and export `SDKErrorCategories` ([#2320](https://github.com/Gusto/embedded-react-sdk/issues/2320))

### Chores & Maintenance

- Bump `i18next` from 26.3.3 to 26.3.4 ([#2324](https://github.com/Gusto/embedded-react-sdk/issues/2324))
- Bump dev dependencies (`@commitlint/cli`, `@commitlint/config-conventional`, `typescript-eslint`)

## [0.49.0](https://github.com/Gusto/embedded-react-sdk/compare/v0.48.3...v0.49.0) (2026-06-30)

### ⚠ Breaking Changes

- **`ContractorProfile` / contractor `OnboardingFlow` `defaultValues` shape changed** (`ContractorProfileFormData`): `contractorType` is renamed to `type` (same `'Individual' | 'Business'` values), and `startDate` is now an ISO date string (`'YYYY-MM-DD'`) instead of a `Date`. All other keys are unchanged.

  ```tsx
  // Before
  <ContractorProfile
    defaultValues={{ contractorType: 'Individual', startDate: new Date('2024-02-15') }}
  />
  // After
  <ContractorProfile defaultValues={{ type: 'Individual', startDate: '2024-02-15' }} />
  ```

- **`placeholder` is now required on `Components.Select` and the `Fields.*` select wrappers** ([#2197](https://github.com/Gusto/embedded-react-sdk/issues/2197)). Partners overriding `Components.Select` or rendering hook-generated `Fields.X` selects must pass `placeholder`. Partner UI adapters that already accept `placeholder` only need to make the prop required in their own types.

### Features & Enhancements

- Add `showContinueButton` prop to `EmployeeList` ([#2216](https://github.com/Gusto/embedded-react-sdk/issues/2216))
- Add `Contractor.DocumentsList` component for listing contractor documents ([#2298](https://github.com/Gusto/embedded-react-sdk/issues/2298))
- Add contractor self-onboarding components: profile ([#2286](https://github.com/Gusto/embedded-react-sdk/issues/2286)), `Landing` ([#2283](https://github.com/Gusto/embedded-react-sdk/issues/2283)), and `OnboardingSummary` ([#2300](https://github.com/Gusto/embedded-react-sdk/issues/2300))
- Add `useContractorDetailsForm` hook ([#2275](https://github.com/Gusto/embedded-react-sdk/issues/2275)) and `useContractorAddressForm` hook ([#2280](https://github.com/Gusto/embedded-react-sdk/issues/2280))
- Support a value-aware function for `buildFormSchema` `excludeFields` ([#2272](https://github.com/Gusto/embedded-react-sdk/issues/2272))
- `StateTaxes`: respect `applicable_if` for conditional field visibility ([#2256](https://github.com/Gusto/embedded-react-sdk/issues/2256))
- Clarify contractor payment wage type and N/A columns ([#2240](https://github.com/Gusto/embedded-react-sdk/issues/2240))

### Fixes

- `ContractorPayments`: fix hours input not updating correctly ([#2267](https://github.com/Gusto/embedded-react-sdk/issues/2267))
- `ContractorPayments`: use the SDK `DatePicker` for the payment date input ([#2271](https://github.com/Gusto/embedded-react-sdk/issues/2271))
- `ContractorPayments`: align numeric columns and table footer ([#2225](https://github.com/Gusto/embedded-react-sdk/issues/2225))
- `ContractorPayments`: show the create CTA in the header when payments exist, and in the empty state otherwise ([#2215](https://github.com/Gusto/embedded-react-sdk/issues/2215), [#2222](https://github.com/Gusto/embedded-react-sdk/issues/2222))
- `PayrollOverview`: correct loading copy and gating in the run-payroll flow ([#2254](https://github.com/Gusto/embedded-react-sdk/issues/2254))
- `Modal`: inherit theme color and font-family inside the dialog ([#2259](https://github.com/Gusto/embedded-react-sdk/issues/2259))
- `Locations`: render address lines as stacked flex items ([#2227](https://github.com/Gusto/embedded-react-sdk/issues/2227))
- `PaymentStatement`: use the supporting-text variant and unwrap table cell text ([#2242](https://github.com/Gusto/embedded-react-sdk/issues/2242))
- `AdminProfile`: replace `switchFieldContainer` with the `Box` component ([#2253](https://github.com/Gusto/embedded-react-sdk/issues/2253))
- `Employee.EmploymentEligibility`: remove stray apostrophe in the noncitizen description ([#2314](https://github.com/Gusto/embedded-react-sdk/issues/2314))

### Chores & Maintenance

- Bump dev dependencies (`typescript-eslint` family, `@playwright/test`, `prettier`, `@commitlint/*`, `release-it`, `react-router-dom`, `vite-plugin-stylelint`, `lint-staged`, `globals`)
- Bump runtime dependencies (`i18next`, `react-hook-form`)

## [0.48.3](https://github.com/Gusto/embedded-react-sdk/compare/v0.48.2...v0.48.3) (2026-06-17)

### Features & Enhancements

- Export `LocationsList` component from `CompanyOnboarding` namespace ([#2198](https://github.com/Gusto/embedded-react-sdk/issues/2198))
- `PayrollReceipts` now displays formatted licensee phone numbers ([#2195](https://github.com/Gusto/embedded-react-sdk/issues/2195))

### Fixes

- Export `LocationsListProps` type from `CompanyOnboarding` namespace ([#2200](https://github.com/Gusto/embedded-react-sdk/issues/2200))

### Chores & Maintenance

- Add TSDoc comments to `Company` and `Contractor` namespaces ([#2187](https://github.com/Gusto/embedded-react-sdk/issues/2187), [#2170](https://github.com/Gusto/embedded-react-sdk/issues/2170))

## [0.48.2](https://github.com/Gusto/embedded-react-sdk/compare/v0.48.1...v0.48.2) (2026-06-17)

### Features & Enhancements

- **Employee:** export DocumentSigner sub-components from EmployeeOnboarding ([#2192](https://github.com/Gusto/embedded-react-sdk/issues/2192)) ([5749f99](https://github.com/Gusto/embedded-react-sdk/commit/5749f99d720bd7c0614d97bef8270020150b3ab5))

### Fixes

- **Payroll:** use EmptyData for PayrollList empty state ([#2189](https://github.com/Gusto/embedded-react-sdk/issues/2189)) ([ac0514a](https://github.com/Gusto/embedded-react-sdk/commit/ac0514a367445e308e128eeb688e1b6a381f992a))
- **TimeOff:** use empty data component for empty states ([#2188](https://github.com/Gusto/embedded-react-sdk/issues/2188)) ([890e155](https://github.com/Gusto/embedded-react-sdk/commit/890e15554306147ef042c5e753ef678ff81070c0))

### Chores & Maintenance

- add STANDALONE_PAGES routing to sdk-router (1/4) ([#2172](https://github.com/Gusto/embedded-react-sdk/issues/2172)) ([0442494](https://github.com/Gusto/embedded-react-sdk/commit/044249425647ccda5d3b1cc322262e163cc000f1))
- **deps-dev:** bump @storybook/react-vite from 10.4.4 to 10.4.6 ([#2185](https://github.com/Gusto/embedded-react-sdk/issues/2185)) ([6611fdc](https://github.com/Gusto/embedded-react-sdk/commit/6611fdc06e89c1e01f3029dbbe9310a1abfd5bff))
- **deps-dev:** bump @typescript-eslint/parser from 8.61.0 to 8.61.1 ([#2182](https://github.com/Gusto/embedded-react-sdk/issues/2182)) ([bd19b5f](https://github.com/Gusto/embedded-react-sdk/commit/bd19b5f89359252d92ffd5785e7ada92a093e880))
- **deps-dev:** bump @vitest/coverage-v8 from 4.1.8 to 4.1.9 ([#2183](https://github.com/Gusto/embedded-react-sdk/issues/2183)) ([e2174fa](https://github.com/Gusto/embedded-react-sdk/commit/e2174fa840b332f9bed3d10837e936e272f950ea))
- **deps-dev:** bump vitest from 4.1.8 to 4.1.9 ([#2184](https://github.com/Gusto/embedded-react-sdk/issues/2184)) ([0d1acf7](https://github.com/Gusto/embedded-react-sdk/commit/0d1acf744b7386cefa186825f74794170ee65fe7))
- **DocumentList:** unify empty and error states via EmptyData ([#2190](https://github.com/Gusto/embedded-react-sdk/issues/2190)) ([6324058](https://github.com/Gusto/embedded-react-sdk/commit/6324058d200a1b2a799dd59026743a454be847fa))
- export utility types, add TSDoc [@group](https://github.com/group) tags (2/4) ([#2173](https://github.com/Gusto/embedded-react-sdk/issues/2173)) ([75c3668](https://github.com/Gusto/embedded-react-sdk/commit/75c36685d8f562c4d270bc279a3115efba53e7b3))
- **tsdoc-backfill:** backfill Payroll ([#2181](https://github.com/Gusto/embedded-react-sdk/issues/2181)) ([32f226e](https://github.com/Gusto/embedded-react-sdk/commit/32f226e3f8284320dcf78f64d32bc492dc9579cb))
- **tsdoc-backfill:** backfill TimeOff ([#2179](https://github.com/Gusto/embedded-react-sdk/issues/2179)) ([e6d2c2b](https://github.com/Gusto/embedded-react-sdk/commit/e6d2c2b76d8041137346c4d675cc17dc85b366fa))

## [0.48.1](https://github.com/Gusto/embedded-react-sdk/compare/v0.48.0...v0.48.1) (2026-06-16)

### Fixes

- `Form` no longer enables native browser validation by default, so field-level validation and error messaging render consistently across browsers ([#2168](https://github.com/Gusto/embedded-react-sdk/issues/2168))
- `EmptyData` no longer falls back to a magnifying-glass illustration when none is provided ([#2169](https://github.com/Gusto/embedded-react-sdk/issues/2169))

### Chores & Maintenance

- Bump dev dependencies (`@playwright/test`, `@storybook/addon-a11y`, `@storybook/addon-docs`, `typescript-eslint`) and override transitive dependencies (`esbuild`, `js-yaml`, `markdown-it`, `uuid`, `@babel/core`) to clear security advisories ([#2155](https://github.com/Gusto/embedded-react-sdk/issues/2155), [#2152](https://github.com/Gusto/embedded-react-sdk/issues/2152), [#2154](https://github.com/Gusto/embedded-react-sdk/issues/2154), [#2153](https://github.com/Gusto/embedded-react-sdk/issues/2153), [#2156](https://github.com/Gusto/embedded-react-sdk/issues/2156), [#2157](https://github.com/Gusto/embedded-react-sdk/issues/2157), [#2159](https://github.com/Gusto/embedded-react-sdk/issues/2159), [#2162](https://github.com/Gusto/embedded-react-sdk/issues/2162), [#2163](https://github.com/Gusto/embedded-react-sdk/issues/2163), [#2166](https://github.com/Gusto/embedded-react-sdk/issues/2166))

## [0.48.0](https://github.com/Gusto/embedded-react-sdk/compare/v0.47.1...v0.48.0) (2026-06-15)

### Breaking Changes

#### Removed deprecated namespace exports: `Company`, `Employee`, `Contractor`, `GustoApiProvider` ([#2120](https://github.com/Gusto/embedded-react-sdk/issues/2120))

These umbrella exports have been removed in favor of the journey-based namespaces.

**`GustoApiProvider` → `GustoProvider`** (an alias since 0.8.0)

```tsx
// Before
import { GustoApiProvider } from '@gusto/embedded-react-sdk'
;<GustoApiProvider {...props} />

// After
import { GustoProvider } from '@gusto/embedded-react-sdk'
;<GustoProvider {...props} />
```

**`Company` → `CompanyOnboarding`**

```tsx
// Before
import { Company } from '@gusto/embedded-react-sdk'
;<Company.OnboardingFlow {...props} />

// After
import { CompanyOnboarding } from '@gusto/embedded-react-sdk'
;<CompanyOnboarding.OnboardingFlow {...props} />
```

**`Employee` → `EmployeeOnboarding` / `EmployeeManagement`**

Onboarding components live in `EmployeeOnboarding`; post-hire management components live in `EmployeeManagement`. Tax and address components exist in both namespaces — pick the one that matches your surface.

```tsx
// Before
import { Employee } from '@gusto/embedded-react-sdk'
;<Employee.Profile {...props} />
;<Employee.FederalTaxes {...props} />

// After
import { EmployeeOnboarding, EmployeeManagement } from '@gusto/embedded-react-sdk'
;<EmployeeManagement.Profile {...props} />
;<EmployeeOnboarding.FederalTaxes {...props} />
```

**`Contractor` → `ContractorOnboarding` / `ContractorManagement`**

Onboarding components (`OnboardingFlow`, `ContractorList`, `ContractorProfile`, `Address`, `PaymentMethod`, `NewHireReport`, `ContractorSubmit`) live in `ContractorOnboarding`. Payment components (`PaymentFlow`, `PaymentsList`, `CreatePayment`, `PaymentHistory`, `PaymentSummary`, `PaymentStatement`) live in the new `ContractorManagement` namespace.

```tsx
// Before
import { Contractor } from '@gusto/embedded-react-sdk'
;<Contractor.OnboardingFlow {...props} />
;<Contractor.PaymentFlow {...props} />

// After
import { ContractorOnboarding, ContractorManagement } from '@gusto/embedded-react-sdk'
;<ContractorOnboarding.OnboardingFlow {...props} />
;<ContractorManagement.PaymentFlow {...props} />
```

#### Removed deprecated `Employee.Taxes` component and `EMPLOYEE_TAXES_DONE` event ([#2098](https://github.com/Gusto/embedded-react-sdk/issues/2098))

Tax collection was split into separate federal and state components. The combined `Employee.Taxes` component, its i18n namespace, and the `EMPLOYEE_TAXES_DONE` event have been removed. The two components are now separate routing steps — `FederalTaxes` emits `EMPLOYEE_FEDERAL_TAXES_DONE`, and `StateTaxes` emits `EMPLOYEE_STATE_TAXES_DONE` when complete.

```tsx
// Before
import { Employee } from '@gusto/embedded-react-sdk'
;<Employee.Taxes employeeId={employeeId} onEvent={onEvent} />

// After
import { EmployeeOnboarding } from '@gusto/embedded-react-sdk'
;<EmployeeOnboarding.FederalTaxes employeeId={employeeId} onEvent={onEvent} />
;<EmployeeOnboarding.StateTaxes employeeId={employeeId} onEvent={onEvent} />
```

`EMPLOYEE_TAXES_DONE` → `EMPLOYEE_FEDERAL_TAXES_DONE` + `EMPLOYEE_STATE_TAXES_DONE`:

```tsx
// Before
if (event.eventType === componentEvents.EMPLOYEE_TAXES_DONE) {
  navigate('/next_step')
}

// After
if (event.eventType === componentEvents.EMPLOYEE_FEDERAL_TAXES_DONE) {
  navigate('/state_taxes')
}
// in the StateTaxes onEvent handler:
if (event.eventType === componentEvents.EMPLOYEE_STATE_TAXES_DONE) {
  navigate('/next_step')
}
```

#### `TimeOff.PolicySettings` is now the data-connected component ([#2119](https://github.com/Gusto/embedded-react-sdk/issues/2119))

`TimeOff.PolicySettings` now refers to the data-connected component, whose props are `{ policyId, mode?, onEvent }` (`PolicySettingsProps`). The presentational component is now exported as `TimeOff.PolicySettingsPresentation` with `PolicySettingsPresentationProps`.

```tsx
// Before — TimeOff.PolicySettings was the presentational component
import { TimeOff, type PolicySettingsProps } from '@gusto/embedded-react-sdk'
;<TimeOff.PolicySettings {...presentationalProps} />

// After — the presentational component is renamed
import { TimeOff, type PolicySettingsPresentationProps } from '@gusto/embedded-react-sdk'
;<TimeOff.PolicySettingsPresentation {...presentationalProps} />

// TimeOff.PolicySettings now fetches its own data
;<TimeOff.PolicySettings policyId={policyId} onEvent={onEvent} />
```

### Features & Enhancements

- Export the `useEmployeeList` hook for fetching and paginating a company's employees ([#2092](https://github.com/Gusto/embedded-react-sdk/issues/2092))
- **TimeOff:** Export the data-connected `TimeOff.PolicySettings` and `TimeOff.TimeOffPolicyDetail` blocks, each rendering and fetching from just `policyId` + `onEvent` ([#2119](https://github.com/Gusto/embedded-react-sdk/issues/2119))
- **Payroll:** Export the `DismissalPayPeriodSelection` block ([#2115](https://github.com/Gusto/embedded-react-sdk/issues/2115))
- **Employee:** Surface `PayrollOption` on the `EmployeeManagement` namespace ([#2117](https://github.com/Gusto/embedded-react-sdk/issues/2117))
- Render payroll reimbursements in a `DataView` with an empty-state CTA ([#2135](https://github.com/Gusto/embedded-react-sdk/issues/2135))

### Chores & Maintenance

- Bump `dompurify` (3.4.8 → 3.4.10) ([#2096](https://github.com/Gusto/embedded-react-sdk/issues/2096), [#2124](https://github.com/Gusto/embedded-react-sdk/issues/2124))
- Bump `react-hook-form` (7.78.0 → 7.79.0) ([#2125](https://github.com/Gusto/embedded-react-sdk/issues/2125))
- Bump dev and tooling dependencies (`storybook`, `@storybook/*`, `eslint-plugin-storybook`, `prettier`, `@types/react`, `@microsoft/api-extractor`, `axe-core`, `form-data`)

## [0.47.1](https://github.com/Gusto/embedded-react-sdk/compare/v0.47.0...v0.47.1) (2026-06-09)

### Features & Enhancements

- add create-design-prototype skill ([#2062](https://github.com/Gusto/embedded-react-sdk/issues/2062)) ([6618bfe](https://github.com/Gusto/embedded-react-sdk/commit/6618bfe44a1422706ad251c1674f09c0b546f368))
- re-export onboarding status constants from public entry ([#2080](https://github.com/Gusto/embedded-react-sdk/issues/2080)) ([64edd32](https://github.com/Gusto/embedded-react-sdk/commit/64edd323f2703a58bf58e61404cf2051c4c6caa6))

### Fixes

- tighten federal taxes form field spacing ([#2063](https://github.com/Gusto/embedded-react-sdk/issues/2063)) ([8644bee](https://github.com/Gusto/embedded-react-sdk/commit/8644bee5d7be93f472201f1066147b6490c1bf3c))

### Chores & Maintenance

- **deps-dev:** bump @microsoft/api-extractor from 7.58.7 to 7.58.8 ([#2070](https://github.com/Gusto/embedded-react-sdk/issues/2070)) ([e8153e5](https://github.com/Gusto/embedded-react-sdk/commit/e8153e53fb8597be925e35ccf90f9332b4c71fa8))
- **deps-dev:** bump @storybook/addon-docs from 10.4.1 to 10.4.2 ([#2071](https://github.com/Gusto/embedded-react-sdk/issues/2071)) ([1321422](https://github.com/Gusto/embedded-react-sdk/commit/132142240b23631601bc5da9edb6157fafa903fe))
- **deps-dev:** bump @typescript-eslint/rule-tester from 8.60.1 to 8.61.0 ([#2074](https://github.com/Gusto/embedded-react-sdk/issues/2074)) ([5ea4631](https://github.com/Gusto/embedded-react-sdk/commit/5ea463124eca514a514a44845d4583c1896daa06))
- **deps-dev:** bump @typescript-eslint/utils from 8.60.1 to 8.61.0 ([#2072](https://github.com/Gusto/embedded-react-sdk/issues/2072)) ([69080d8](https://github.com/Gusto/embedded-react-sdk/commit/69080d883513c5485883635ac39df957d3ce2d43))
- **deps-dev:** bump shell-quote from 1.8.3 to 1.8.4 in the npm_and_yarn group across 1 directory ([#2075](https://github.com/Gusto/embedded-react-sdk/issues/2075)) ([d8b3a5b](https://github.com/Gusto/embedded-react-sdk/commit/d8b3a5bc12ba829664f58a6e2aaad209ac27e042))
- **deps-dev:** bump typescript-eslint from 8.60.1 to 8.61.0 ([#2073](https://github.com/Gusto/embedded-react-sdk/issues/2073)) ([0f58397](https://github.com/Gusto/embedded-react-sdk/commit/0f58397965ecbceb74cc4785d2ea415ce0c42f73))
- move EmployeeDocuments export from EmployeeManagement to EmployeeOnboarding ([#2065](https://github.com/Gusto/embedded-react-sdk/issues/2065)) ([d07bd90](https://github.com/Gusto/embedded-react-sdk/commit/d07bd90b8d5e120d540d7e22a30d3717011b2ad0))
- **SDK-1010:** backfill phase 5 ([#2061](https://github.com/Gusto/embedded-react-sdk/issues/2061)) ([2a02b30](https://github.com/Gusto/embedded-react-sdk/commit/2a02b30597c37f846576a617330f7e84f7273909))
- **SDK-1011:** backfill phase 6 ([#2064](https://github.com/Gusto/embedded-react-sdk/issues/2064)) ([7d8a165](https://github.com/Gusto/embedded-react-sdk/commit/7d8a165f5656380f8fe9d0a088b704859b02939c))

## [0.47.0](https://github.com/Gusto/embedded-react-sdk/compare/v0.46.3...v0.47.0) (2026-06-08)

### Breaking Changes

- Compensation wage-label i18n keys were consolidated under a single source of truth. If you override compensation labels, update your translation overrides in the `Employee.Compensation` namespace ([#1984](https://github.com/Gusto/embedded-react-sdk/issues/1984)):

  ```diff
  - "Employee.Compensation.amount": "Compensation amount"
  - "Employee.Compensation.paymentUnitLabel": "Wage frequency"
  - "Employee.Compensation.management.wageLabel": "Wage"
  - "Employee.Compensation.management.wageFrequencyLabel": "Wage frequency"
  + "Employee.Compensation.wageLabel": "Wage"
  + "Employee.Compensation.wageFrequencyLabel": "Wage frequency"
  ```

  The Add and Management compensation forms now share these top-level `wageLabel` / `wageFrequencyLabel` keys (both display "Wage" instead of the former "Compensation amount").

### Features & Enhancements

- Extract every `DashboardFlow` card into a standalone, independently-consumable management block — `Profile`, `HomeAddress`, `WorkAddress`, `Compensation`, `Deductions`, `Documents`, `Paystubs`, `PaymentMethod`, and `Federal`/`State` taxes — so each can be embedded on its own ([#1976](https://github.com/Gusto/embedded-react-sdk/issues/1976), [#1992](https://github.com/Gusto/embedded-react-sdk/issues/1992), [#2007](https://github.com/Gusto/embedded-react-sdk/issues/2007), [#2036](https://github.com/Gusto/embedded-react-sdk/issues/2036), [#2008](https://github.com/Gusto/embedded-react-sdk/issues/2008), [#2030](https://github.com/Gusto/embedded-react-sdk/issues/2030), [#2011](https://github.com/Gusto/embedded-react-sdk/issues/2011), [#2006](https://github.com/Gusto/embedded-react-sdk/issues/2006), [#2022](https://github.com/Gusto/embedded-react-sdk/issues/2022), [#2021](https://github.com/Gusto/embedded-react-sdk/issues/2021))
- Add `OnboardingExecutionFlow` and skip the redundant employee list in `EmployeeListFlow` ([#1990](https://github.com/Gusto/embedded-react-sdk/issues/1990))
- Surface FLSA-aware alerts in compensation forms — commission-only federal-minimum-pay and minimum-wage warnings, plus an owner reasonable-salary reminder — via new `useCompensationForm` `status` flags (`showCommissionFederalMinimumPayAlert`, `showCommissionMinimumWageAlert`, `showOwnerSalaryAlert`). Wage and wage-frequency inputs are hidden for commission-only statuses ([#1984](https://github.com/Gusto/embedded-react-sdk/issues/1984))
- `PayrollList`: disable Run Payroll on regular rows while transition payrolls are pending ([#1989](https://github.com/Gusto/embedded-react-sdk/issues/1989))

### Fixes

- Surface home address submit errors inside the edit/create modal instead of at the page level ([#1993](https://github.com/Gusto/embedded-react-sdk/issues/1993))
- Pin the Current home address card to the active row ([#1985](https://github.com/Gusto/embedded-react-sdk/issues/1985))
- Show deduction cap fields consistently across the create and edit forms ([#1997](https://github.com/Gusto/embedded-react-sdk/issues/1997))
- Stop showing "0% per paycheck" for fixed-cap garnishments ([#1998](https://github.com/Gusto/embedded-react-sdk/issues/1998))
- Return to the dashboard after signing a document ([#1999](https://github.com/Gusto/embedded-react-sdk/issues/1999))
- Stop a failed PDF preview fetch from surfacing as a signing error ([#2032](https://github.com/Gusto/embedded-react-sdk/issues/2032))
- Align the onboarding compensation form layout and alert conditions with the management forms ([#2046](https://github.com/Gusto/embedded-react-sdk/issues/2046))
- Add clarifying copy to the remove-secondary-jobs warning ([#2005](https://github.com/Gusto/embedded-react-sdk/issues/2005))
- Remove the gap between tabs and table in the management employee list ([#2051](https://github.com/Gusto/embedded-react-sdk/issues/2051))

### Chores & Maintenance

- Upgrade to the `@gusto/embedded-api-v-2025-11-15` API package ([#1814](https://github.com/Gusto/embedded-react-sdk/issues/1814))
- Standardize management card loading with per-card Suspense boundaries and normalize `useCompensationManagement` return shape ([#2054](https://github.com/Gusto/embedded-react-sdk/issues/2054), [#2048](https://github.com/Gusto/embedded-react-sdk/issues/2048))
- Share PaymentMethod bank/split form bodies via an injected dictionary and give Profile/HomeAddress their own management i18n namespaces ([#2045](https://github.com/Gusto/embedded-react-sdk/issues/2045), [#2053](https://github.com/Gusto/embedded-react-sdk/issues/2053), [#2044](https://github.com/Gusto/embedded-react-sdk/issues/2044))
- Expand TSDoc coverage across models, internal hooks, and PaymentMethod docs ([#2043](https://github.com/Gusto/embedded-react-sdk/issues/2043))
- Bump dependencies (`react-hook-form`, `i18next`, `dompurify`, `vite`, `react-router-dom`, `typescript-eslint`, `@storybook/*`, `fuse.js`, `axe-core`, and others)

## [0.46.3](https://github.com/Gusto/embedded-react-sdk/compare/v0.46.2...v0.46.3) (2026-06-01)

### Features & Enhancements

- allow searching by department in add-employee tables (SDK-892) ([#1959](https://github.com/Gusto/embedded-react-sdk/issues/1959)) ([e610081](https://github.com/Gusto/embedded-react-sdk/commit/e61008103c4a7ab7317086704b3cc61fb9c8b584))
- **e2e:** reliability hardening — provisioning, loading waits, retries ([#1914](https://github.com/Gusto/embedded-react-sdk/issues/1914)) ([7356c6b](https://github.com/Gusto/embedded-react-sdk/commit/7356c6b94884312ed6a5bac25a6b2edf446a6291)), closes [employeeFlowDrivers#landOnEmployeeOnboardingHome](https://github.com/Gusto/employeeFlowDrivers/issues/landOnEmployeeOnboardingHome) [contractorFlowDrivers#reviewAndSubmitPayment](https://github.com/Gusto/contractorFlowDrivers/issues/reviewAndSubmitPayment) [payrollFlowDrivers#terminateAndRunDismissalPayroll](https://github.com/Gusto/payrollFlowDrivers/issues/terminateAndRunDismissalPayroll) [employeeFlowDrivers#runEmployeeTermination](https://github.com/Gusto/employeeFlowDrivers/issues/runEmployeeTermination) [#1](https://github.com/Gusto/embedded-react-sdk/issues/1) [#4](https://github.com/Gusto/embedded-react-sdk/issues/4) [#2](https://github.com/Gusto/embedded-react-sdk/issues/2) [#5](https://github.com/Gusto/embedded-react-sdk/issues/5)

### Fixes

- align wage frequency option copy between add and edit forms (SDK-974) ([#1957](https://github.com/Gusto/embedded-react-sdk/issues/1957)) ([c49aa0e](https://github.com/Gusto/embedded-react-sdk/commit/c49aa0ef298a2571395ba8bf5dfb48d4d7d9f7ee))
- always show reassignment warning on time off add employees view ([#1960](https://github.com/Gusto/embedded-react-sdk/issues/1960)) ([0d222f9](https://github.com/Gusto/embedded-react-sdk/commit/0d222f97c6925584bb31c56a9d8299131eb6aac7))
- clear stale compensation field errors when FLSA change disables them ([#1965](https://github.com/Gusto/embedded-react-sdk/issues/1965)) ([16cb010](https://github.com/Gusto/embedded-react-sdk/commit/16cb01048f4fff11ff9f92bc50628a20b3bd0ab0))
- **Dashboard:** close review modal when all pending changes are cancelled ([#1937](https://github.com/Gusto/embedded-react-sdk/issues/1937)) ([52edc54](https://github.com/Gusto/embedded-react-sdk/commit/52edc540e99a8ff128c363293e4b1b9613cad5c1))
- **dashboard:** show compensation.title (not job.title) on job & pay row ([#1975](https://github.com/Gusto/embedded-react-sdk/issues/1975)) ([aaaff5a](https://github.com/Gusto/embedded-react-sdk/commit/aaaff5afbce1eac97997fdd6f4439b4266d6ad4f))
- hide compensation Edit while a pending update exists (SDK-975) ([#1956](https://github.com/Gusto/embedded-react-sdk/issues/1956)) ([5e4bc87](https://github.com/Gusto/embedded-react-sdk/commit/5e4bc87a2dc31430a8091fee80256f7de15dc275))
- increase default pagination for add-employee flows (SDK-889) ([#1947](https://github.com/Gusto/embedded-react-sdk/issues/1947)) ([44d0540](https://github.com/Gusto/embedded-react-sdk/commit/44d0540b1bd67bcaf687a8b79a7bad8da45a1786))
- remove confirmation dialog from add employees view (SDK-977) ([#1958](https://github.com/Gusto/embedded-react-sdk/issues/1958)) ([c4dde85](https://github.com/Gusto/embedded-react-sdk/commit/c4dde85651669d5f83ecba051e005a893feb8a19))
- remove Flex container from job cell in employee dashboard ([#1961](https://github.com/Gusto/embedded-react-sdk/issues/1961)) ([c736551](https://github.com/Gusto/embedded-react-sdk/commit/c736551521644f67e45e3596bd2eabc3c4bc968e))
- remove Text wrapper from time off balance cell ([#1962](https://github.com/Gusto/embedded-react-sdk/issues/1962)) ([2c69e69](https://github.com/Gusto/embedded-react-sdk/commit/2c69e697daf699105d73e848a74db855a2360e08))
- render employee steady-state details with DescriptionList ([#1964](https://github.com/Gusto/embedded-react-sdk/issues/1964)) ([2e297db](https://github.com/Gusto/embedded-react-sdk/commit/2e297dbd381a11ddaad962dfad6a11d3d60608ac))
- **SDK-927:** require Start date in home address creation modal ([#1935](https://github.com/Gusto/embedded-react-sdk/issues/1935)) ([5d2be6c](https://github.com/Gusto/embedded-react-sdk/commit/5d2be6c9034f7f14aca39f0928a1fb156469d7a6))
- **SDK-928:** reset home address form state when closing the modal ([#1938](https://github.com/Gusto/embedded-react-sdk/issues/1938)) ([50f474d](https://github.com/Gusto/embedded-react-sdk/commit/50f474d434c40967732ec18d536e0055356b9820))
- **SDK-929:** keep home address modal open on invalid Save ([#1936](https://github.com/Gusto/embedded-react-sdk/issues/1936)) ([9dd04b4](https://github.com/Gusto/embedded-react-sdk/commit/9dd04b4ac8239e5cbf32a707bb59b0132b6b9518))
- **SDK-933:** track agency-required garnishment fields dynamically ([#1950](https://github.com/Gusto/embedded-react-sdk/issues/1950)) ([df6013c](https://github.com/Gusto/embedded-react-sdk/commit/df6013c30966bc1a3ae731e8923f3db5141794aa))
- **SDK-934:** stop double-encoding interpolated values in work address banner ([#1953](https://github.com/Gusto/embedded-react-sdk/issues/1953)) ([478d597](https://github.com/Gusto/embedded-react-sdk/commit/478d597907fd8d4d12fae28e2775e48b9082d8a2)), closes [#39](https://github.com/Gusto/embedded-react-sdk/issues/39)
- **SDK-935:** expose Start date in the home address Edit modal ([#1982](https://github.com/Gusto/embedded-react-sdk/issues/1982)) ([eab07d8](https://github.com/Gusto/embedded-react-sdk/commit/eab07d8d0e93a39fbab1c001130c802a0f8dde65))
- **SDK-936:** edit just-created home/work address without page-level loading ([#1939](https://github.com/Gusto/embedded-react-sdk/issues/1939)) ([64de9c8](https://github.com/Gusto/embedded-react-sdk/commit/64de9c8631169daf3ea1fb993ec8109d6601c8dc))
- **SDK-937:** switch Amount helper text when toggling Percentage / Fixed ([#1973](https://github.com/Gusto/embedded-react-sdk/issues/1973)) ([77602a7](https://github.com/Gusto/embedded-react-sdk/commit/77602a7e9374605127634670c2ecb06364c6ffab))
- **SDK-938:** show a format-specific message for invalid account numbers ([#1951](https://github.com/Gusto/embedded-react-sdk/issues/1951)) ([38a8db5](https://github.com/Gusto/embedded-react-sdk/commit/38a8db55eed510270aaeb1ea07c17a8a9686eea8))
- **SDK-940:** make Documents tab forms table flush with its container ([#1952](https://github.com/Gusto/embedded-react-sdk/issues/1952)) ([13c3a5f](https://github.com/Gusto/embedded-react-sdk/commit/13c3a5fa46bb5ccc3335447a90a1d25d38d29734))
- **SDK-942:** handle no-income-tax states in State taxes card and edit form ([#1954](https://github.com/Gusto/embedded-react-sdk/issues/1954)) ([aab92b3](https://github.com/Gusto/embedded-react-sdk/commit/aab92b312d738a20a39480fbf792ff6abc79aab5))
- **SDK-946:** remount DocumentViewer embed when the PDF url changes ([#1955](https://github.com/Gusto/embedded-react-sdk/issues/1955)) ([5222623](https://github.com/Gusto/embedded-react-sdk/commit/5222623df12c67bf24578cc771cfd9ee38528af6))
- **SDK-948:** hide PDF viewer black-flash behind page background ([#1974](https://github.com/Gusto/embedded-react-sdk/issues/1974)) ([6368a06](https://github.com/Gusto/embedded-react-sdk/commit/6368a060dfa044f4ad38a5e0f235f63ed4baf39e))
- **SDK-949:** select existing value when a NumberInput is focused ([#1971](https://github.com/Gusto/embedded-react-sdk/issues/1971)) ([77d7e08](https://github.com/Gusto/embedded-react-sdk/commit/77d7e0878ed2f815c91d95739b8be469f19d251f))
- **SDK-978:** preserve secondary compensation effective_date when primary hire_date changes ([#1972](https://github.com/Gusto/embedded-react-sdk/issues/1972)) ([38642f6](https://github.com/Gusto/embedded-react-sdk/commit/38642f67e3fe7d79a91e5404fa4b629d3b9853d2))
- use max-width to constrain starting balance input width (SDK-893) ([#1949](https://github.com/Gusto/embedded-react-sdk/issues/1949)) ([347aba5](https://github.com/Gusto/embedded-react-sdk/commit/347aba509d8118bef73b927421cfcd568a801821))

### Chores & Maintenance

- colorize ASCII art banners with Gusto coral ([#1966](https://github.com/Gusto/embedded-react-sdk/issues/1966)) ([e593d2c](https://github.com/Gusto/embedded-react-sdk/commit/e593d2c6e81d07aa7ebc6d27ff40bef759886fad)), closes [#F45D48](https://github.com/Gusto/embedded-react-sdk/issues/F45D48)
- **deps-dev:** bump @commitlint/config-conventional from 21.0.1 to 21.0.2 ([#1978](https://github.com/Gusto/embedded-react-sdk/issues/1978)) ([2f53edc](https://github.com/Gusto/embedded-react-sdk/commit/2f53edc90e9bae3fcc7f8c0f4e2bc209f23af6bc))
- **deps-dev:** bump @release-it/conventional-changelog from 11.0.0 to 11.0.1 ([#1979](https://github.com/Gusto/embedded-react-sdk/issues/1979)) ([7b7ae8f](https://github.com/Gusto/embedded-react-sdk/commit/7b7ae8fe79e1eef046248c71c05ef4ac62865eff))
- **deps-dev:** bump @storybook/addon-a11y from 10.4.0 to 10.4.1 ([#1931](https://github.com/Gusto/embedded-react-sdk/issues/1931)) ([3962ee5](https://github.com/Gusto/embedded-react-sdk/commit/3962ee543949d7f3dbdde71c6955e208f2bf87f6))
- **deps-dev:** bump @storybook/addon-docs from 10.4.0 to 10.4.1 ([#1927](https://github.com/Gusto/embedded-react-sdk/issues/1927)) ([90b9e7e](https://github.com/Gusto/embedded-react-sdk/commit/90b9e7e45fdaf054b5b92755ff110366af090a9d))
- **deps-dev:** bump @storybook/addon-onboarding from 10.4.0 to 10.4.1 ([#1925](https://github.com/Gusto/embedded-react-sdk/issues/1925)) ([dbdc532](https://github.com/Gusto/embedded-react-sdk/commit/dbdc532a3399e6e39b1390912fb2a32e3bd0c169))
- **deps-dev:** bump @storybook/react-vite from 10.4.0 to 10.4.1 ([#1929](https://github.com/Gusto/embedded-react-sdk/issues/1929)) ([465768d](https://github.com/Gusto/embedded-react-sdk/commit/465768d18e23431f4733816b6713960c7a9aeea2))
- **deps-dev:** bump eslint-plugin-storybook from 10.4.0 to 10.4.1 ([#1932](https://github.com/Gusto/embedded-react-sdk/issues/1932)) ([561bcca](https://github.com/Gusto/embedded-react-sdk/commit/561bcca6851723c6032e4fcea193c2ee7d6e73ff))
- **deps-dev:** bump lint-staged from 17.0.5 to 17.0.7 ([#1981](https://github.com/Gusto/embedded-react-sdk/issues/1981)) ([0e01c04](https://github.com/Gusto/embedded-react-sdk/commit/0e01c04c36a75498cfa86c5548de1abbbd02c2d4))
- **deps-dev:** bump react-router-dom from 7.15.1 to 7.16.0 ([#1970](https://github.com/Gusto/embedded-react-sdk/issues/1970)) ([6312d9d](https://github.com/Gusto/embedded-react-sdk/commit/6312d9d985c036da25e4bc73017def7aacabdcc8))
- **deps-dev:** bump release-it from 20.0.1 to 20.2.0 ([#1977](https://github.com/Gusto/embedded-react-sdk/issues/1977)) ([1349ea6](https://github.com/Gusto/embedded-react-sdk/commit/1349ea679b8720333d72364555e83e8a08eb3081))
- **deps-dev:** bump sass-embedded from 1.99.0 to 1.100.0 ([#1912](https://github.com/Gusto/embedded-react-sdk/issues/1912)) ([b60e3f9](https://github.com/Gusto/embedded-react-sdk/commit/b60e3f98091eed5002984fd3384f8443bc3474d8))
- **deps-dev:** bump typescript-eslint from 8.59.4 to 8.60.0 ([#1930](https://github.com/Gusto/embedded-react-sdk/issues/1930)) ([4fd978d](https://github.com/Gusto/embedded-react-sdk/commit/4fd978df43e0f2c844ef28c476f89f431614ddc5))
- **deps-dev:** bump vite-plugin-checker from 0.13.0 to 0.14.1 ([#1945](https://github.com/Gusto/embedded-react-sdk/issues/1945)) ([89eda8a](https://github.com/Gusto/embedded-react-sdk/commit/89eda8ac14d4a8274c21e69011d9a2e10f3d9cb1))
- **deps:** bump @hookform/resolvers from 5.2.2 to 5.4.0 ([#1911](https://github.com/Gusto/embedded-react-sdk/issues/1911)) ([93fda39](https://github.com/Gusto/embedded-react-sdk/commit/93fda396e2cea94ca4d693bcf0f3e0f68c83d4fb))
- **deps:** bump @internationalized/date from 3.12.1 to 3.12.2 ([#1969](https://github.com/Gusto/embedded-react-sdk/issues/1969)) ([1c9a377](https://github.com/Gusto/embedded-react-sdk/commit/1c9a377098aecd6479a21b36821ffbc0fcbf39f8))
- **deps:** bump @internationalized/number from 3.6.6 to 3.6.7 ([#1968](https://github.com/Gusto/embedded-react-sdk/issues/1968)) ([82331bf](https://github.com/Gusto/embedded-react-sdk/commit/82331bf3af9144fe941475d6ff77acdbf7d542cb))
- **deps:** bump dompurify from 3.4.5 to 3.4.7 ([#1944](https://github.com/Gusto/embedded-react-sdk/issues/1944)) ([bf47a3c](https://github.com/Gusto/embedded-react-sdk/commit/bf47a3cd939eb265512a51467d8d1aeefb1afeee))
- **deps:** bump i18next from 26.2.0 to 26.3.0 ([#1946](https://github.com/Gusto/embedded-react-sdk/issues/1946)) ([8176319](https://github.com/Gusto/embedded-react-sdk/commit/81763196b355a43dcc53883be1f0792bc410ca03))
- **deps:** bump react-error-boundary from 6.1.1 to 6.1.2 ([#1926](https://github.com/Gusto/embedded-react-sdk/issues/1926)) ([8097fec](https://github.com/Gusto/embedded-react-sdk/commit/8097fecfd443d3d523e5ea3a9571c5c82ffac2e9))
- **deps:** bump react-hook-form from 7.76.0 to 7.76.1 ([#1928](https://github.com/Gusto/embedded-react-sdk/issues/1928)) ([e686f90](https://github.com/Gusto/embedded-react-sdk/commit/e686f90e5b3a36703055526ead5a0132cb925269))
- **lint:** re-enable trivially-clean strict typescript-eslint rules ([#1924](https://github.com/Gusto/embedded-react-sdk/issues/1924)) ([77900d5](https://github.com/Gusto/embedded-react-sdk/commit/77900d5771c70813c86a3b02c22ebbbbd96f1184))
- remove ReadMe docs publishing pipeline ([#1940](https://github.com/Gusto/embedded-react-sdk/issues/1940)) ([f4a4c99](https://github.com/Gusto/embedded-react-sdk/commit/f4a4c99fd171c539837afe0e2be6c04393f7c124))
- **SDK-899:** add RFC for autogenerated API docs ([#1942](https://github.com/Gusto/embedded-react-sdk/issues/1942)) ([1380f06](https://github.com/Gusto/embedded-react-sdk/commit/1380f069a894e88514ed28485057b9e1937a0e2d))
- **SDK-970:** install eslint-plugin-tsdoc to lint comment syntax ([#1963](https://github.com/Gusto/embedded-react-sdk/issues/1963)) ([85fd0f0](https://github.com/Gusto/embedded-react-sdk/commit/85fd0f07e2641b98c4b9afa7a506b7f55c5381c1))
- **SDK-970:** lint tsdoc coverage and quality ([#1967](https://github.com/Gusto/embedded-react-sdk/issues/1967)) ([7ff453d](https://github.com/Gusto/embedded-react-sdk/commit/7ff453dfffbd814b4cf343f4c39382742e5edc27))
- stand up Docusaurus site for ongoing docs work ([#1943](https://github.com/Gusto/embedded-react-sdk/issues/1943)) ([a659e82](https://github.com/Gusto/embedded-react-sdk/commit/a659e82f23450630618959fc77b54e3db75a80a9))

## [0.46.2](https://github.com/Gusto/embedded-react-sdk/compare/v0.46.0...v0.46.2) (2026-05-22)

### Features & Enhancements

- **compensation:** enforce effectiveDate floor via Zod schema with distinct error messages ([#1919](https://github.com/Gusto/embedded-react-sdk/issues/1919)) ([c1bfb2c](https://github.com/Gusto/embedded-react-sdk/commit/c1bfb2c796eb05d8ef70c75426dd80ad016b1e6c))
- **Dashboard:** fix pending compensation edit — route date field by job type ([#1909](https://github.com/Gusto/embedded-react-sdk/issues/1909)) ([362d94f](https://github.com/Gusto/embedded-react-sdk/commit/362d94f9d27e260f4492f1ea1241be31ceda8b04))
- **dashboard:** show Pending badge for future-dated compensations on job card and table ([#1897](https://github.com/Gusto/embedded-react-sdk/issues/1897)) ([41031b4](https://github.com/Gusto/embedded-react-sdk/commit/41031b48e45b4bf03ea69d0df51c6b59e29230f3))
- **Dashboard:** wire add-job and add-another-job compensation forms ([#1898](https://github.com/Gusto/embedded-react-sdk/issues/1898)) ([bd0ecff](https://github.com/Gusto/embedded-react-sdk/commit/bd0ecff3b3752b2ce6fd1780df55976f31d24cff))
- **SDK-517:** add EmployeeListFlow for management employee navigation ([#1921](https://github.com/Gusto/embedded-react-sdk/issues/1921)) ([3304000](https://github.com/Gusto/embedded-react-sdk/commit/330400023966c5b4b641f1d2a65b043acf6f123e))

### Fixes

- always show Create Policy button in page header ([#1905](https://github.com/Gusto/embedded-react-sdk/issues/1905)) ([962b8a4](https://github.com/Gusto/embedded-react-sdk/commit/962b8a4a88f31d087fd48e0c9a4b341c8c316b03))
- block switching between unlimited and accrual-based time off policy types ([#1900](https://github.com/Gusto/embedded-react-sdk/issues/1900)) ([b3e737b](https://github.com/Gusto/embedded-react-sdk/commit/b3e737b08a700fdb9426b7b33577fd98b69a6f8a))
- clarify policy deletion error when pending requests exist ([#1906](https://github.com/Gusto/embedded-react-sdk/issues/1906)) ([d4cdb8a](https://github.com/Gusto/embedded-react-sdk/commit/d4cdb8ac81cb23f9141a60e7b0d531c74b2d2693))
- close remove-employee modal on error and clear stale errors in balance modal ([#1899](https://github.com/Gusto/embedded-react-sdk/issues/1899)) ([0987443](https://github.com/Gusto/embedded-react-sdk/commit/0987443147881b074a2c224e150e0bbeaf364e21))
- **Dashboard:** show pending compensation changes including title ([#1908](https://github.com/Gusto/embedded-react-sdk/issues/1908)) ([420e8e3](https://github.com/Gusto/embedded-react-sdk/commit/420e8e3956a50aedc1fa039284b3594525368c8a))
- **Dashboard:** unblock paystub download — drop noopener and defer blob URL revoke ([#1915](https://github.com/Gusto/embedded-react-sdk/issues/1915)) ([507bb47](https://github.com/Gusto/embedded-react-sdk/commit/507bb47812d915c19fe5163746d9e05af15ff0c2))
- **Deductions:** await column header render before asserting in DeductionsList test ([#1910](https://github.com/Gusto/embedded-react-sdk/issues/1910)) ([3f005ad](https://github.com/Gusto/embedded-react-sdk/commit/3f005adb802af1b73b8e7c33b8a4d1756d823706))
- fall back to first job title when no primary job is flagged ([#1902](https://github.com/Gusto/embedded-react-sdk/issues/1902)) ([729dbdb](https://github.com/Gusto/embedded-react-sdk/commit/729dbdb214020fdaba0b94f6f4e6f729e4e11e70))
- hide assigned employees from time-off add list (SDK-894) ([#1843](https://github.com/Gusto/embedded-react-sdk/issues/1843)) ([acb6194](https://github.com/Gusto/embedded-react-sdk/commit/acb6194e164df578bd23e946b7ccb58c92080134)), closes [#1887](https://github.com/Gusto/embedded-react-sdk/issues/1887) [#1849](https://github.com/Gusto/embedded-react-sdk/issues/1849)
- preserve carry-over balances when adding employees to policy ([#1907](https://github.com/Gusto/embedded-react-sdk/issues/1907)) ([094a9fc](https://github.com/Gusto/embedded-react-sdk/commit/094a9fc587716efb09a4ec8ed42e4275eb060f9a))
- preserve date picker state when switching back from unlimited ([#1904](https://github.com/Gusto/embedded-react-sdk/issues/1904)) ([fa9e0b0](https://github.com/Gusto/embedded-react-sdk/commit/fa9e0b08cc978da58357a699ef38cf46ce152ac1))
- provide descriptive error when balance update exceeds policy max ([#1903](https://github.com/Gusto/embedded-react-sdk/issues/1903)) ([88af535](https://github.com/Gusto/embedded-react-sdk/commit/88af535ff68c613301f0afb0aa1db66889f08db9))
- route holiday Add Employees back button to policy detail ([#1918](https://github.com/Gusto/embedded-react-sdk/issues/1918)) ([1db88fd](https://github.com/Gusto/embedded-react-sdk/commit/1db88fd17f0d272f0aa45d179ddab166df7cd29a))
- use fresh compensation version from job PUT response in EditPendingCompensation ([#1920](https://github.com/Gusto/embedded-react-sdk/issues/1920)) ([9de8a5b](https://github.com/Gusto/embedded-react-sdk/commit/9de8a5bb403ecefbe585f62ea61f89209cd0186e))

### Chores & Maintenance

- release 0.46.1 ([#1916](https://github.com/Gusto/embedded-react-sdk/issues/1916)) ([3acabc3](https://github.com/Gusto/embedded-react-sdk/commit/3acabc3bcbae06c36fdd38a36bd6a675c7967c77))

## [0.46.1](https://github.com/Gusto/embedded-react-sdk/compare/v0.46.0...v0.46.1) (2026-05-22)

### Features & Enhancements

- Route the date field by job type when editing a pending compensation on the Employee Dashboard ([#1909](https://github.com/Gusto/embedded-react-sdk/issues/1909))
- Show a "Pending" badge on the Employee Dashboard job card and jobs table for compensations with a future effective date ([#1897](https://github.com/Gusto/embedded-react-sdk/issues/1897))
- Wire up the add-job and add-another-job compensation forms in the Employee Dashboard ([#1898](https://github.com/Gusto/embedded-react-sdk/issues/1898))

### Fixes

- Fix paystub download from the Employee Dashboard Job and Pay tab — the new tab no longer stays blank ([#1915](https://github.com/Gusto/embedded-react-sdk/issues/1915))
- Show the job title in pending compensation change alerts on the Employee Dashboard ([#1908](https://github.com/Gusto/embedded-react-sdk/issues/1908))
- Fall back to the first job's title when no primary job is flagged ([#1902](https://github.com/Gusto/embedded-react-sdk/issues/1902))
- Always show the Create Policy button in the time-off policy page header ([#1905](https://github.com/Gusto/embedded-react-sdk/issues/1905))
- Hide already-assigned employees from the time-off policy add-employees list ([#1843](https://github.com/Gusto/embedded-react-sdk/issues/1843))
- Preserve the date picker selection when switching the time-off policy balance back from unlimited ([#1904](https://github.com/Gusto/embedded-react-sdk/issues/1904))
- Show a descriptive error when a time-off balance update exceeds the policy maximum ([#1903](https://github.com/Gusto/embedded-react-sdk/issues/1903))
- Close the remove-employee modal on error and clear stale errors in the balance modal ([#1899](https://github.com/Gusto/embedded-react-sdk/issues/1899))

## [0.46.0](https://github.com/Gusto/embedded-react-sdk/compare/v0.45.0...v0.46.0) (2026-05-21)

### Features & Enhancements

- Add `EditCompensation` block for steady-state compensation edits from the Employee Dashboard ([#1861](https://github.com/Gusto/embedded-react-sdk/issues/1861))

### Fixes

- Fix React hydration error in the Employee Dashboard document viewer caused by the "download this document" link rendering as two nested `<a>` elements ([#1893](https://github.com/Gusto/embedded-react-sdk/issues/1893))
- Preserve the selected `DashboardFlow` tab when entering and leaving a sub-flow (Add bank account, Add deduction, Edit Federal/State taxes, View document); Cancel/Back now returns to the originating tab instead of resetting to Basic details ([#1893](https://github.com/Gusto/embedded-react-sdk/issues/1893))
- Show the compensation effective date instead of the hire date on the Employee Dashboard Job and Pay tab ([#1896](https://github.com/Gusto/embedded-react-sdk/issues/1896))
- Validate the time-off policy waiting period as an integer; reject decimal and non-numeric values ([#1863](https://github.com/Gusto/embedded-react-sdk/issues/1863))
- Replace Suspense-blocking queries on the Employee Dashboard with per-section skeleton states for faster perceived loading ([#1892](https://github.com/Gusto/embedded-react-sdk/issues/1892))

## [0.45.0](https://github.com/Gusto/embedded-react-sdk/compare/v0.44.2...v0.45.0) (2026-05-21)

### Features & Enhancements

- Employee Dashboard Compensation card now displays a multi-job table for nonexempt employees, a Deductions block, pending compensation change alerts, and an empty state with an Add Job CTA ([#1872](https://github.com/Gusto/embedded-react-sdk/issues/1872), [#1877](https://github.com/Gusto/embedded-react-sdk/issues/1877), [#1878](https://github.com/Gusto/embedded-react-sdk/issues/1878), [#1886](https://github.com/Gusto/embedded-react-sdk/issues/1886))
- Compensation editing is now routed through `DashboardFlow`, so users can edit job and pay details directly from the Employee Dashboard ([#1880](https://github.com/Gusto/embedded-react-sdk/issues/1880))
- Add `DocumentManager` block to `DashboardFlow` for viewing and managing employee documents from the dashboard ([#1852](https://github.com/Gusto/embedded-react-sdk/issues/1852))
- Payment method sub-flows (add/edit bank account, update payment method) are now available inside `DashboardFlow` ([#1821](https://github.com/Gusto/embedded-react-sdk/issues/1821))
- Download paystub PDFs from the Employee Dashboard Job and Pay tab ([#1842](https://github.com/Gusto/embedded-react-sdk/issues/1842))
- Migrate `EmployeeDeductions` to hook-based architecture, exposing `useEmployeeDeductions` for headless usage ([#1845](https://github.com/Gusto/embedded-react-sdk/issues/1845))
- Add `useClientPagination` hook for in-memory list pagination ([#1885](https://github.com/Gusto/embedded-react-sdk/issues/1885))

### Fixes

- Lazy-load Employee Dashboard tab data to reduce first-paint API requests ([#1890](https://github.com/Gusto/embedded-react-sdk/issues/1890))
- Stop sending `effective_date` in the compensation PUT body, which caused the API to reject updates in certain scenarios ([#1876](https://github.com/Gusto/embedded-react-sdk/issues/1876))
- Fix check-payment warning alert rendering in `PayrollOverview` ([#1884](https://github.com/Gusto/embedded-react-sdk/issues/1884))
- Display human-readable field names instead of raw `snake_case` keys in API error messages ([#1799](https://github.com/Gusto/embedded-react-sdk/issues/1799))
- Apply consistent spacing and supporting text styling to component headers ([#1847](https://github.com/Gusto/embedded-react-sdk/issues/1847))
- Fix back navigation from add-employees returning to the wrong step ([#1792](https://github.com/Gusto/embedded-react-sdk/issues/1792))
- Add missing confirmation dialog when adding employees to a policy in standalone mode ([#1798](https://github.com/Gusto/embedded-react-sdk/issues/1798))
- Add loading and disabled states to buttons across the Time Off flow to prevent double-submits ([#1812](https://github.com/Gusto/embedded-react-sdk/issues/1812))
- Cap policy settings number inputs at 20,000 and validate waiting period as an integer ([#1791](https://github.com/Gusto/embedded-react-sdk/issues/1791), [#1879](https://github.com/Gusto/embedded-react-sdk/issues/1879))
- Show a validation error when no policy type is selected ([#1802](https://github.com/Gusto/embedded-react-sdk/issues/1802))
- Always dismiss the delete-policy dialog after the API call completes, even on error ([#1793](https://github.com/Gusto/embedded-react-sdk/issues/1793))
- Clear stale policy reset date when switching accrual method to unlimited or per-anniversary-year ([#1801](https://github.com/Gusto/embedded-react-sdk/issues/1801), [#1850](https://github.com/Gusto/embedded-react-sdk/issues/1850))
- Send `accrualRateUnit: null` for non-hourly accrual methods so the API does not reject the request ([#1786](https://github.com/Gusto/embedded-react-sdk/issues/1786))
- Hide the balance column for unlimited accrual policies where it is not applicable ([#1789](https://github.com/Gusto/embedded-react-sdk/issues/1789), [#1822](https://github.com/Gusto/embedded-react-sdk/issues/1822))
- Filter non-numeric input on balance fields and default starting balance to "0" for new employees ([#1790](https://github.com/Gusto/embedded-react-sdk/issues/1790), [#1788](https://github.com/Gusto/embedded-react-sdk/issues/1788))
- Include employee balances in the wizard-mode add-employees API call so balances are not lost on submit ([#1787](https://github.com/Gusto/embedded-react-sdk/issues/1787))
- Send a separate PUT with `complete: true` after the final wizard step to properly mark the policy as complete ([#1800](https://github.com/Gusto/embedded-react-sdk/issues/1800))
- Display a friendly error message for `LIMIT_VIOLATION_MAX_HOURS` and de-duplicate repeated balance error messages on the policy settings screen ([#1831](https://github.com/Gusto/embedded-react-sdk/issues/1831), [#1851](https://github.com/Gusto/embedded-react-sdk/issues/1851))
- Surface errors inline inside the edit-balance modal instead of silently failing ([#1794](https://github.com/Gusto/embedded-react-sdk/issues/1794))
- Show the policy name in the heading when editing a time off policy ([#1811](https://github.com/Gusto/embedded-react-sdk/issues/1811))
- Show the reassignment warning only when selected employees actually have existing PTO balances ([#1797](https://github.com/Gusto/embedded-react-sdk/issues/1797))
- Show an empty-state CTA when a policy has no employees assigned ([#1813](https://github.com/Gusto/embedded-react-sdk/issues/1813))
- Show job title column in the policy detail employee table ([#1795](https://github.com/Gusto/embedded-react-sdk/issues/1795))
- Sort policies alphabetically by name for a stable display order ([#1796](https://github.com/Gusto/embedded-react-sdk/issues/1796))
- Fix responsive layout of policy detail cards so they follow the Tabs mode correctly ([#1810](https://github.com/Gusto/embedded-react-sdk/issues/1810))
- Constrain starting balance input width and center-align the empty search state in the employee table ([#1819](https://github.com/Gusto/embedded-react-sdk/issues/1819), [#1817](https://github.com/Gusto/embedded-react-sdk/issues/1817))
- Use `DetailViewLayout` back button with secondary variant for visual consistency ([#1808](https://github.com/Gusto/embedded-react-sdk/issues/1808))

### Chores & Maintenance

- Refactor `EditCompensation` to consume `useJobForm` + `useCompensationForm` hooks and organize compensation files by journey ([#1736](https://github.com/Gusto/embedded-react-sdk/issues/1736), [#1860](https://github.com/Gusto/embedded-react-sdk/issues/1860))
- Refactor `useSplitPaymentsForm` to align with canonical hook patterns ([#1866](https://github.com/Gusto/embedded-react-sdk/issues/1866))
- Bump `dompurify` from 3.4.2 to 3.4.5 (security fix) ([#1816](https://github.com/Gusto/embedded-react-sdk/issues/1816), [#1881](https://github.com/Gusto/embedded-react-sdk/issues/1881))
- Bump runtime dependencies (`i18next`, `react-hook-form`, `react-i18next`)
- Bump dev dependencies (`@storybook/*`, `vitest`, `@vitest/coverage-v8`, `typescript-eslint`, `lint-staged`, `tsx`, `@commitlint/*`, `@vitejs/plugin-react-swc`, `eslint-plugin-storybook`, `@types/react`)

## [0.44.2](https://github.com/Gusto/embedded-react-sdk/compare/v0.44.1...v0.44.2) (2026-05-12)

### Fixes

- Fix full-width layout of `EmployeeStateTaxesView` container ([#1782](https://github.com/Gusto/embedded-react-sdk/issues/1782))
- Prevent layout shift (skeleton flash) when `TransitionPayrollAlert` has no content to display ([#1773](https://github.com/Gusto/embedded-react-sdk/issues/1773))
- Fix UTC roundtrip bug in date picker field where dates near midnight would shift by one day ([#1767](https://github.com/Gusto/embedded-react-sdk/issues/1767))

### Chores & Maintenance

- Bump `i18next` to `26.1.0` ([#1778](https://github.com/Gusto/embedded-react-sdk/issues/1778))
- Bump dev dependencies (`@playwright/test`, `typescript-eslint`, `vitest`)

## 0.44.1

### Chores & Maintenance

- Upgrade `@gusto/embedded-api` to `0.13.0` (adapts SDK to renamed error class `UnprocessableEntityError`, `PayScheduleShow` rename, typed mutation bodies, and renamed response payload keys; no public SDK API changes)
- Bump various dev dependencies (`@commitlint/cli`, `@commitlint/config-conventional`, `lint-staged`, `msw`)
- Bump `fast-uri` to `3.1.2` (transitive npm/yarn security update)

## 0.44.0

### Breaking Changes

#### `UNSTABLE_TimeOff` namespace renamed to `TimeOff`

TimeOff components are now exported as `TimeOff.*` instead of `UNSTABLE_TimeOff.*`:

```tsx
// Before
import { UNSTABLE_TimeOff } from '@gusto/embedded-react-sdk'
;<UNSTABLE_TimeOff.TimeOffFlow companyId={companyId} onEvent={handleEvent} />

// After
import { TimeOff } from '@gusto/embedded-react-sdk'
;<TimeOff.TimeOffFlow companyId={companyId} onEvent={handleEvent} />
```

#### `useCompensationForm` split into `useJobForm` + `useCompensationForm`

The monolithic `useCompensationForm` has been decomposed into focused, steady-state hooks so partners can drive job and compensation lifecycles independently or together.

- `useJobForm` / `useCurrentJobForm`: create | update routing, error handling, and POST/PUT/DELETE wiring for the Jobs API.
- `useCompensationForm` / `useCurrentCompensationForm`: single create | update path covering both the onboarding stub-update case and steady-state effective-dated compensations, with optimistic-locking via version.

`useCompensationForm.actions.onSubmit` changed from `(callbacks?, options?)` to `(options?)`. The `CompensationSubmitCallbacks` export is removed. Read the saved compensation from the awaited `HookSubmitResult`'s `data` field instead of wiring `onCompensationCreated` / `onCompensationUpdated`.

#### `Employee.Profile` migrated to hook architecture with management variant

`Employee.Profile` has been rebuilt on the hook architecture and now supports steady-state edit mode. `useEmployeeDetailsForm` props are now a discriminated union on `companyId`/`employeeId`. `EmployeeOnboarding.Profile` and `EmployeeManagement.Profile` each point to their dedicated variant.

#### `Employee.FederalTaxes` split into onboarding + management variants

The `isOnboarding` prop has been replaced with two journey-scoped components:

- `EmployeeOnboarding.FederalTaxes` — Continue button, emits `EMPLOYEE_FEDERAL_TAXES_UPDATED` + `EMPLOYEE_FEDERAL_TAXES_DONE`.
- `EmployeeManagement.FederalTaxes` — Cancel + Save, dismissible success alert, emits `CANCEL` or `EMPLOYEE_FEDERAL_TAXES_UPDATED` (no `_DONE`).

`Employee.FederalTaxes` now resolves to the management variant (matching the WorkAddress/HomeAddress convention).

### Features & Enhancements

- Export `LocationForm` as standalone component
- Add `useEmployeeStateTaxesForm` hook and migrate `Employee.StateTaxes`
- Add `StateTaxes` management variant (onboarding/management split)
- Display `setup_status`, `default_rates_applied`, and `ready_to_run_payroll` in `StateTaxesList`
- Add time-off policy detail presentational and functional components with tests
- Add `HolidayPolicyDetail` presentational and functional components
- Add edit employee balance modal for time-off policy detail
- Pre-fill carry-over balances when adding employees to a time-off policy
- Surface `eligiblePaidTimeOff` via `Include.AllCompensations`
- Focus visually first invalid field across composed forms
- Update Company header styles with consistent spacing and supporting text variant

### Fixes

- Make sure to update for component adaptor
- Use component context for dialog buttons
- Workers comp rate inputs submit typed values (SDK-798)
- Improve accessibility: add `aria-labelledby` and `aria-controls` attributes to Time Off form landmarks, PolicySettings switches, and balance inputs
- Remove hardcoded colors in PolicySettings for theme compliance
- Correct policy settings visibility for fixed accrual methods
- Adjust day dropdown in policy reset date based on selected month
- Hide job title column on time-off policy detail page
- Use locale-aware date formatting in TimeOff components
- Use server-side search for employee selection in time-off flows
- Wire holiday policy edit, add-employees, and delete flows
- Keep delete confirmation dialog open when deletion fails
- Clear stale policyId when starting new create flow in TimeOff wizard
- Rename policy list menu item from "Edit policy" to "View policy"
- Improve error message when removing employees with pending time-off requests
- Make reset date type optional for hourly accrual methods
- Filter policy detail settings display by accrual method category
- Hide Edit balance menu item for unlimited time-off policies
- Emit SDK event on time off policy deletion
- Reset edit balance modal state when switching employees
- Use update mutation when editing existing time-off policies
- Hide holiday pay option when company already has a policy
- Filter time-off policy list to PTO, Sick, and Holiday only
- Hide deactivated policies from time-off policy list
- Display employee names in time-off policy detail
- Hide job title and balance columns for unlimited time-off policies
- Send `complete: false` when creating non-unlimited time-off policies
- Scope time-off reassignment warning per policy type
- Treat NaN as empty in form schema so required validation fires for cleared number inputs
- Improve validation error for net pay in off-cycle payroll (SDK-735)
- Reduce button padding and min-height to match input height
- Apply max length to information request text response (SDK-423)

### Chores & Maintenance

- Rebuild `Employee.Compensation` around a state machine + presentation/connected split
- Anchor `TimeOffPolicyType` to SDK `PolicyType` enum
- Remove dead code (`SelectEmployees`, `ViewPolicyDetails`/`ViewPolicyEmployees` stubs, unused i18n keys)
- Remove duplicate `contractorName` and clean up Street 2 labels
- Update README with missing docs and fix stale links
- Standardize workflows-overview structure and add missing components
- Validate Storybook and SDK app builds in CI
- Bump various dependencies (i18next, react-i18next, msw, lint-staged, vite-plugin-circular-dependency, react-router-dom, axios, typescript-eslint, globals, @commitlint/cli, react-hook-form, dompurify, @storybook/addon-docs, @storybook/addon-a11y, @storybook/addon-onboarding, @commitlint/config-conventional)

## 0.43.0

### Features & Enhancements

- Add `portalContainer` prop to `GustoProvider` for overlay positioning control
- Add contractor self-onboarding prototype
- Wire `SelectEmployees` into `TimeOffFlow` and add E2E tests
- Add `SelectEmployees` container for holiday pay policies (SDK-567)
- Add `SelectEmployees` container for time-off/sick policies (SDK-565)
- Wire `PolicySettings` into `TimeOff` state machine (SDK-579)
- Add `SelectEmployees` presentational component (SDK-563)

### Fixes

- Remove duplicate `SelectEmployees` container story
- Show full state names in state selects (I-9 preparer and home address)
- Improve contractor form layout and typography consistency
- Remove italic styling and normalize text size in company address list
- Remove default garnishment selection in deductions form
- Add `isWithinBox` support to `DataCards`
- Respect set-only contract for mailing/filing address flags (SDK-169)

### Chores & Maintenance

- Bump various dependencies (pixelmatch, eslint-plugin-storybook, @storybook/react-vite, msw, axe-core)
- Add empty sidebar categories for upcoming design prototypes

## 0.42.0

### Features & Enhancements

- Add employee home address management and dashboard integration
- Add employee work address management (SDK-640)
- Extend TextInput with HTML input constraints and add EmployeeTable search
- Add contractor management prototype with review, onboarding, and profile flows

### Fixes

- Contractor profile UX fixes, settings panel wiring, and skeleton loading state
- Validate integer percentages in payment method split (SDK-464)
- Add empty state to RecoveryCasesList (SDK-426)
- Normalize locale-format dateOfBirth defaultValues to ISO before form validation
- Use hook Fields in PayScheduleForm instead of raw Common field components

### Chores & Maintenance

- Consolidate Flow header chrome into a single discriminated `header` config (replaces internal `progressBarType`, `progressBarCta`, `currentBreadcrumbId` fields)
- Integrate useSignEmployeeForm hook into Employee DocumentSigner
- Remove Common/SignatureForm shared components
- Remove stale Hooks namespace from SDK Dev App
- Fix TimeOff storybook story titles to use Domain/ prefix
- Bump various dependencies (typescript-eslint, react-i18next, react-hook-form, i18next, msw, @commitlint/cli, postcss)

## 0.41.0

### Features & Enhancements

- Add contractor profile design prototype with payment method management
- Add Contractor List design prototype
- Add theme switcher (system/light/dark) to sdk-app

### Fixes

- Seed Start date from employee hire date in edit mode

### Chores & Maintenance

- Integrate useSignCompanyForm hook into Company DocumentSigner
- Migrate PaySchedule to usePayScheduleForm + Flow state machine (SDK-774)
- Add unit tests for PolicySettings presentation component
- Bump various dependencies (typescript-eslint, react-router-dom, @vitest/coverage-v8, dompurify, react-hook-form)

## 0.40.0

### Breaking Changes

#### `composeSubmitHandler` now returns `{ handleSubmit, errorHandling }`

`composeSubmitHandler` now returns an object with both the submit event handler
and an aggregated `errorHandling` bag built from the forms it receives, instead
of returning the submit handler directly. Partners who only need one shared error
surface across multiple forms no longer have to call `composeErrorHandler`
themselves.

- **Before**: `const handleSubmit = composeSubmitHandler([formA, formB], onAllValid)`
- **After**: `const { handleSubmit, errorHandling } = composeSubmitHandler([formA, formB], onAllValid)`

For screens that also need to combine extra `@gusto/embedded-api` queries into
the same error surface, pass the `composeSubmitHandler` result into
`composeErrorHandler` alongside those queries:

```tsx
const submitResult = composeSubmitHandler([formA, formB], onAllValid)
const errorHandling = composeErrorHandler([submitResult, extraQuery])
```

#### Hooks now exported from main entry point

All form hooks have graduated from experimental to stable. They are now available
directly from the main package entry:

- **Before**: `import { useCompensationForm } from '@gusto/embedded-react-sdk/UNSTABLE_Hooks'`
- **After**: `import { useCompensationForm } from '@gusto/embedded-react-sdk'`

The `@gusto/embedded-react-sdk/UNSTABLE_Hooks` entry point has been removed. All hook
exports are now available from the main package entry.

**Find and replace**: Search your codebase for
`from '@gusto/embedded-react-sdk/UNSTABLE_Hooks'`
and replace with `from '@gusto/embedded-react-sdk'`.

#### Prebuilt hook form components removed

The following prebuilt components have been removed: `CompensationForm`,
`EmployeeDetailsForm`, `WorkAddressForm`, `HomeAddressForm`, `PayScheduleForm`,
`SignCompanyForm`, `SignEmployeeForm`, `SignEmployeeI9Form`. These were internal
testing artifacts. Use the corresponding hooks directly (e.g., `useCompensationForm`)
to build custom form UI.

#### `Employee.ManagementEmployeeList` removed

`ManagementEmployeeList` is no longer exported from the `Employee` umbrella namespace. Use `EmployeeManagement.EmployeeList` instead:

```tsx
// Before
import { Employee } from '@gusto/embedded-react-sdk'
;<Employee.ManagementEmployeeList companyId={companyId} onEvent={handleEvent} />

// After
import { EmployeeManagement } from '@gusto/embedded-react-sdk'
;<EmployeeManagement.EmployeeList companyId={companyId} onEvent={handleEvent} />
```

#### `Employee.*`, `Company.*`, and `Contractor.*` umbrella namespaces deprecated

The flat `Employee`, `Company`, and `Contractor` namespace exports are now **deprecated** in favor of the new journey-based namespaces (`EmployeeOnboarding`, `EmployeeManagement`, `CompanyOnboarding`, `ContractorOnboarding`). Existing imports continue to work without changes, but partners should migrate at their convenience:

```tsx
// Deprecated (still works)
import { Employee } from '@gusto/embedded-react-sdk'
;<Employee.OnboardingFlow companyId={companyId} onEvent={handleEvent} />

// Recommended
import { EmployeeOnboarding } from '@gusto/embedded-react-sdk'
;<EmployeeOnboarding.OnboardingFlow companyId={companyId} onEvent={handleEvent} />
```

The `Employee`, `Company`, and `Contractor` umbrella namespaces will be removed in a future major version. The `Payroll` and `InformationRequests` namespaces are unaffected and remain the primary import path for those domains.

### Features & Enhancements

- Add journey-based export namespaces (`EmployeeOnboarding`, `EmployeeManagement`, `CompanyOnboarding`, `ContractorOnboarding`) grouping flows and components by integration use case
- Add PolicySettings presentation component for time-off policy creation
- Fetch and display holiday pay policy in PolicyList
- Add `useHomeAddressForm` unstable hook
- Merge `sdk-app` and `prototype-app` into a unified development environment

### Fixes

- Exclude `admin_onboarding_review` from contractor self-onboarding statuses
- Add flex properties to Box so content fills remaining space in parent
- Remove scroll-into-view behavior on alerts
- Remove overriding text instances in payroll receipt data views
- Add spacing between description list items when rendered without dividing lines
- Make PaySchedule create/edit tests more robust

### Chores & Maintenance

- Migrate Employee Profile to hook-based architecture
- Replace error-handling helpers with `composeErrorHandler`
- Partner hooks `BaseHookReady` typing (SDK-778)
- Restructure `EmployeeList` into a feature module layout (internal, no public API change)
- Update prototype app to use SDK components
- Add document requirements list to contractor submit view
- Add comprehensive Employee Profile component tests
- Add Cursor skill for migrating SDK components to hooks
- Add prototype-app design prototyping environment
- Add RFC for SDK hooks approach for partner flexibility
- Bump various dependencies (i18next, react-i18next, dompurify, @internationalized/date, @internationalized/number, eslint-plugin-react-hooks, msw, vite-plugin-checker, prettier, typescript-eslint, follow-redirects, react-router-dom, axe-core)

## 0.39.0

### Breaking Changes

#### Box component adapter (`header`, `withPadding` props)

The `Box` component now accepts a `header` prop (used for section titles and actions) and a `withPadding` prop. If you supply a custom **Box** via the [component adapter](./docs/component-adapter/component-adapter.md), update it to handle the new props:

```tsx
// Before
Box: ({ children, footer, className }) => (
  <div className={className}>
    <div className="box-body">{children}</div>
    {footer && <div className="box-footer">{footer}</div>}
  </div>
)

// After
Box: ({ children, header, footer, withPadding = true, className }) => (
  <div className={className}>
    {header && <div className="box-header">{header}</div>}
    <div className="box-body" style={withPadding ? undefined : { padding: 0 }}>
      {children}
    </div>
    {footer && <div className="box-footer">{footer}</div>}
  </div>
)
```

#### New `BoxHeader` component adapter

A new **BoxHeader** component has been added to the component adapter. It renders a title, optional description, and optional action (e.g. an "Edit" button) inside `Box` headers. If you provide a custom component adapter, add a `BoxHeader` implementation:

```tsx
BoxHeader: ({ title, description, action, headingLevel = 'h3' }) => {
  const Heading = headingLevel
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
      <div>
        <Heading>{title}</Heading>
        {description && <p>{description}</p>}
      </div>
      {action && <div>{action}</div>}
    </div>
  )
}
```

#### Table `variant` prop replaced with `isWithinBox`

The Table component's `variant` prop has been replaced with `isWithinBox`. The SDK sets `isWithinBox={true}` on tables that are rendered inside a `Box` layout element, so your adapter can remove redundant borders, shadows, or background colors to avoid visual doubling. If you supply a custom **Table** via the component adapter, update your implementation:

```tsx
// Before: variant?: 'default' | 'minimal'
Table: ({ variant = 'default', ...props }) => (
  <table style={variant === 'minimal' ? { border: 'none' } : undefined} {...props} />
)

// After: isWithinBox?: boolean — true when the table is inside a Box
Table: ({ isWithinBox = false, ...props }) => (
  <table
    style={
      isWithinBox
        ? { border: 'none', borderRadius: 0, boxShadow: 'none', background: 'transparent' }
        : undefined
    }
    {...props}
  />
)
```

#### DescriptionList new `layout` and `showSeparators` props

The `DescriptionList` component now accepts `layout` (`'stacked' | 'horizontal'`) and `showSeparators` (boolean) props. If you supply a custom **DescriptionList**, update it to handle these props for proper rendering in the Employee Dashboard and other views.

### Features & Enhancements

- Add Employee Dashboard component
- Add Time Off policy management: PolicyList, SelectPolicyType, SelectHolidays, and PolicyConfigurationForm (presentation and functional components)
- Wire PolicyConfigurationForm into TimeOff state machine
- Add usePayScheduleForm unstable hook
- Add useSignCompanyForm unstable hook
- Add useSignEmployeeForm hook with I-9 preparer support
- Add select-all header checkbox to DataView
- Streamline schema composition with unified buildFormSchema pattern
- Add holiday data helpers and i18n translations
- Add full-screen token expired overlay with periodic health polling (SDK App)

### Fixes

- Fix table text styles in contractors and payroll
- Fix date picker style improvements
- Align datepicker styles with date range picker styles
- Fix uncontrolled to controlled input warning
- Fix minor style updates to popover and menu UI
- Always show kebab menu in payroll list for consistent alignment
- Dynamic payment processing copy based on company ACH speed
- Use taxableAsScorp for Two Percent Shareholder visibility
- Add spacing to file input wrapper for error message

### Chores & Maintenance

- Refactor Box to expose Header, Footer, Content as subcomponents
- Migrate useWorkAddressForm and useEmployeeDetailsForm to buildFormSchema pattern
- Move EmployeeTable to UNSTABLE_TimeOff/shared and remove TimeOffManagement
- Remove legacy composeFormSchema, resolveRequiredFields, and deriveFieldsMetadata
- Add tests and Storybook stories for PolicyList, SelectPolicyType, and PolicyConfigurationForm
- Add component naming and organization RFC
- Upgrade @gusto/embedded-api from 0.12.4 to 0.12.5
- Upgrade react-aria-components from 1.13.0 to 1.16.0
- Upgrade GitHub Actions to Node.js 24-compatible versions
- Bump i18next from 26.0.3 to 26.0.4
- Bump Storybook packages to 10.3.5
- Bump various dev dependencies (vitest, msw, axios, typescript-eslint, ts-morph, prettier, dotenv, globals, and others)

## 0.38.0

### Features & Enhancements

- Add date range filter to PayrollList and PayrollHistory
- Add SDK Dev App for standalone component development
- Add ManagementEmployeeList component and refactor EmployeeList
- Add DetailViewLayout and EmployeeTable reusable components
- Add icon prop to Button component
- Update payroll breadcrumb labels
- Disable past dates in Pay Schedule first pay date picker
- Support prop-based field connection via formHookResult

### Fixes

- Fix breadcrumb navigation guards and post-submit flow
- Fix off-cycle, dismissal, and transition payroll bugs (breadcrumb display, cancel transitions, date range handling, employee selection, PTO labeling)
- Keep excluded employees visible in PayrollConfiguration after calculation
- Fix gross-up modal layout and calculate button alignment
- Fix payroll history sorting and pagination
- Treat blank time off fields as zero to prevent raw API error
- Hide direct deposit banner and ACH deadline messages for check-only payrolls
- Keep start/end date fields visible for check-only payrolls
- Sync contractor self-onboarding toggle with API status changes
- Wire up missing dictionary overrides in Contractor components
- Scope PaymentMethod loading spinner to the specific row being deleted
- Respect withReimbursements prop in off-cycle payroll configuration
- Update gross pay live when editing bonus and fixed compensation amounts
- Prevent dropdown flicker on rapid blur-focus in MultiSelectComboBox
- Fix NumberField onBlur value formatting
- Fix compensation base validators and child support required attributes
- Ensure all labels display in payroll receipt mobile layout
- Reduce spacing between input section title and description
- Clarify tax withholding rates copy

### Chores & Maintenance

- Add tests, Storybook stories, and documentation for new components
- Add icon assets (umbrella, search-lg, user-02, edit-02)
- Re-enable e2e tests on ubuntu-latest runners
- Bump i18next from 25.10.4 to 26.0.3
- Bump react-i18next from 16.6.6 to 17.0.2
- Bump Storybook packages to 10.3.4
- Bump various dev dependencies (sass-embedded, vite-plugin-svgr, @playwright/test, typescript-eslint, and others)

## 0.37.0

### Features & Enhancements

- Add core terminations functionality with DismissalFlow, DismissalPayPeriodSelection, and unused time off payout UI
- Add transition payroll support with TransitionCreation component, state machine, and landing page alert
- Embed DismissalFlow within TerminationFlow and add dismissal/transition states to payroll flows
- Show off-cycle payrolls in history tab and add off-cycle flow support with section dividers
- Introduce unified SDKError type and ObservabilityError extension
- Implement UNSTABLE_Hooks directory with uniform hook return types and form infrastructure
- Add useEmployeeDetailsForm hook with configurable required fields and NAME_REGEX validation
- Add useWorkAddressForm hook with prebuilt component
- Implement CompensationForm with useCompensationForm hook, including start date field and composeFormSchema alignment
- Add composeSubmitHandler for coordinated multi-form validation and cross-form focus management
- Add error code infrastructure, HookField reference components, and errorHandling pattern with retryQueries
- Add getFormSubmissionValues to form hooks
- Allow requiredFields to accept flat array or per-mode object
- Align hooks with stable component parity: optional employeeId with submit-time resolution, SwitchField FieldComponent support, requiredIf null coercion fix
- Add partner-facing hooks documentation

### Fixes

- Hide courtesy withholding checkbox from employee view
- Strip finalPayoutUnusedHoursInput from PTO on non-dismissal payrolls
- Include off-cycle and external payrolls in list and history views
- Only show hourly inputs for primary jobs with hourly compensations
- Fix off-cycle, dismissal, and transition payroll bugs
- Invalidate payroll-prepare cache after editing employee hours
- Improve PayrollConfiguration calculate/polling flow
- Mark dismissal pay period select as required
- Default employee selection to select-employees mode
- Convert throw sites in new components to SDKInternalError

### Chores & Maintenance

- Refactor Base infrastructure for hooks compatibility
- Payroll test infrastructure and label cleanup
- Add E2E tests for DismissalFlow and transition payroll
- Add Storybook stories for offcycle components
- Add workflow_dispatch trigger and CI badge to README
- Disable e2e tests in GitHub Actions
- Fix minimatch ReDoS vulnerability (CVE-2026-27903)
- Upgrade react-robot from 1.2.0 to 1.2.1
- Bump react-hook-form from 7.71.2 to 7.72.0
- Bump react-i18next from 16.5.8 to 16.6.6
- Bump i18next from 25.8.18 to 25.10.4
- Bump @storybook/react-vite from 10.2.19 to 10.3.1
- Bump @storybook/addon-docs from 10.2.19 to 10.3.3
- Bump @storybook/addon-a11y from 10.2.19 to 10.3.3
- Bump @storybook/addon-onboarding from 10.2.19 to 10.3.3
- Bump storybook from 10.3.0 to 10.3.1
- Bump eslint-plugin-storybook from 10.2.19 to 10.3.3
- Bump @storybook/test-runner from 0.24.2 to 0.24.3
- Bump @vitest/coverage-v8 from 4.1.0 to 4.1.1
- Bump vite-plugin-stylelint from 6.0.4 to 6.1.0
- Bump msw from 2.12.12 to 2.12.14
- Bump flatted from 3.3.3 to 3.4.2

## 0.36.0

### Features & Enhancements

- Integrate tax withholding config into off-cycle payroll creation
- Add gross up modal to PayrollConfiguration kebab menu
- Add observability hooks with PII protection

### Fixes

- Update payroll deadline time from 1PM to 4PM Pacific in calendar preview
- Adjust minimum wage controls for states without tip credits
- Updated to use correct translation keys
- Handle date field serialization in state taxes form
- Preset payment date based on company payment speed
- Revert react-aria upgrade and block in dependabot

### Chores & Maintenance

- Update embedded api to 0.12.4
- Convert Cursor commands to Claude Code skills
- Add comprehensive tests for rem conversion utilities
- Improve Cursor configuration for team productivity
- Upgrade vitest to v4, coverage-v8 to v4, and plugin-react-swc to v4
- Bump react-i18next from 16.5.4 to 16.5.8
- Bump i18next from 25.8.13 to 25.8.18
- Bump dompurify from 3.3.2 to 3.3.3
- Bump react-aria from 3.45.0 to 3.47.0
- Bump sass-embedded from 1.97.3 to 1.98.0
- Bump typescript-eslint from 8.56.1 to 8.57.1
- Bump eslint-plugin-storybook from 10.2.15 to 10.2.19
- Bump @storybook/react-vite from 10.2.15 to 10.2.19
- Bump @storybook/addon-docs from 10.2.14 to 10.2.19
- Bump @storybook/addon-a11y from 10.2.16 to 10.2.19
- Bump @storybook/addon-onboarding from 10.2.15 to 10.2.19
- Bump storybook from 10.2.16 to 10.2.19
- Bump lint-staged from 16.3.2 to 16.4.0
- Bump msw from 2.12.10 to 2.12.12
- Bump eslint from 9.39.3 to 9.39.4
- Bump @commitlint/cli from 20.4.3 to 20.5.0
- Bump @commitlint/config-conventional from 20.4.3 to 20.5.0

## 0.35.0 (unpublished)

> This version was unpublished from NPM due to a critical bug caused by a react-aria upgrade that required a rollback. All changes are included in 0.36.0.

## 0.34.0

### Features & Enhancements

- Integrate employee selection into OffCycleCreation
- Add wire-in confirmation alert and API version header
- Optimize ThemeProvider style tag injection and CSS generation
- Optimize rem conversion system with caching to improve performance

### Fixes

- Resolve double prepare API call in Off Cycle payroll flow

### Chores & Maintenance

- Architecture overview documentation
- Add stylelint rule to prevent manual SCSS helpers imports
- Upgrade zod from v3 to v4
- Bump @gusto/embedded-api from 0.12.0 to 0.12.2
- Bump @internationalized/date from 3.10.1 to 3.12.0
- Bump dompurify from 3.3.1 to 3.3.2
- Bump @storybook/addon-a11y from 10.2.14 to 10.2.15
- Bump @storybook/addon-onboarding from 10.2.14 to 10.2.15
- Bump @storybook/react-vite from 10.2.14 to 10.2.15
- Bump eslint-plugin-storybook from 10.2.14 to 10.2.15

## 0.33.0

### Features & Enhancements

- Add MultiSelectComboBox composed component
- Remove form validation for state taxes until API is fixed

### Fixes

- Add support for payroll blockers in contractor flow
- Fix duplicate payroll progress saved alerts

### Chores & Maintenance

- Update EmployeeDocuments with corrected copy
- Create cursor command to seed data
- Remove unnecessary MSW init from e2e-demo CI job
- Bump immutable from 5.1.4 to 5.1.5
- Bump @commitlint/cli from 20.4.2 to 20.4.3
- Bump @commitlint/config-conventional from 20.4.2 to 20.4.3
- Bump lint-staged from 16.3.1 to 16.3.2
- Bump @storybook/addon-onboarding from 10.2.13 to 10.2.14
- Bump @storybook/addon-a11y from 10.2.13 to 10.2.14
- Bump @storybook/addon-docs from 10.2.13 to 10.2.14
- Bump @storybook/react-vite from 10.2.13 to 10.2.14
- Bump eslint-plugin-storybook from 10.2.13 to 10.2.14

## 0.32.0

### Features & Enhancements

- Add OffCycleCreation component and wire into flow
- Add off-cycle deduction settings
- Add off-cycle tax withholding table and modal
- Add Box UI component
- Add footer support to Box, update landing component styles
- Add maxlength to text input, enforce auth document number values
- Add eligibility status alert with back navigation on I-9 signature form
- Remove helper text from RFI alert
- Auto-derived endpoint inventory with CI verification
- Introduce Playwright for e2e testing

### Fixes

- Remove needsI9Form from machine useMemo deps to prevent recreation after signing
- Wire up off-cycle deductions to presentation
- Fix contractor payment validation and ACH speed messaging
- Fix preparer remove buttons and restore form signing gate
- Handle payroll submit error when RFI blocker is active
- Update UX for non-blocking payrolls
- Always show navigation CTA for actionable payroll blockers
- Fix typo for form completion alert on employee documents
- Clean up error message handling and create fallbacks

### Chores & Maintenance

- Create a full dev reset command
- Bump globals from 17.3.0 to 17.4.0
- Bump lint-staged from 16.2.7 to 16.3.1
- Bump @storybook/addon-a11y from 10.2.12 to 10.2.13
- Bump @storybook/addon-docs from 10.2.12 to 10.2.13
- Bump @storybook/addon-onboarding from 10.2.12 to 10.2.13
- Bump @storybook/react-vite from 10.2.12 to 10.2.13
- Bump eslint-plugin-storybook from 10.2.12 to 10.2.13
- Bump minimatch from 3.1.2 to 3.1.5
- Bump rollup from 4.53.5 to 4.59.0

## 0.31.1

### Fixes

- Replace I9 auth query with forms list check in DocumentSigner to fix error boundary retry loop in published builds
- Updated dev setup to include react-dom

## 0.31.0

### Features & Enhancements

- Add EmploymentEligibility I-9 form to DocumentSigner and SelfOnboardingFlow
- Add I-9 signature form with preparer support
- Add EmployeeDocuments component for onboarding document configuration
- Add OffCycle flow skeleton with state machine

### Fixes

- Refactor EmployeeDocuments event handling and onboarding status guards
- Test fest followups
- Fix link in documentation
- Fix raw HTML displaying in RFI modal
- Fix apostrophe not escaped on employee self onboarding company name
- Remove disabled continue button from DocumentSigner

### Chores & Maintenance

- Add I-9 component documentation to employee onboarding guides
- Clean up PayPeriodDateForm and add payroll type labeling
- Upgrade @gusto/embedded-api to 0.12.0
- Bump @gusto/embedded-api from 0.12.0 to 0.12.1
- Bump @storybook/addon-a11y from 10.2.10 to 10.2.12
- Bump @storybook/addon-docs from 10.2.10 to 10.2.12
- Bump @storybook/addon-onboarding from 10.2.10 to 10.2.11
- Bump @storybook/react-vite from 10.2.10 to 10.2.12
- Bump eslint-plugin-storybook from 10.2.10 to 10.2.12
- Bump storybook from 10.2.11 to 10.2.12
- Bump typescript-eslint from 8.56.0 to 8.56.1
- Bump i18next from 25.8.11 to 25.8.13
- Bump react-hook-form from 7.71.1 to 7.71.2
- Bump eslint from 9.39.2 to 9.39.3
- Bump @commitlint/cli from 20.4.1 to 20.4.2
- Bump @commitlint/config-conventional from 20.4.1 to 20.4.2

## 0.30.0

### Features & Enhancements

- Extract PayrollExecutionFlow from PayrollFlow
- Export PayrollExecutionFlow for consumers

### Fixes

- Adjusting RCC rendering
- Pass staged filenames to format and lint commands in pre-commit hook

### Chores & Maintenance

- Speed up pre-commit hook
- Bump i18next from 25.8.10 to 25.8.11
- Bump eslint-plugin-storybook from 10.2.8 to 10.2.10
- Bump @storybook/react-vite from 10.2.9 to 10.2.10

## 0.29.0

### Features & Enhancements

- Export StateTaxesList and StateTaxesForm from Company API
- Add RFI alerts to contractor payment list

### Fixes

- Convert state tax percentage inputs from decimal to human-readable format
- Improve UI of tab component

### Chores & Maintenance

- Rewrite contractor onboarding documentation
- Implement semver-based PR title validation and auto-versioning
- Switch auto-version workflow to manual dispatch
- Add reusable pagination hook and refactor components
- Improve cursor commands for branch creation and PR defaults
- Bump @storybook/addon-a11y, addon-docs, addon-onboarding, react-vite from 10.2.8 to 10.2.9
- Bump typescript-eslint from 8.55.0 to 8.56.0
- Bump i18next from 25.8.5 to 25.8.8
- Bump react-error-boundary from 6.1.0 to 6.1.1
- Bump dotenv from 17.2.4 to 17.3.1

## 0.28.0

### Features & Enhancements

- Extend DataTable for radio selection mode
- Update InformationRequests empty state title and remove description

### Breaking changes

#### Card component adapter (selection props)

If you supply a custom **Card** via the [component adapter](./docs/component-adapter/component-adapter.md), update it to use the new API: the Card no longer receives `onSelect`. Selection UI (checkbox or radio) is now passed as the `action` prop.

```tsx
// Before: Card received onSelect and rendered its own checkbox
Card: ({ children, menu, className, onSelect }) => (
  <div className={className}>
    {onSelect && <input type="checkbox" onChange={e => onSelect(e.target.checked)} />}
    {children}
    {menu}
  </div>
)

// After: Card receives pre-rendered selection UI via action
Card: ({ children, menu, className, action }) => (
  <div className={className}>
    {action}
    {children}
    {menu}
  </div>
)
```

## 0.27.0

### Features & Enhancements

- Update top level RFI flow to show an alert on submission
- Add pay period configuration component
- Implement offcycle payroll selection component
- Deductions: only show county field when counties are selectable

### Fixes

- Add additional line heights and xs size to text component
- Deductions UI: remove back button, add cancel button, handle empty states, spacing, and county field visibility
- Update theme border colors and form component styles

### Chores & Maintenance

- Add PR template and create-pr command guidance
- Ignore ESLint 10 major version in dependabot
- Bump @types/react from 19.2.13 to 19.2.14
- Bump i18next from 25.8.4 to 25.8.5
- Bump msw from 2.12.8 to 2.12.10
- Bump @storybook/react-vite, addon-docs, addon-onboarding, addon-a11y from 10.2.7 to 10.2.8
- Bump eslint-plugin-storybook from 10.2.7 to 10.2.8
- Bump typescript-eslint from 8.54.0 to 8.55.0
- Bump @playwright/test from 1.58.1 to 1.58.2

### Breaking changes

#### Theme variable `fontLineHeight` removed

The theme variable `fontLineHeight` has been removed. Update your theme object to use the new line height variables:

```tsx
// Before
theme={{
  typography: {
    fontLineHeight: '24px',
  }
}}

// After
theme={{
  fontLineHeightRegular: '24px',
  // Optional: Add more specific line heights if needed
  fontLineHeightSmall: '20px',
  fontLineHeightLarge: '28px',
  fontLineHeightExtraSmall: '18px',
}}
```

#### Theme `colorBorder` replaced with `colorBorderPrimary` and `colorBorderSecondary`

The single `colorBorder` theme variable has been replaced with two variables for clearer border styling.

For a consistent experience, use the same color for both new variables:

```tsx
// Before
theme={{
  colorBorder: '#E0E0E0'
}}

// After
theme={{
  colorBorderPrimary: '#E0E0E0',
  colorBorderSecondary: '#E0E0E0'
}}
```

## 0.26.0

### Features & Enhancements

- Create generalized RFI component as top-level export
- Add employment eligibility presentation component
- Update PayrollBlockerAlerts component to include RFI and recovery cases
- Add Dismissable Payroll Cancelled Alert
- Add success alerts for recovery case and information request submissions
- Add recovery cases and RFIs to payroll blocker list
- Add recovery case table
- Implement recovery case redebit functionality
- Handle unsupported information request response types

### Fixes

- Replace custom fonts with system fonts
- Add placeholder for empty error code in recovery cases list
- Remove text components from payroll dataview
- Add extra padding to alert content
- Reduce unordered list spacing
- Only render alert content container when children are present
- Remove text components from dataview
- Fix modal overflow
- File upload UI updates

### Chores & Maintenance

- Add gh action to auto assign PR reviewers
- Add /wireframemode cursor command for designer prototyping
- Add starttechspec cursor command for tech spec workflow
- Upgrade @gusto/embedded-api to 0.11.8
- Optimize CI workflow with parallel jobs and caching
- Bump @storybook/react-vite from 10.2.0 to 10.2.7
- Bump @storybook/addon-a11y from 10.2.0 to 10.2.6
- Bump @storybook/addon-onboarding from 10.2.0 to 10.2.6
- Bump @storybook/addon-docs from 10.2.0 to 10.2.7
- Bump @types/react from 19.2.9 to 19.2.11
- Bump @gusto/embedded-api from 0.11.9 to 0.11.11
- Bump @commitlint/cli from 20.3.1 to 20.4.0
- Bump @commitlint/config-conventional from 20.3.1 to 20.4.1
- Bump eslint-plugin-storybook from 10.2.0 to 10.2.7
- Bump dotenv from 17.2.3 to 17.2.4
- Bump globals from 17.1.0 to 17.3.0
- Bump @playwright/test from 1.58.0 to 1.58.1
- Bump i18next from 25.8.0 to 25.8.4
- Bump msw from 2.12.7 to 2.12.8
- Bump react-i18next from 16.5.3 to 16.5.4

## 0.25.0

### Features & Enhancements

- Add functionality for information request form
- Add functionality to information request list
- Add FileInputField and adapter
- Add FileInput component
- Update payroll list to avoid wrapping text and improve button placement
- Update to display payroll blockers before submitting payroll
- Update to hide job titles in edit payroll
- Add payroll cancellation guards
- Add payment history view
- Add reusable usePagination hook
- Hide direct deposit for employees without account set up
- Add skeleton for recovery cases
- Add skeleton for information requests
- Add bank account number to preview

### Fixes

- Remove duplicate payroll alert on calculate payroll
- Update to show warning banner with correct dates for late payroll
- Show immediate loading state when Calculate payroll button is clicked
- Prevent double loading during PayrollConfiguration pagination
- Cancel payroll from overview causing error
- Update inputs to format currency correctly
- Add empty state to CreatePaymentPresentation for contractors
- Display correct amount on alert when payroll is submitted
- Change payroll deadline notice text to read "by" instead of "on"
- Fix pagination visibility based on totalCount
- Align payroll breadcrumbs with design
- Remove submission failed prefix from submission blockers
- Update copy on cancel payroll modal
- Fix alignment for pay stub text in table on payroll overview
- Prevent negative numbers in input fields
- Prevent duplicate loading state on payroll landing

### Chores & Maintenance

- Upgrade embedded api to 0.11.7
- Upgrade Storybook from 8.6.15 to 10.1.11
- Migrate from Ladle to Storybook
- FSM cleanup
- Bump @gusto/embedded-api from 0.11.5 to 0.11.6
- Bump typescript-eslint from 8.53.1 to 8.54.0
- Bump @storybook/addon-docs from 10.1.11 to 10.2.0
- Bump @storybook/addon-onboarding from 10.1.11 to 10.2.0
- Bump @playwright/test from 1.57.0 to 1.58.0
- Bump globals from 16.5.0 to 17.1.0
- Bump @storybook/react-vite from 10.1.11 to 10.2.0
- Bump eslint-plugin-storybook from 10.1.11 to 10.2.0
- Bump prettier from 3.7.4 to 3.8.1
- Bump sass-embedded from 1.97.1 to 1.97.3
- Bump lodash from 4.17.21 to 4.17.23
- Bump @storybook/addon-a11y from 10.1.11 to 10.2.0
- Bump i18next from 25.7.3 to 25.8.0
- Bump vite-plugin-stylelint from 6.0.2 to 6.0.4
- Bump @types/react from 19.2.7 to 19.2.9
- Bump react-error-boundary from 6.0.0 to 6.1.0
- Bump typescript-eslint from 8.51.0 to 8.54.0
- Bump @testing-library/react from 16.3.1 to 16.3.2
- Bump react-hook-form from 7.69.0 to 7.71.1
- Bump react-i18next from 16.5.1 to 16.5.3
- Bump @commitlint/cli from 20.2.0 to 20.3.1
- Bump @commitlint/config-conventional from 20.2.0 to 20.3.1
- Bump msw from 2.12.4 to 2.12.7
- Bump axe-core from 4.11.0 to 4.11.1

## 0.24.1

### Fixes

- Add DC to supported states list

### Chores & Maintenance

- Bump react-i18next from 16.5.0 to 16.5.1
- Bump typescript-eslint from 8.50.1 to 8.51.0

## 0.24.0

### Features & Enhancements

- Add ConfirmWireDetailsComponent prop for customization
- Add PayrollLoading component adapter
- Provide a withReimbursements flag to conditionally hide reimbursements

### Fixes

- Add currency format and min value to dependents amount field
- Correctly pass consumer query client

### Chores & Maintenance

- Update dependabot config to respect already ticketed upgrades
- Bump typescript-eslint from 8.50.0 to 8.50.1
- Bump react-hook-form from 7.68.0 to 7.69.0
- Bump sass-embedded from 1.97.0 to 1.97.1

## 0.23.1

### Chores & Maintenance

- Revert react aria components upgrade

## 0.23.0

### Features & Enhancements

- Add support for all garnishment types
- Update to include earned fast ach in submission blockers
- Add contractor payment progress and functionality

### Fixes

- Restore defaults to icon button
- Updated copy on payroll overview
- Updated payrollHistory to display complete instead of paid
- Prevent multiple progress saved alerts on payroll overview
- Updated the payroll state machine to get the payroll dates
- Updated icons in payroll history action menu

### Chores & Maintenance

- Fix tree shaking and add pagination to adapter docs
- Export signatory components and add docs
- Add docs for confirm wire details and export payroll blockers
- Remove ability for custom deduction to be court-ordered
- Bump react-aria-components from 1.13.0 to 1.14.0
- Bump typescript-eslint from 8.49.0 to 8.50.0
- Bump @gusto/embedded-api from 0.11.3 to 0.11.4
- Bump i18next from 25.7.2 to 25.7.3
- Bump react-i18next from 16.4.0 to 16.5.0
- Bump eslint from 9.39.1 to 9.39.2
- Bump sass-embedded from 1.93.3 to 1.96.0

## 0.22.0

### Features & Enhancements

- Add support for fed/state lien garnishments
- Add notification for wire payroll submitted
- Update employee federal taxes to support pre 2020 W4
- Implement payroll overview updates based on radio selection
- Add contractor payment walking skeleton with FSM scaffolding

### Fixes

- Clean up confirm wire details with correct selected wire in
- Add .md extensions to internal doc links for GitHub browsing
- Update readme to reference existing docs files

### Chores & Maintenance

- Upgrade embedded API to 0.11.2
- Bump embedded-api version to 0.11.1
- Bump typescript-eslint from 8.48.0 to 8.49.0
- Bump dompurify from 3.3.0 to 3.3.1
- Bump vite-plugin-checker from 0.11.0 to 0.12.0
- Bump i18next from 25.7.1 to 25.7.2
- Bump @commitlint/config-conventional from 20.0.0 to 20.2.0
- Bump react-i18next from 16.3.5 to 16.4.0
- Bump @commitlint/cli from 20.1.0 to 20.2.0
- Bump msw from 2.12.3 to 2.12.4
- Bump react-hook-form from 7.67.0 to 7.68.0
- Bump prettier from 3.6.2 to 3.7.3

## 0.21.0

### Features & Enhancements

- Update base submit to separate UI portions
- Implement advance payroll status badges
- Add wire transfer confirmation flow for payroll
- Add infrastructure for experimental payroll hooks
- Update wire in form to use selected wire in id
- Add Contractor Payment Create component
- Add Contractor Payment Detail component
- Add Contractor Payment Overview component
- Add Contractor Payment Edit component
- Add Contractor Payment History component

### Fixes

- Fixed modal button styling
- Update footer to right-align when single button

### Chores & Maintenance

- Swap in new deductions/child support form components
- Bump msw from 2.12.2 to 2.12.3
- Bump @types/react from 19.2.6 to 19.2.7
- Bump typescript-eslint from 8.47.0 to 8.48.0
- Bump react-hook-form from 7.66.1 to 7.67.0
- Bump i18next from 25.6.3 to 25.7.1
- Bump mdast-util-to-hast from 13.2.0 to 13.2.1
- Bump tsx from 4.20.6 to 4.21.0

## 0.20.0

### Features & Enhancements

- Update bank account to accept 1-17 digits

### Fixes

- Apply antialiasing globally

### Chores & Maintenance

- Bump react-i18next from 16.3.3 to 16.3.5
- Bump i18next from 25.6.2 to 25.6.3
- Bump lint-staged from 16.2.6 to 16.2.7
- Bump @types/react from 19.2.5 to 19.2.6

## 0.19.0

### Features & Enhancements

- Add Banner component for displaying important messages and alerts
- Update Badge component radius styling
- Remove ul from base.css and update components to use List component
- Restore spacing values to input groups
- Normalize translation keys and add translation guidelines

### Chores & Maintenance

- Upgrade to Gusto Embedded API v0.10.2
- Update custom deductions form to use latest input components
- Update documentation for Gusto API v2025-06-15 upgrade

### Breaking changes

#### Translation key normalization

Translation keys have been normalized to follow a consistent naming convention. If you have custom dictionary overrides, you may need to update your translation keys to match the new format. Going forward, all translation keys will maintain this normalized format for consistency across the SDK.

## 0.18.0

### Features & Enhancements

- Add Modal component
- Update Tabs to allow for responsive behavior
- Update to provide all profile fields on admin review
- Updates UI for deductions v2
- Update autogenerated component adapter props docs
- Add error handling for payroll processing

### Fixes

- Update to restore translations in federal taxes
- Fix responsive layouts in payroll components
- Fix clearing alerts when leaving overview step

### Refactoring

- Normalize date formatting and consolidate hooks into single location

### Chores & Maintenance

- Upgrade to Gusto Embedded API v2025-06-15
- Bump react-hook-form from 7.65.0 to 7.66.0
- Bump typescript-eslint from 8.46.2 to 8.46.3
- Bump @ladle/react from 5.1.0 to 5.1.1
- Bump react-i18next from 16.2.3 to 16.2.4
- Bump eslint from 9.39.0 to 9.39.1
- Bump @eslint/js from 9.39.0 to 9.39.1
- Bump eslint from 9.38.0 to 9.39.0
- Bump sass-embedded from 1.93.2 to 1.93.3
- Bump globals from 16.4.0 to 16.5.0
- Bump @eslint/js from 9.38.0 to 9.39.0
- Bump react-i18next from 16.2.1 to 16.2.3

## 0.17.0

### Features & Enhancements

- Add payroll deadline alert to payroll configuration
- Enable responsive breadcrumb behavior
- Add DescriptionList component with flexible term/description support
- Update payment method copy for self onboarding

### Fixes

- Remove base image styles in favor of emptydata styles
- Remove unused style from base.scss

### Chores & Maintenance

- Bump react-i18next from 16.1.0 to 16.2.1
- Bump lint-staged from 16.2.5 to 16.2.6

## 0.16.0

### Features & Enhancements

- Add breadcrumb navigation to payroll flow component
- Add CTA (Call to Action) functionality to payroll flow breadcrumbs
- Add translation support for pay schedule names
- Enable multiple resource file loading in useI18n hook

### Fixes

- Memoize employee UUID array and switch to API filtering for better performance

### Chores & Maintenance

- Add missing run payroll documentation
- Bump react-i18next from 16.0.1 to 16.1.0
- Bump eslint from 9.37.0 to 9.38.0
- Bump vite from 6.4.0 to 6.4.1
- Bump typescript-eslint from 8.46.1 to 8.46.2
- Bump lint-staged from 16.2.4 to 16.2.5
- Bump msw from 2.11.5 to 2.11.6

## 0.15.0

### Features & Enhancements

- Remove deprecated payroll flow and unstable prefix - Payroll components are now stable
- Implement pagination for payroll configuration
- Add logic to hide skip payroll functionality
- Add emptyState back to DataView component
- Sort payroll config by API instead of client for better performance

### Fixes

- Update PayrollHistory to include correct amount
- Fix twoPercentShareholder form integration and error handling

### Refactoring

- Refactor pagination control to uncontrolled component

### Chores & Maintenance

- Upgrade embedded client to latest 0.8.1
- Bump dompurify from 3.2.7 to 3.3.0
- Bump react-hook-form from 7.64.0 to 7.65.0
- Bump vite from 6.3.6 to 6.4.0
- Bump typescript-eslint from 8.46.0 to 8.46.1
- Bump eslint-plugin-react-refresh from 0.4.23 to 0.4.24

## 0.14.1

### Fixes

- Bug fixes and improvements

## 0.14.0

### Features & Enhancements

- Add LoadingSpinner component and normalize loading behavior across payroll components
- Implement payroll blockers for calculate payroll
- Add warning when employees are getting paid by check
- Add payroll receipt and summary navigation in PayrollHistory
- Add payroll totals for company pays
- Update FLSA minimum salary amount

### Fixes

- Update Text inside table cells to use span instead of div for proper HTML semantics

### Chores & Maintenance

- Upgrade embedded API client to latest version
- Upgrade various production and development dependencies for improved stability

## 0.13.4

### Fixes

- Patch release for bug fixes and improvements around finite state machines

## 0.13.3

### Fixes

- Apply system styles to alert UI for consistent styling
- Hide admin fields when self-onboarding and add form validation
- Update useField to correctly handle component props
- Replace self-onboarding checkbox with switchfield card component

### Chores & Maintenance

- Bump react-hook-form from 7.62.0 to 7.63.0
- Bump robot3 from 1.1.1 to 1.2.0
- Bump typescript-eslint from 8.44.0 to 8.44.1
- Bump eslint from 9.35.0 to 9.36.0
- Bump eslint-plugin-react-refresh from 0.4.20 to 0.4.21
- Bump tsx from 4.20.5 to 4.20.6
- Bump sass-embedded from 1.92.1 to 1.93.2
- Bump msw from 2.11.2 to 2.11.3
- Bump lint-staged from 16.1.6 to 16.2.0
- Bump @eslint/js from 9.35.0 to 9.36.0

## 0.13.2

### Features & Enhancements

- Add alert for edit payroll success
- Add payroll type and pay date to PayrollList
- Add comprehensive footer support to DataView components
- Implement PayrollHistory presentation layer
- Implement new deductions empty state UI

### Chores & Maintenance

- Upgrade embedded API to 0.6.11
- Bump dompurify from 3.2.6 to 3.2.7

## 0.13.1

### Fixes

- Patch release for bug fixes and improvements

## 0.13.0

### Features & Enhancements

- Infrastructural work to support eventual RunPayroll early access

## 0.12.3

### Features & Enhancements

- Separate `Employee.Taxes` into separate `Employee.StateTaxes` and `Employee.FederalTaxes` components and deprecate `Employee.Taxes` (See upgrade guide below)
- Add CTA (Call to Action) functionality to ProgressBar component
- Expose Payroll components as UNSTABLE for early access
- Add Payroll Submit API call functionality

### Fixes

- Fix documentation links ending with .md extension

### Chores & Maintenance

- Upgrade various development dependencies for improved stability
- Update embedded API to latest version

### Migrating `Employee.Taxes` to `Employee.StateTaxes` and `Employee.FederalTaxes`

We have split the `Employee.Taxes` component into dedicated `Employee.StateTaxes` and `Employee.FederalTaxes` components. The `Employee.Taxes` component is now deprecated and will be removed in a future version.

#### Component Usage

**Before (using combined Employee.Taxes):**

```tsx
import { Employee } from '@gusto/embedded-react-sdk'

// In employee onboarding flow
<Employee.Taxes
  employeeId="employee-id"
  isAdmin
  onEvent={(eventType) => {
    if (eventType === componentEvents.EMPLOYEE_TAXES_DONE) {
      // called when taxes is done
    }
  }}
/>

// In self-onboarding flow
<Employee.Taxes
  employeeId="employee-id"
  isAdmin={false}
  onEvent={(eventType) => {
    if (eventType === componentEvents.EMPLOYEE_TAXES_DONE) {
      // called when taxes is done
    }
  }}
/>
```

**After (using separate components):**

```tsx
import { Employee } from '@gusto/embedded-react-sdk'

// In employee onboarding flow - Federal Taxes step
<Employee.FederalTaxes
  employeeId="employee-id"
  onEvent={(eventType) => {
    if (eventType === componentEvents.EMPLOYEE_FEDERAL_TAXES_DONE) {
      // called when federal taxes is done
    }
  }}
/>

// In employee onboarding flow - State Taxes step
<Employee.StateTaxes
  employeeId="employee-id"
  isAdmin
  onEvent={(eventType) => {
    if (eventType === componentEvents.EMPLOYEE_STATE_TAXES_DONE) {
      // called when state taxes is done
    }
  }}
/>

// In self-onboarding flow - Federal Taxes step
<Employee.FederalTaxes
  employeeId="employee-id"
  onEvent={(eventType) => {
    if (eventType === componentEvents.EMPLOYEE_FEDERAL_TAXES_DONE) {
      // called when federal taxes is done
    }
  }}
/>

// In self-onboarding flow - State Taxes step
<Employee.StateTaxes
  employeeId="employee-id"
  isAdmin={false}
  onEvent={(eventType) => {
    if (eventType === componentEvents.EMPLOYEE_STATE_TAXES_DONE) {
      // called when state taxes is done
    }
  }}
/>
```

## 0.12.2

### Features & Enhancements

- Add CTA (Call to Action) functionality to ProgressBar component
- Expose Payroll components as UNSTABLE for early access
- Add Payroll Submit API call functionality

### Fixes

- Fix contractor payment details validation and display
- Fix contractor ID not being passed correctly from profile to submit
- Fix self onboarding switch with correct onboarding status

### Chores & Maintenance

- Upgrade react-i18next from 15.6.0 to 15.7.0
- Upgrade react-hook-form from 7.60.0 to 7.62.0
- Update embedded API to latest version

## 0.12.1

### Fixes

- Fix contractor payment details validation and display
- Fix contractor ID not being passed correctly from profile to submit

### Chores & Maintenance

- Upgrade react-i18next from 15.6.0 to 15.7.0
- Upgrade react-hook-form from 7.60.0 to 7.62.0
- Update embedded API to latest version

## 0.12.0

### Updated theming

We have updated our theming approach for the SDK which is a breaking change. See the breaking changes section for this release below for more information.

### Features & Enhancements

- Expose Speakeasy hooks to consumers of SDK for enhanced API interaction capabilities
- Navigate to add mode when payschedule list is empty
- Use virtualization to optimize comboboxes with long lists
- Update Button styling and variants

### Fixes

- Fix deductions state machine flow and auto-redirect behavior
- Fix deductions copy and export components
- Fix pay schedule preview component registration to react-hook-form
- Fix DatePicker timezone issue
- Fix react-aria select onChange behavior
- Fix vite CSS file name requirement on v6
- Fix console issues in readme publish and type issue in select
- Fix dependencies to satisfy dependabot
- Fix only update onboarding status for admin
- Fix eliminate flash between datacards and datatable
- Fix mark required fields as required to prevent optional label display

### Chores & Maintenance

- Update theming infrastructure and migrate all components to use new flat theme variables
- Change timeout for long running e2e test to 20s
- Add cursor rule files for AI assistance
- Fix docs publishing issues

### Breaking changes

> Note: We are pre alpha and are regularly iterating on the SDK as we learn more about our consumers and their needs which sometimes involves breaking changes. [Read more about our current versioning strategy here](./docs/04/01/versioning.md).

#### Legacy theming infrastructure has been removed in favor of simplified flat theme approach

The legacy theming system with nested objects and complex component-specific themes has been updated. The new system uses a flat theme object that is more straightforward and easier to use.

See the following docs for more context:

- [Theming overview](./docs/theming/theming.md)
- [Theme variables inventory](./docs/theming/theme-variables.md)

The following example provides a before and after with a mapping of the old theme object to the new equivalent.

**Before (nested structure):**

```tsx
<GustoProvider
  theme={{
    typography: {
      font: 'Geist', // Maps to fontFamily
      fontWeight: {
        regular: 400, // Maps to fontWeightRegular
        medium: 500, // Maps to fontWeightMedium
        semibold: 600, // Maps to fontWeightSemibold
        bold: 700, // Maps to fontWeightBold
      },
      fontSize: {
        small: '14px', // Maps to fontSizeSmall
        regular: '16px', // Maps to fontSizeRegular
        medium: '18px', // Maps to fontSizeLarge
      },
      headings: {
        1: '32px', // Maps to fontSizeHeading1
        2: '24px', // Maps to fontSizeHeading2
        3: '20px', // Maps to fontSizeHeading3
        4: '18px', // Maps to fontSizeHeading4
        5: '16px', // Maps to fontSizeHeading5
        6: '14px', // Maps to fontSizeHeading6
      },
      textColor: '#1C1C1C', // Maps to colorBodyContent
    },
    colors: {
      gray: {
        100: '#FFFFFF', // Maps to colorBody
        200: '#FBFAFA', // Maps to colorBodyAccent
        300: '#F4F4F3', // Maps to colorBodyAccent
        400: '#EAEAEA', // Maps to colorBorder
        500: '#DCDCDC', // Maps to inputBorderColor
        600: '#BABABC', // Maps to colorBodySubContent
        700: '#919197', // Maps to colorBodySubContent
        800: '#6C6C72', // Maps to colorBodySubContent
        900: '#525257', // Maps to colorPrimaryAccent
        1000: '#1C1C1C', // Maps to colorPrimary & colorBodyContent
      },
      error: {
        100: '#FFF7F5', // Maps to colorError
        500: '#D5351F', // Maps to colorErrorAccent
        800: '#B41D08', // Maps to colorErrorContent
      },
    },
    input: {
      fontSize: '14px', // Maps to inputLabelFontSize
      radius: '8px', // Maps to inputRadius
      textColor: '#1C1C1C', // Maps to inputContentColor
      borderColor: '#DCDCDC', // Maps to inputBorderColor
      background: '#FFFFFF', // Maps to inputBackgroundColor
    },
    button: {
      fontSize: '14px', // Maps to fontSizeSmall
      fontWeight: 500, // Maps to fontWeightMedium
      borderRadius: '6px', // Maps to buttonRadius
      primary: {
        color: '#FFFFFF', // Maps to colorPrimaryContent
        bg: '#1C1C1C', // Maps to colorPrimary
        borderColor: '#1C1C1C', // Maps to colorPrimary
      },
    },
    focus: {
      color: '#1C1C1C', // Maps to focusRingColor
      borderWidth: '2px', // Maps to focusRingWidth
    },
    shadow: {
      100: '0px 1px 2px 0px rgba(10, 13, 18, 0.05)', // Maps to shadowResting
      200: '0px 4px 6px 0px rgba(28, 28, 28, 0.05), 0px 10px 15px 0px rgba(28, 28, 28, 0.10)', // Maps to shadowTopmost
    },
    badge: {
      borderRadius: '16px', // Maps to badgeRadius
    },
    radius: '6px', // Maps to buttonRadius (default)
    transitionDuration: '200ms', // Maps to transitionDuration
  }}
>
  {children}
</GustoProvider>
```

**After (simplified flat structure):**

```tsx
<GustoProvider
  theme={{
    fontFamily: 'Geist',
    fontWeightRegular: '400',
    fontWeightMedium: '500',
    fontWeightSemibold: '600',
    fontWeightBold: '700',
    fontSizeSmall: '14px',
    fontSizeRegular: '16px',
    fontSizeLarge: '18px',
    fontSizeHeading1: '32px',
    fontSizeHeading2: '24px',
    fontSizeHeading3: '20px',
    fontSizeHeading4: '18px',
    fontSizeHeading5: '16px',
    fontSizeHeading6: '14px',
    colorBody: '#FFFFFF',
    colorBodyAccent: '#F4F4F3',
    colorBodyContent: '#1C1C1C',
    colorBodySubContent: '#6C6C72',
    colorBorder: '#EAEAEA',
    colorPrimary: '#1C1C1C',
    colorPrimaryAccent: '#525257',
    colorPrimaryContent: '#FFFFFF',
    colorError: '#FFF7F5',
    colorErrorAccent: '#D5351F',
    colorErrorContent: '#B41D08',
    inputRadius: '8px',
    inputBackgroundColor: '#FFFFFF',
    inputBorderColor: '#DCDCDC',
    inputContentColor: '#1C1C1C',
    inputLabelFontSize: '16px',
    buttonRadius: '8px',
    focusRingColor: '#1C1C1C',
    focusRingWidth: '2px',
    shadowResting: '0px 1px 2px 0px rgba(10, 13, 18, 0.05)',
    shadowTopmost:
      '0px 4px 6px 0px rgba(28, 28, 28, 0.05), 0px 10px 15px 0px rgba(28, 28, 28, 0.10)',
    badgeRadius: '16px',
    transitionDuration: '200ms',
  }}
>
  {children}
</GustoProvider>
```

## 0.11.3

- Minor release to assist in docs publishing

## 0.11.2

- Expose Speakeasy hooks to consumers of SDK for enhanced API interaction capabilities
- Update checkbox and checkboxgroup components to use new theme variables
- Update alert component to use new theme variables
- Update field components to use new theme variables
- Update input components to use new theme variables
- Update Button styling and variants
- Navigate to add mode when payschedule list is empty
- Use virtualization to optimize comboboxes with long lists
- Change timeout for long running e2e test to 20s
- Add cursor rule files for AI assistance

## 0.11.1

- Fix updating onboarding status for employee when self onboarding
- Fix eliminate flashing empty fields in compensation component
- Fix mark fields as required to match server validation
- Chore - Add github action to be utilized for readme deploy

## 0.11.0

- Update peer dependencies to support React 18
- Add contractor submit block
- Add contractor profile

### Breaking changes

> Note: We are pre alpha and are regularly iterating on the SDK as we learn more about our consumers and their needs which sometimes involves breaking changes. [Read more about our current versioning strategy here](./docs/04/01/versioning.md).

#### Remove exports for compound components

Previously we were exporting subcomponents such as `Employee.EmployeeList.Head` and `Employee.Compensation.Form` etc. We have removed those exports in favor of only exporting the blocks. Ex. only exporting `Employee.EmployeeList` and `Employee.Compensation` etc.

## 0.10.7

- Upgrade embedded api to fix state taxes validation issue
- Fix tax rate fields preventing form submission
- Remove unused docs tests
- Fix RC publish script to allow for branch selection

## 0.10.6

### Fixes

- Fixed company state taxes validation issue
- Fixed document signer state machine signatory issues

## 0.10.5

### Fixes

- Corrected an issue where Pay Schedule wasn't clearing errors on cancel navigation

## 0.10.4

### Fixes

- Fix pay preview functionality in PaySchedule component
- Fix translation type issues
- Restore missing EIN link

### Chores & Maintenance

- Polish contractor table component
- Add RC release and unpublish workflow
- Introduce frontmatter generator for docs
- Introduce preview environment for docs
- Remove inline styles in favor of CSS modules
- Remove axe tests from e2e to stabilize test runs

## 0.10.3

- Expose types for adapter and create a loading indicator provider
- Remove manual invalidation in favor of automatic invalidation after mutation
- Invalidate queryCache after running mutation API
- Produce lockfile for documentation to better organize frontmatter for Github Action
- Reorganize docs to match readme hierarchy

## 0.10.2

### Fixes

- Fix bank account not found error
- Fix ComboBox focus ring

### Chores & Maintenance

- Add reset to InternalError and clean up error handling
- Add initial contractor onboarding documentation
- Add contractor address tests

## 0.10.1

- Fixed work address being stale when editing an existing employee in employee onboarding

## 0.10.0

### Features & Enhancements

- Added contractor payment method with custom validation, including handling for masked account numbers
- Added `annualMaximum` field to DeductionForm with comprehensive tests
- Added PaymentMethod percentage validation tests

### Fixes

- Correctly set version for employee taxes
- Set correct mode on deductions cancel
- Skip state taxes for states that only have questions for admins
- Allow special characters in user name
- Fix split validation
- Fix withholding allowance of 0 causing error on state tax submission
- Restore proper SSN validation
- Update rate to not be labeled optional when it is required

### Chores & Maintenance

- Upgrade embedded API version to 0.6.4
- Update changelog with breaking changes and update docs

## 0.9.0

- Added new Contractor.Address form component for managing contractor address information
- Improved ComboBox accessibility and added comprehensive component tests
- Added accessibility testing infrastructure with foundational component coverage
- Added accessibility tests to complex interactive and data components
- Fixed state tax boolean validation issues
- Updated Gusto embedded-api version to the latest

### Breaking changes

Be sure to note the breaking change listed below for version 0.8.2 around component renaming and removal of the top level Flow component.

## 0.8.2

- Refactored employee flow components structure and improved organization within Employee namespace
- Added component-level dictionary override functionality for improved internationalization
- Updated state taxes component to support API-based validation messages
- Fixed commission Zod schema validation issues
- Fixed issue with headers not being passed properly through our API client

### Breaking changes

> Note: We are pre alpha and are regularly iterating on the SDK as we learn more about our consumers and their needs which sometimes involves breaking changes. [Read more about our current versioning strategy here](./docs/04/01/versioning.md).

#### Rename components to remove the "Flow" naming suffix

The following components have been updated to remove the "Flow" naming suffix.

| Old name                      | Updated name              |
| ----------------------------- | ------------------------- |
| `Employee.DocumentSignerFlow` | `Employee.DocumentSigner` |
| `Company.LocationsFlow`       | `Company.Locations`       |
| `Company.BankAccountFlow`     | `Company.BankAccount`     |
| `Company.StateTaxesFlow`      | `Company.StateTaxes`      |
| `Company.DocumentSignerFlow`  | `Company.DocumentSigner`  |

#### Removed top level Flow component and renamed flow subcomponents

We have removed the top level `Flow` component and have migrated the flow subcomponents to `Employee` and `Company` respectively.

| Old name                          | Updated name                  |
| --------------------------------- | ----------------------------- |
| `Flow.EmployeeOnboardingFlow`     | `Employee.OnboardingFlow`     |
| `Flow.EmployeeSelfOnboardingFlow` | `Employee.SelfOnboardingFlow` |

Some examples of before/after:

_Before_

```tsx
import { Flow } from '@gusto/embedded-react-sdk'

...

<Flow.EmployeeOnboardingFlow ... />
<Flow.EmployeeSelfOnboardingFlow ... />

```

_After_

```tsx
import { Employee } from '@gusto/embedded-react-sdk'

...

<Employee.OnboardingFlow ... />
<Employee.SelfOnboardingFlow ... />
```

## 0.8.1

- Replaced Valibot with Zod for bundle size reduction. Also included zod as a dependency
- Updated package.json to fix an issue with types being unavailable for consumers
- Misc style corrections and consistency fixes
- Updated component adapter documentation to include generated props
- bug: GWS-4966 headers not being set properly for requests when configured in GustoProvider
- moved APIProvider into `embedded-react-sdk` from `embedded-api` package

## 0.8.0

- Company Onboarding flow improvements and fixes:
  - Added comprehensive Company.OnboardingFlow component that guides users through the entire onboarding process
  - Introduced Company.OnboardingOverview component for tracking onboarding progress
  - Improved state management and context handling for onboarding components
  - Enhanced documentation for company onboarding workflow
- Added Company.StateTaxes component for managing state tax requirements
  - Support for state-specific tax forms and requirements
  - Ability to update state tax settings with validation
- Component Adapter initial implementation available with most components (Docs coming soon)
- Rework of exports to enable better tree shaking
- Breadcrumbs have been replaced with Progress Bar for improved user experience
- Common RequirementsList component added

### Breaking changes

> Note: We are pre alpha and are regularly iterating on the SDK as we learn more about our consumers and their needs which sometimes involves breaking changes. [Read more about our current versioning strategy here](./docs/04/01/versioning.md).

#### Deprecation of GustoApiProvider in favor of GustoProvider

`GustoApiProvider` has been deprecated and will be removed in a future version. Please update your code to use `GustoProvider` instead:

```tsx
// Before
<GustoApiProvider config={{ baseUrl: 'https://api.example.com' }}>
  {children}
</GustoApiProvider>

// After
<GustoProvider config={{ baseUrl: 'https://api.example.com' }}>
  {children}
</GustoProvider>
```

## 0.7.0

- Add company federal taxes component
- Refactor existing components to use generated speakeasy hooks and infrastructure
- Implement separation of form inputs from react hook form

### Breaking changes

> Note: We are pre alpha and are regularly iterating on the SDK as we learn more about our consumers and their needs which sometimes involves breaking changes. [Read more about our current versioning strategy here](./docs/04/01/versioning.md).

#### Update default values from snake case to camel case

For internal consistency in our codebase, we updated the `defaultValues` props for all Employee components from snake case values (ex. `first_name`) to be camel cased instead (ex. `firstName`). For example, where before you would do:

```tsx
<Employee.Profile
  defaultValues={{
    employee: {
      first_name: 'Angela',
      last_name: 'Martin'
    },
    homeAddress: {
      street_1: '123 Fake St'
    }
  }}
  ...
/>

// or

<Employee.Compensation
  defaultValues={{
    flsa_status: 'Exempt'
  }}
  ...
>
```

You would do the following instead::

```tsx
<Employee.Profile
  defaultValues={{
    employee: {
      firstName: 'Angela',
      lastName: 'Martin'
    },
    homeAddress: {
      street1: '123 Fake St'
    }
  }}
  ...
/>

// or

<Employee.Compensation
  defaultValues={{
    flsaStatus: 'Exempt'
  }}
  ...
>
```

#### DocumentSigner has been renamed to DocumentSignerFlow

> This was actually reverted in 0.8.2. If you have DocumentSigner as the component name, you can continue to use that if you are on 0.8.2 or later. Between 0.7.0 up until 0.8.2 the naming is DocumentSignerFlow

Where you would previously do

```tsx
<Employee.DocumentSigner employeeId="some-id" onEvent={() => {}} />
```

You should update the naming as follows:

```tsx
<Employee.DocumentSignerFlow employeeId="some-id" onEvent={() => {}} />
```

## 0.6.0

- Allow for default value for flsa_status (employment type field) in compensation
- The default font that ships with the SDK has been updated to 'Geist' so that will update if you do not have a default font specified in your theme
- Update company Industry component to use speakeasy
- Update Employee List component to use speakeasy
- Add a CalendarDisplay component and introduce it to Company PaySchedule component
- Add `isSelfOnboardingEnabled` prop to Employee profile components to disallow self onboarding
- Add company PaySchedule component
- Add styling to SDK internal error component

### Breaking changes

> Note: We are pre alpha and are regularly iterating on the SDK as we learn more about our consumers and their needs which sometimes involves breaking changes. [Read more about our current versioning strategy here](./docs/04/01/versioning.md).

#### Update GustoApiProvider `baseUrl` property to use an absolute URL

Ex. previously you could set a `baseUrl` to a relative URL as follows

```ts
<GustoApiProvider
  config={{
    baseUrl: `some/url/path/`,
  }}
  ...
>
...
</GustoApiProvider>
```

Moving forward, we require setting an absolute URL. Ex updating to be:

```ts
<GustoApiProvider
  config={{
    baseUrl: `https://api.example.com/some/url/path/`,
  }}
  ...
>
...
</GustoApiProvider>
```

#### fontWeight override for typography theme has been changed from `book` to `regular`

Ex. so if you were overriding the `fontWeight` property before using `book`

```ts
<GustoApiProvider
  theme={{
    typography: {
      fontWeight: {
        book: 400,
      },
    },
  }}
  ...
>
...
</GustoApiProvider>
```

You will want to update to use `regular` instead as follows

```ts
<GustoApiProvider
  theme={{
    typography: {
      fontWeight: {
        regular: 400,
      },
    },
  }}
  ...
>
...
</GustoApiProvider>
```

## 0.5.0

- Update to require proxy to add IP address via `x-gusto-client-ip` header
- Responsive table style updates
- Initial speakeasy integration
- Addition of company document signer

## 0.4.1

- Fix for self onboarding profile form validation

## 0.4.0

- Added responsive behavior to foundational components
- Tables now adapt to small viewports using a card-based UI
- Adjusted theme colors for a more neutral appearance
- Fixed layout inconsistencies in buttons and modals
- Add company assign signatory form
- Add company documents list

## 0.3.0

- Updated README to include more comprehensive documentation
- Pagination for EmployeeList
- Responsive theme updates
- Increased stability

## 0.2.0

- Upgraded React to v19
