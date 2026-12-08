# SDK Architecture

## ComponentsContext Pattern

All UI rendering goes through the ComponentsContext adapter. **Never import UI primitives directly** -- always use the context:

```tsx
const Components = useComponentContext()
return <Components.TextInput {...props} />
```

`ComponentsProvider` supplies the full component map (Button, TextInput, Select, Alert, Badge, Heading, Text, etc.). `GustoProvider` accepts `Partial<ComponentsContextType>` and fills in defaults, allowing partners to override UI components with their own design system.

## Field Components for react-hook-form

When rendering inputs inside a react-hook-form `FormProvider`, use the Field components from `src/components/Common/Fields/`:

- `TextInputField`, `TextAreaField`, `NumberInputField`, `DatePickerField`
- `SelectField`, `ComboBoxField`, `MultiSelectComboBoxField`
- `CheckboxField`, `CheckboxGroupField`, `RadioGroupField`, `SwitchField`
- `FileInputField`, `PercentageField`

Field components use `useField()` internally, which connects to react-hook-form via `useController` + `useFormContext`. The parent component wraps children with `FormProvider` from `useForm()`, and Field components just need a `name` prop to register.

For inputs outside of a react-hook-form context (e.g. controlling local state, filters, or standalone interactions), use the UI primitives from `useComponentContext()` directly instead (e.g. `Components.TextInput`, `Components.Select`).

```tsx
// Parent sets up the form
const formMethods = useForm<MyInputs>({ ... })
return (
  <FormProvider {...formMethods}>
    <MyFormContent />
  </FormProvider>
)

// Child uses Field components
<TextInputField name="firstName" label={t('firstNameLabel')} />
<SelectField name="state" options={stateOptions} />
```

## Component Organization

```text
src/components/
├── Common/         # Shared UI primitives and Field components
│   ├── Fields/     # Form-connected Field components (use these for forms)
│   └── UI/         # Low-level UI components (accessed via ComponentsContext)
├── Company/        # Company domain features
├── Employee/       # Employee domain features
├── Contractor/     # Contractor domain features
├── Payroll/        # Payroll domain features
└── Flow/           # Multi-step flow orchestration
```

## API Layer (`@gusto/embedded-api`)

All API calls go through the `@gusto/embedded-api` package, which provides React Query hooks with Zod schema validation.

### Import Paths

```tsx
import { useEmployeesListSuspense } from '@gusto/embedded-api/react-query/employeesList'
import { usePayrollsUpdateMutation } from '@gusto/embedded-api/react-query/payrollsUpdate'
import type { Employee } from '@gusto/embedded-api/models/components/employee'
import type { APIError } from '@gusto/embedded-api/models/errors/apierror'
```

- `@gusto/embedded-api/react-query/<operation>` -- React Query hooks
- `@gusto/embedded-api/models/components/<name>` -- Component/entity types
- `@gusto/embedded-api/models/operations/<name>` -- Operation request/response types
- `@gusto/embedded-api/models/errors/<name>` -- Error types (`APIError`, `SDKValidationError`, `UnprocessableEntityError`)

### Hook Naming Convention

- **Suspense queries**: `use<Resource><Action>Suspense` (e.g. `useEmployeesListSuspense`, `usePayrollsGetSuspense`)
- **Regular queries**: `use<Resource><Action>` (e.g. `useEmployeesList`, `useBankAccountsGet`)
- **Mutations**: `use<Resource><Action>Mutation` (e.g. `useContractorsCreateMutation`, `usePayrollsCalculateMutation`)

### Error Handling

Mutations are typically wrapped in `baseSubmitHandler` which handles API errors consistently:

```tsx
await baseSubmitHandler({}, async () => {
  await updatePayroll({
    request: { companyId, payrollId, payrollUpdate: { ... } },
  })
})
```

For query-specific error handling, use `throwOnError`:

```tsx
const { data } = useContractorPaymentsGetReceipt(
  { contractorPaymentUuid: payment.uuid! },
  {
    throwOnError: (error: Error) => {
      if (error instanceof APIError && error.httpMeta.response.status === 404) {
        return false
      }
      return true
    },
  },
)
```

### Wrapper Hooks

Complex data-fetching scenarios are wrapped in custom hooks that combine multiple embedded-api hooks with pagination, retries, or form logic (e.g. `usePayrollConfigurationData`, `useContractorProfile`, `usePreparedPayrollData`).

## Styling

SCSS modules for component styles. The `@/styles/Helpers` module is globally available via Vite's preprocessor config -- never re-import it with `@use`.

## i18n

