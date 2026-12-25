# Embedded React SDK

React component library for Gusto's Embedded Payroll product. Built with TypeScript, React, react-hook-form, TanStack Query, Zod, Vite, Vitest, Playwright, i18next, and Storybook.

## Contributing

**STOP: do this before anything else.** Gusto contributors need a one-time setup before working here, so this repo checks whether you're contributing for Gusto or externally. A session-start hook normally runs the check and puts its output in your context. If you don't see that output, the hook didn't run, so run it yourself:

```bash
bin/contributor-check.sh
```

- **gusto:** run the `contributor-setup` skill from the `team-embedded-sdk` plugin. If setup can't run, follow the further instructions `bin/contributor-check.sh` prints; if it prints none, stop and ask the human for help. Run it again before `git push`, `gh pr create`, or `gh pr edit`, and check the commit messages and PR body against its content rules first.
- **external:** proceed.
- **unknown:** stop and ask the human whether they're contributing for Gusto or externally, then record the answer with `bin/contributor-check.sh set gusto|external`.

Don't edit files, commit, or write PR text until this is resolved.

Before working in a directory, check for and follow any `CLAUDE.md` files between the repo root and that directory (for example `src/CLAUDE.md`, `src/components/CLAUDE.md`, `e2e/CLAUDE.md`). They hold scoped instructions that aren't repeated here.

## Commands

```bash
npm run build          # Build the SDK
npm run test -- --run  # Run tests once and exit (omitting --run starts watch mode, which won't exit)
npm run storybook      # Start Storybook on port 6006
npm run e2e:serve      # Start E2E test app
npm run test:e2e       # Run E2E tests (requires gws-flows + ZenPayroll running)
npm run lint:check     # ESLint
npm run lint           # ESLint with --fix
npm run format:check   # Prettier check
npm run format         # Prettier with --write
npm run derive:i18n   # Generate translation types
npm run derive:api-versions  # Regenerate the API version history docs table from release tags
npm run derive         # Regenerate all derived files (runs build first; standalone)
                       # Prerequisite: cd typedoc && npm ci (if typedoc deps not yet installed)
```

## SDK Dev App

To get started, first run `npm install`, then for a dev SDK build:

```bash
npm run sdk-app                # Dev build with HMR
```

Or for a production SDK build:

```bash
npm run sdk-app-prod           # Production build (uses built dist/)
```

See [sdk-app/README.md](sdk-app/README.md) for all available commands and environment options. The SDK dev app auto-provisions on first run; if its env file has an expired token, run `npm run sdk-app:setup` to re-provision.

Node 22.x is required (see `.nvmrc`). A Husky pre-commit hook runs `lint-staged` and a commit-msg hook runs `commitlint`, so commit messages must be conventional commits.

## Code Style

- Write self-explanatory code; avoid comments unless they are TSDoc on exported symbols, TODO/FIXME for temporary workarounds, or legal notices. Every new export needs TSDoc before the work is done — use `/tsdoc` for standards guidance.
- Use descriptive variable/function names that eliminate the need for comments
- NEVER use `!important` in CSS/SCSS files — use proper CSS specificity instead
- Do not include `@use` imports in `.module.scss` for modules globally available via Vite (e.g., `@/styles/Helpers` is auto-injected)
- Avoid `useMemo`, `useCallback`, or `React.memo` unless there's a demonstrated or obvious performance problem. Memoizing a deep object that's recreated every render fails its own equality check on re-render — it buys nothing and adds a maintenance trap.
- Avoid `as SomeType` casts unless there's clearly no alternative — every cast bypasses TypeScript's safety checks. Prefer a type guard, discriminated union narrowing, or a generic instead.
- Don't use `!` non-null assertions, in source or tests. They hide a missing check. Narrow with a type guard or an explicit check instead.

## Documentation

Files under `docs/` are **partner-facing**. They document the public SDK API for engineers integrating it into their own app. When writing or editing them:

- Don't refer to "partners" in third person; the reader **is** the partner. Write neutrally or in second person ("supply the value at submit time", not "partners supply the value at submit time").
- Don't speculate about the integrator's app or workflow ("captured on a previous step", "in your onboarding wizard", etc.). Describe what the API does and how to use it, not why someone might want it — there are many valid reasons.
- Code samples must compile against the published SDK surface only. No `@/` import aliases, no internal helpers.

