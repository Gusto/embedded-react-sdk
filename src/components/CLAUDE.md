# Storybook

Storybook (`npm run storybook`, port 6006) is for purely presentational components that need no data loading — typically the UI primitives. Don't add stories for components that fetch data or depend on API state; develop and verify those in the SDK dev app (`npm run sdk-app`). Cover the relevant visual states (default, empty, edge cases).

## Field Components for react-hook-form

**No react-hook-form internals in SDK components (non-negotiable).** Components must consume form hooks only through their documented surface (`data`, `status`, `actions`, `errorHandling`, `form.Fields`, etc.) — never raw `useForm`, `useWatch`, `setValue`, `watch`, `getValues`, `trigger`, `register`, or `hookResult.form.hookFormInternals.formMethods.*`. Each such use is a sign the hook is missing functionality; move the logic into the hook instead. (`AdminProfile.tsx`'s screen-local `startDate` `useForm` is a documented historical exception, not a template.) New or migrated partner-facing `use*Form` hooks must follow the scaffolding in `.claude/commands/create-hook.md` and the playbook in `.claude/skills/migrate-sdk-component-to-hooks/SKILL.md`.

## Component & Feature Conventions

Durable conventions that apply SDK-wide to any component or feature:

- **One i18n namespace per self-contained component.** A self-contained component owns a single translation namespace and reads only from it — never reach across namespaces. Run `npm run derive:i18n` after changing translations.
- **Scoped, unique events.** Prefer unique event names scoped to the component/surface that fires them over sharing or borrowing names across flows (e.g. don't reuse an onboarding event from a different surface).
- **Standalone components take IDs, not entities.** Public/standalone components accept entity IDs (e.g. `employeeId`, `jobId`) and fetch their own data rather than receiving full entity objects across the public API. Passing data structures is fine for internal-only components.
- **Partner-facing component APIs stay minimal.** The primary prop is typically an entity ID; feature flags and opt-in behaviors (e.g. `withI9`, `isSelfOnboardingEnabled`) are fine as named booleans. Internal implementation details — sub-component props, internal state shapes, handler signatures — shouldn't leak into the public surface. If a new prop doesn't clearly belong in a partner integration contract, question it.
- **API response data in `onEvent`.** Any `onEvent` call following a mutation should include the API response as payload, across every event type (not just `_DONE`). Pass the inner data value (e.g. `result.data`), not the top-level mutation result, which includes transport fields like `httpMeta` that partners don't need.
- **Non-form data hooks return the standard union.** Data-fetching hooks return the `HookLoadingResult | BaseHookReady<…>` discriminated union (see `src/partner-hook-utils/types.ts`) for consistent loading/error/action ergonomics.
- **Shared UI stays presentational.** UI reused across multiple flows takes its copy via props or an injected `dictionary` so a partner's copy override in one surface doesn't leak into another (e.g. the `DeductionsForm` + `useFormDictionary` pattern).
- **Partial, in-place loading.** Prefer consistent partial loading — component chrome plus an inline loader — over full-surface loaders.
- **Thin orchestrators.** Orchestrators stay thin and compose standalone, independently-consumable pieces.
- **Gate epic-level in-progress work behind `@alpha` + a flag.** If a change is a slice of a larger feature that will eventually ship as its own announced capability (i.e. it maps to a Jira epic, not just a task/subtask), land it incrementally behind an `@alpha` TSDoc release tag and a new flag in `UnstableFeatures` (see `useUnstableFeature`) rather than merging partially-finished behavior that's reachable by default. Small in-progress changes to an already-stable surface (bug fixes, minor additions within an existing epic) don't need this — reserve it for work a partner could stumble into before it's ready to announce.
- **Dashboard-style management components.** A dashboard renders cards, and the dashboard flow owns the one state machine. A card is standalone, or leads to a block (a form or action) or a `*Flow` (several blocks strung together). Cards never own navigation state, and every piece, including a flow's blocks, is exported. Full guide: `rfc/2026-12-02--dashboard-component-architecture.md`.
- **Graduate to `Features` when a released feature still needs a toggle.** When an `UnstableFeatures` flag graduates but partners still need a way to turn it off, move it to `Features` (see `useFeature`) instead of deleting it outright. `Features` flags are `@public` and each one documents its own default with `@defaultValue`; keep the interface-level docs general rather than promising every flag is on by default or temporary. `useFeature` currently treats a flag as on unless it is explicitly `false`. Drop the `@alpha` tags on the graduated surface in the same change.

## Documenting Flows (TSDoc)

Flows (`XxxFlow`, `XxxFlowComponents`, state machines) are thin orchestrators: they compose independently-consumable blocks and sequence them. Their TSDoc describes the orchestration, not business logic. Diagram rules for the flow's `GUIDE.md` live in the `docs-check` skill.

| Symbol                            | Tag         | Notes                                                           |
| --------------------------------- | ----------- | --------------------------------------------------------------- |
| `XxxFlow`                         | `@public`   | What it orchestrates; events table aggregating all block events |
| `XxxFlowComponents`               | `@public`   | Props interface; one `/** description */` per component slot    |
| State machine (`xxxStateMachine`) | `@internal` | No prose needed                                                 |

- **Events aggregate.** The flow's `@events` block lists every event the flow can emit, including those originating in child blocks — one unified surface.
- **Omit alpha / unstable-feature-gated children** (behind an `@alpha` tag or `useUnstableFeature`/`WithUnstableFeature`) from a `@public` flow's `@events` and `@components`, and don't name them in `@remarks`. A stable doc listing something a partner can't trigger without an undocumented opt-in is misleading; the alpha child documents itself on its own excluded page.
- **`@components`** renders the "Sub-components" table: one `{@link Name} - description` per line, placed after `@events` and before `@param`/`@returns` (`tsdoc-sort-tags` enforces this). Rules:
  - List what the machine actually renders — trace the `*Components.tsx` return statements. Don't list an umbrella name that is itself a standalone `<Flow>` the machine never mounts.
  - A flow that composes another separately-documented flow as a step lists just that sub-flow as one entry; the sub-flow's own `@components` owns its children.
  - Cross-namespace entries need the namespace: `{@link EmployeeOnboarding.OnboardingExecutionFlow}`.
  - Unresolved link names still render as plain rows, so check they resolve to documented exports.
- **`@example` is required.** Hub/loop flows (resting list, no terminal state, e.g. `PayrollFlow`) show minimal wiring; `onEvent` is optional. Guided flows (linear steps with a real exit, e.g. `TerminationFlow`) must show `onEvent` handling the exit event by name — an example with only `onDone` is incomplete. Take the exact string from `componentEvents` in `src/shared/constants.ts`. If the exit event bubbles via `onEvent` with no machine transition, say so in an example comment.
- **Product context isn't deducible from block names.** Take a flow's purpose from its colocated `GUIDE.md`, the Jira epic in the conversation, or ask. Don't invent it from block structure.
- **`@remarks` stays concise** (observable behavior). Walkthroughs, sequencing rationale, and integration notes go in `GUIDE.md` beside the flow source.

## Documenting Components (TSDoc)

- **Release tags.** Block and flow components exported from domain barrels → `@public`. Presentation-only subcomponents not in any barrel → `@internal`.
- **Every exported component needs an `@events` table** listing every `onEvent` it can emit:

  ```text
  | Event | Description | Data |
  | ----- | ----------- | ---- |
  | `event/name` | What triggers it | {@link DataType} or — |
  ```

  Find events via the `EVENTS:` section of the `tsdoc-stub` output, or grep `onEvent(` in the component and its direct children. Use plain text or `—` in the Data column when the event carries no data. Omit events that only fire behind `@alpha`/unstable-feature gates, per the rule in "Documenting Flows".

- **`@example`** for all public block components. Even for components usually consumed through a flow, a minimal example (required props only) shows the basic API.
- **Props interfaces** extend `BaseComponentInterface<'Namespace.Component'>`, pinning the i18n namespace as the type argument. Use `interface`, not `type = { ... }` — TypeDoc renders property tables and IDE hovers only for interfaces. Document only props **declared on this interface**; members inherited from `BaseComponentInterface`/`CommonComponentInterface` (`children`, `className`, `defaultValues`, `dictionary`, `onEvent`, `FallbackComponent`, `LoadingIndicator`) are documented on the base. Exception: a component that re-declares `defaultValues` to narrow it (e.g. `Partial<ContractorProfileFormData>`) gives it a `/** description */`. `require-member-comment` enforces one-line comments on every own member.
- **The component function** is documented separately, delegating props to the interface:

  ```ts
  /**
   * Summary of what the component does.
   *
   * @remarks
   * <optional prose — observable behavior, integration notes>
   *
   * @events
   * | Event | Description | Data |
   * | ----- | ----------- | ---- |
   * | `domain/action` | What triggers it | — |
   *
   * @param props - See {@link ContractorSubmitProps}.
   * @returns The rendered <thing>.
   * @public
   */
  ```

  No `@typeParam`: the `TResourceKey` generic is pinned in the props interface.

## Documenting Hooks (TSDoc)

Applies to partner-facing hooks, hook props, return types, and form field types. Scaffolding for new hooks is in `.claude/commands/create-hook.md`.

**Export surface** — document all of these for each form hook:

| Symbol              | Tag       | What to document                                                                                                      |
| ------------------- | --------- | --------------------------------------------------------------------------------------------------------------------- |
| `useXxxForm`        | `@public` | `@param`, `@returns` (both branches), `@example`                                                                      |
| `UseXxxProps`       | `@public` | One `/** description */` per property                                                                                 |
| `XxxFormData`       | `@public` | Form-values shape; partners type `defaultValues` against it, and it's the type `form.getFormSubmissionValues` returns |
| `UseXxxReady`       | `@public` | Ready branch shape; document each member                                                                              |
| `XxxFormFields`     | `@public` | The `form.Fields` interface — the documentation home for each field's behavior (below)                                |
| `{Field}FieldProps` | `@public` | One per field; partners type `getOptionLabel`/`validationMessages` against these                                      |

Always a bare `/** @internal */`, no prose:

- `XxxFormOutputs` — internal seam between input and parsed-output shapes (today `= XxxFormData`). Keep it defined (the hook uses it as `useForm`'s third generic) but don't export it from `src/index.ts`.
- `createXxxSchema`, `XxxSchemaOptions`, `XxxMetadataConfig`, raw factories that have a `useXxx` wrapper, internal mapping/resolution utilities.
- The domain `*Field` components (`NameField`, …): reached only via `form.Fields` and not exported from `src/index.ts`.

**Field behavior goes on the `XxxFormFields` members**, not the `@internal` `*Field` components, since only the former are visible to partners. Document validation pattern, options and default, masking, and whether `getOptionLabel` translates labels. Type members as `ComponentType<{Field}FieldProps>`, not `typeof {Field}Field`, so the public interface doesn't reference the internal function. `useContractorBankAccountForm` and `useContractorPaymentMethodForm` are the reference examples:

```ts
/**
 * Field components exposed by {@link useXxxForm} on `form.Fields`.
 *
 * @public
 */
export interface XxxFormFields {
  /** Bound to `routingNumber`. Validated against a 9-digit numeric pattern. */
  RoutingNumber: ComponentType<RoutingNumberFieldProps>
}
```

- **Return union.** Data-fetching hooks return a discriminated union; `@returns` documents both branches: `A {@link HookLoadingResult} while loading, or a {@link UseXxxReady} once ready.` The ready branch exposes `data`, `status`, `actions`, `errorHandling`, and for form hooks `form` (`Fields`, `fieldsMetadata`, `getFormSubmissionValues`).
- **Read the sibling `fields.tsx` before writing `@remarks`.** It defines each field's name and input type, per-field error codes, and which fields are conditionally available (undefined when not applicable) — none of which is inferrable from the hook.
- **Usage patterns.** Match existing usage in `src/components/` or the flow's `GUIDE.md`. `SDKFormProvider` wraps a group of fields from one hook (`<SDKFormProvider formHookResult={result}><XxxFields.FieldName label="…" /></SDKFormProvider>`); otherwise pass `formHookResult` per field. When one hook's fields are interleaved with other hooks' in a layout, use the per-field prop on all of that hook's fields.
- **Product context** (business rules behind validation, what error codes mean to the end user, why fields are conditionally visible, what the hook enables) can't be inferred from code. Sources, in order: the Jira ticket or PR description in the conversation, the `GUIDE.md` of the flow using the hook, linked MCP docs, then ask. Don't invent business rules. If none is available, write the structural parts and leave `// TODO: add @remarks with product context — see [ticket/page]`.
- **`GUIDE.md`.** A hook directory can carry one whose prose the doc engine slots into the generated page. Keep `@remarks` concise; don't create or backfill `GUIDE.md` speculatively.