All user-facing text uses i18next. Translation types are generated via `npm run derive:i18n`. Use the `useTranslation` hook to access translations.

## Provider Stack

```text
GustoProvider
  → ComponentsProvider (UI component map)
  → ThemeProvider
  → LocaleProvider / I18nextProvider
  → ApiProvider (React Query + auth)
  → {children}
```

## Testing

- Prefer a small set of representative test cases (happy path, key error path, meaningful edge case) over many shallow variations that assert the same behavior with different data — e.g. don't write separate tests for rendering with the name "Alice", "Bob", and "Charlie" when one case covers the behavior.

### Assertion style: prefer positive contracts

Assert what something **is**, not what it **isn't**. The set of properties an object doesn't have, methods it doesn't expose, or strings it doesn't contain is unbounded — every passing negative assertion is one of infinite possibilities, and the test gains no real signal from it.

```ts
// BAD — negative-space assertions over an infinite solution space
expect(entry).not.toHaveProperty('format')
expect(entry).not.toHaveProperty('isRemainder')
expect(rendered).not.toContain('admin')
expect(api).not.toBeUndefined()
```

```ts
// GOOD — positive shape assertion. If the shape changes intentionally (e.g.
// a new field is added), this test still passes. If a field changes type or
// goes missing, it fails — exactly when you want it to.
expect(entry).toMatchObject({
  uuid: 'bank-1',
  name: 'Chase',
  hiddenAccountNumber: 'XXXX0000',
})
expect(typeof entry.Field).toBe('function')
```

Use a negative assertion only when the **absence** is the contract under test — e.g. `expect(mutationResolver).not.toHaveBeenCalled()` when the test exists specifically to prove the API wasn't hit, or `expect(screen.queryByRole('dialog')).toBeNull()` when verifying a modal didn't open. The principle: a negative assertion needs a _named, observable behavior_ it's guarding, not just "this object happens not to have X right now."

If you're tempted to add `not.toHaveProperty` to assert internal encapsulation (e.g. "the hook doesn't leak internal state"), prefer instead a positive assertion on the documented contract — partner-facing types and integration tests carry that load far better than property-absence checks.

### Asserting on HTTP requests

When a test needs to verify which HTTP requests went out (verb, path, body, call count, ordering across endpoints), use `vi.fn()` to wrap the MSW resolver. Do **not** introduce a custom request-spy utility — vitest and MSW already provide everything needed.

Always pass the resolver type as a generic to `vi.fn` — without it, `request` is inferred as `any` and `request.json()` / `request.url` fail `@typescript-eslint/no-unsafe-call`. Import the type from `msw`:

```ts
import { HttpResponse, type HttpResponseResolver } from 'msw'
```

Per-endpoint assertions (call count, request body):

```ts
let createJobBody: Record<string, unknown> | null = null
const createJobResolver = vi.fn<HttpResponseResolver>(async ({ request }) => {
  createJobBody = (await request.json()) as Record<string, unknown>
  return HttpResponse.json({ uuid: 'new-job-uuid' /* ... */ }, { status: 201 })
})

server.use(handleCreateEmployeeJob(createJobResolver))

// ...interact with the component...

expect(createJobResolver).toHaveBeenCalledTimes(1)
expect(createJobBody).toMatchObject({ title: 'Engineer', hire_date: '2025-01-15' })
```

Cross-endpoint ordering — use `toHaveBeenCalledBefore`:

```ts
expect(createJobResolver).toHaveBeenCalledBefore(updateCompensationResolver)
```

Path assertions when the path itself encodes IDs (e.g., `PUT /v1/jobs/:id`) — capture the URL inside the resolver:

```ts
let updateJobPath: string | null = null
const updateJobResolver = vi.fn<HttpResponseResolver>(({ request }) => {
  updateJobPath = new URL(request.url).pathname
  return HttpResponse.json({/* ... */})
})

// ...
expect(updateJobPath).toBe('/v1/jobs/job-uuid')
```

When you want to assert that a specific endpoint was _not_ called, register its handler with a `vi.fn()` resolver alongside the one(s) you do expect, then `expect(resolver).not.toHaveBeenCalled()`. This is more explicit than relying on the default mock returning success.

Most form-hook tests don't need this at all — assertions on the rendered DOM, the `onEvent`/`onSaved` callback payload, and the hook's `data`/`status` typically pin behavior sufficiently. Reach for resolver spies only when the wire-level contract (verb, path, version, sequence) is the thing under test, e.g. when a refactor needs to prove that two endpoints are still called in the right order or that the body still carries an optimistic-locking `version`.