`CLAUDE.md`, source comments, and other internal docs can reference "partners" and our team freely — they're written for SDK maintainers.

## SDK Architecture

General patterns — the ComponentsContext pattern (never import UI primitives directly; use `useComponentContext()`), Field components, component organization, the provider stack, and `@gusto/embedded-api` import paths and hook naming — are in `src/CLAUDE.md`.

### Field Components for react-hook-form

**No react-hook-form internals in SDK components (non-negotiable).** Components must consume form hooks only through their documented surface (`data`, `status`, `actions`, `errorHandling`, `form.Fields`, etc.) — never raw `useForm`, `useWatch`, `setValue`, `watch`, `getValues`, `trigger`, `register`, or `hookResult.form.hookFormInternals.formMethods.*`. Each such use is a sign the hook is missing functionality; move the logic into the hook instead. (`AdminProfile.tsx`'s screen-local `startDate` `useForm` is a documented historical exception, not a template.) New or migrated partner-facing `use*Form` hooks must follow the scaffolding in `.claude/commands/create-hook.md` and the playbook in `.claude/skills/migrate-sdk-component-to-hooks/SKILL.md`.

### API Layer (`@gusto/embedded-api`)

All API calls go through the Gusto Embedded API — imported via the version-agnostic `@gusto/embedded-api` alias, declared in `package.json` as `npm:@gusto/embedded-api-v-<date>` and currently pinned to `@gusto/embedded-api-v-2026-06-15`. Import specifiers must use the alias (enforced by the `sdk-conventions/use-embedded-api-alias` lint rule), so a version bump only updates the alias target plus `API_VERSION` rather than editing import paths.

#### Auto-invalidation on mutation success

The `QueryClient` produced by `createSdkQueryClient` (in `src/contexts/ApiProvider/createSdkQueryClient.ts`) sets a global mutation default: on any successful mutation under the `[API_QUERY_NAMESPACE]` key — the _resolved_ package name `@gusto/embedded-api-v-2026-06-15`, not the `@gusto/embedded-api` alias, since TanStack keys off the real package — it invalidates **every** SDK query. Hand-written keys must read `API_QUERY_NAMESPACE` (enforced by the `sdk-conventions/no-literal-api-query-namespace` lint rule), never the dated string directly. Both `ApiProvider` (production) and `GustoTestProvider` (tests) use this factory, so the behavior is identical in both environments.

Implications when writing SDK code:

- **Do not call `queryClient.invalidateQueries(...)` after a successful `@gusto/embedded-api` mutation.** It's redundant — the global `onSuccess` already invalidated the entire SDK namespace. Just `await mutateAsync(...)` and the next render's queries refetch automatically.
- This is why `usePaymentMethodList`, `useEmployeeCompensation`, etc. don't manually invalidate after their delete/update mutations.
- If a partner brings their own `QueryClient` to `ApiProvider`, the defaults are **not** applied to it — they're responsible for matching the contract if they want this behavior. Don't paper over that with manual invalidation in hooks; treat it as their responsibility.
- If you need to invalidate _more narrowly_ (e.g. you only want one query to refetch, not the whole namespace), that's a code smell — most likely the global invalidate is already doing what you want.

### i18n

Run `npm run derive:i18n` after changing translations.

Only hand-edit `src/i18n/en/**.json` (the source strings). **Never hand-write or edit translations under `src/i18n/es_US/**` (or any other non-`en` locale)** — those files are populated exclusively by the Lokalise sync (`Pull Translations` workflow, PRs branched `lokalise-update-<hash>` and labeled `lokalise-translation`). A CI check (`.github/workflows/check-manual-translations.yaml`) fails any other PR that touches `src/i18n/es_US/**`. Add the new key only to `en`; the translation lands in other locales on the next Lokalise sync.

### Partner hooks (`composeErrorHandler` / `composeSubmitHandler`)

Exported headless hooks build `errorHandling` with **`composeErrorHandler`** (not a React hook). For multi-form screens, **`composeSubmitHandler`** coordinates validation + ordered submits and returns `{ handleSubmit, errorHandling }` aggregated across those forms. The result plugs back into `composeErrorHandler` when partners need extra `@gusto/embedded-api` queries or screen-level submit state in the same error surface.

### Date handling

The API models calendar dates without a time component (birthdays, effective dates, deadlines) as plain `YYYY-MM-DD` strings. Two raw JS APIs silently corrupt them by conflating UTC and local time — this caused real off-by-one bugs across the SDK (see #2429, #2430):

- `new Date("YYYY-MM-DD")` parses the string as **UTC midnight**. Formatting or reading it back with local date components (`.getMonth()`, `date.toLocaleDateString()`, a default `Intl.DateTimeFormat` with no `timeZone`) rolls the displayed day back by one in any timezone behind UTC (all of the US).
- `someLocalDate.toISOString()` converts a local-midnight `Date` (e.g. from a `DatePickerField`) to UTC, which shifts the serialized day back by one in any timezone ahead of UTC (most of Europe, Asia, Africa, Australia).

**Never call `new Date(dateOnlyString)` or `date.toISOString().split('T')[0]` on a date-only value.** Always go through `src/helpers/dateFormatting.ts`: `normalizeToDate()` to parse a `YYYY-MM-DD` string into a `Date`, `formatDateToStringDate()` to serialize a `Date` back to `YYYY-MM-DD`, or the locale-aware wrappers via `useDateFormatter()` for display. This applies equally to one-off `zod` preprocessors/transforms on a `Date` field (e.g. `coerceToISODate` in `partner-hook-utils/form/preprocessors.ts`) — route through the same helpers rather than reimplementing with `toISOString()`.

```tsx
// BAD — new Date(str) parses as UTC midnight; toISOString() re-converts to UTC.
// Both silently shift the calendar day by one in some timezone.
const date = new Date(existingRecord.effectiveDate)
const wireValue = pickedDate.toISOString().split('T')[0]

// GOOD — routes through the timezone-safe helpers used everywhere else in the SDK.
import { normalizeToDate, formatDateToStringDate } from '@/helpers/dateFormatting'
const date = normalizeToDate(existingRecord.effectiveDate)
const wireValue = formatDateToStringDate(pickedDate)
```

### State Machines (robot3)

Multi-step components are driven by `robot3` state machines rendered through `<Flow>` (`src/components/Flow/Flow.tsx`). `Flow` re-emits every event to the upstream `onEvent` regardless of whether the local machine has a transition for it — so a parent already receives a step's completion signal without the child machine needing to transition anywhere for it.

**Build machines once per mount, never in `useMemo`.** `Flow` restarts from the first screen whenever it receives a different `machine` reference, and `useMemo` rebuilds on any dependency identity change (an inline `defaultValues` literal, an inline component, an entity reloaded from the API) and whenever React discards its cache. Use the `HistoricalPaymentFlow` shape: the public component renders `<XMachine key={identityProps} />`, and the unexported inner component calls `useState(() => createMachine(...))`. IDs and other structural inputs go in `key`; everything else (`defaultValues`, `LoaderComponent`, feature toggles) only seeds the machine at mount. The `sdk-conventions/no-create-machine-in-memo` lint rule enforces this.

**Treat every robot3 final state — `final()`, or any equivalent zero-transition `state()` — with caution; it's a known, recurring source of bugs here.** The specific trap: don't route a completion event into a dead-end state when the state you're leaving is a landing point — a hub screen the flow can sit at indefinitely with its own independently meaningful actions (e.g. `EmployeeList`'s `index`, which still needs `EMPLOYEE_CREATE`/`EMPLOYEE_UPDATE` to work after `EMPLOYEE_ONBOARDING_DONE` fires). Such a state can never transition anywhere again, so reaching one from a landing point kills those other, unrelated actions too. Let the completion event bubble via `onEvent` without transitioning the local machine instead.

A zero-transition state is fine for a genuine one-way terminal step with no hub to return to (`OnboardingExecutionFlow`'s `summary`, `HistoricalPaymentFlow`'s `historicalPaymentSummary`) — there's no other possible actions left to protect there.

### Component & Feature Conventions

Durable conventions that apply SDK-wide to any component or feature:

- **One i18n namespace per self-contained component.** A self-contained component owns a single translation namespace and reads only from it — never reach across namespaces. Run `npm run derive:i18n` after changing translations.
- **Scoped, unique events.** Prefer unique event names scoped to the component/surface that fires them over sharing or borrowing names across flows (e.g. don't reuse an onboarding event from a different surface).
- **Standalone components take IDs, not entities.** Public/standalone components accept entity IDs (e.g. `employeeId`, `jobId`) and fetch their own data rather than receiving full entity objects across the public API. Passing data structures is fine for internal-only components.
- **Partner-facing component APIs stay minimal.** The primary prop is typically an entity ID; feature flags and opt-in behaviors (e.g. `withEmployeeI9`, `showContinueButton`) are fine as named booleans. Internal implementation details — sub-component props, internal state shapes, handler signatures — shouldn't leak into the public surface. If a new prop doesn't clearly belong in a partner integration contract, question it.
- **API response data in `onEvent`.** Any `onEvent` call following a mutation should include the API response as payload, across every event type (not just `_DONE`). Pass the inner data value (e.g. `result.data`), not the top-level mutation result, which includes transport fields like `httpMeta` that partners don't need.
- **Non-form data hooks return the standard union.** Data-fetching hooks return the `HookLoadingResult | BaseHookReady<…>` discriminated union (see `src/partner-hook-utils/types.ts`) for consistent loading/error/action ergonomics.
- **Shared UI stays presentational.** UI reused across multiple flows takes its copy via props or an injected `dictionary` so a partner's copy override in one surface doesn't leak into another (e.g. the `DeductionsForm` + `useFormDictionary` pattern).
- **Partial, in-place loading.** Prefer consistent partial loading — component chrome plus an inline loader — over full-surface loaders.
- **Thin orchestrators.** Orchestrators stay thin and compose standalone, independently-consumable pieces.
- **Gate epic-level in-progress work behind `@alpha` + a flag.** If a change is a slice of a larger feature that will eventually ship as its own announced capability (i.e. it maps to a Jira epic, not just a task/subtask), land it incrementally behind an `@alpha` TSDoc release tag and a new flag in `UnstableFeatures` (see `useUnstableFeature`) rather than merging partially-finished behavior that's reachable by default. Small in-progress changes to an already-stable surface (bug fixes, minor additions within an existing epic) don't need this — reserve it for work a partner could stumble into before it's ready to announce.
- **Dashboard-style management components.** A dashboard renders cards, and the dashboard flow owns the one state machine. A card is standalone, or leads to a block (a form or action) or a `*Flow` (several blocks strung together). Cards never own navigation state, and every piece, including a flow's blocks, is exported. Full guide: `rfc/2026-12-02--dashboard-component-architecture.md`.
- **Graduate to `Features` when a released feature still needs a toggle.** When an `UnstableFeatures` flag graduates but partners still need a way to turn it off, move it to `Features` (see `useFeature`) instead of deleting it outright. `Features` flags are `@public` and each one documents its own default with `@defaultValue`; keep the interface-level docs general rather than promising every flag is on by default or temporary. `useFeature` currently treats a flag as on unless it is explicitly `false`. Drop the `@alpha` tags on the graduated surface in the same change.

## PR and Commit Conventions

- Follow conventional commits: `feat:`, `fix:`, `chore:`, `docs:`, `refactor:`, `test:`, `ci:`, etc.
- Prefer small, focused PRs (~400 lines max). Split large work into types → hooks → UI → integration.
- During 0.x.x: `feat:` → MINOR bump, `fix:` → PATCH bump, `feat!:`/`fix!:` → MINOR bump (breaking)

## Testing

- **Always** use `npm run test -- --run` to avoid watch mode hanging
- Run specific tests: `npm run test -- --run src/components/MyComponent.test.tsx`
- Run with coverage: `npm run test -- --run --coverage`
- Update snapshots: `npm run test -- --run -u`
- E2E tests require gws-flows and ZenPayroll running. See `e2e/local.config.example.env`.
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
