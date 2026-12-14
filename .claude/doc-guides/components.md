# Component Documentation Guide

Read this when documenting React component symbols — block components, UI components, and their props interfaces.

## Events table

Every exported React component must have an `@events` block listing every `onEvent` the component can emit:

```text
| Event | Description | Data |
| ----- | ----------- | ---- |
| `event/name` | What triggers it | {@link DataType} or — |
```

**Finding events:** The `tsdoc-stub` tool emits an `EVENTS:` section when it detects `onEvent` calls — use those entries directly. Without the stub, grep for `onEvent(` in the component file and its direct children. For the Data column, use plain text or `—` when the event carries no data.

**Exception: alpha / unstable-feature-gated events.** If an event only fires from a code path gated behind an `@alpha` release tag or a `useUnstableFeature`/`WithUnstableFeature` check (e.g. a CTA that only renders once a partner opts in via `GustoProvider`'s `unstableFeatures` prop), omit it from a `@public` component's `@events` table. Listing it would document a capability a partner can't actually reach without an undocumented opt-in.

## Feature flags (`@feature`, `@featureOn`, `@featureOff`)

A function that depends on a `Features` flag (see `useFeature`) documents it with one group of tags per flag, sorted by flag name, placed after `@components` and before `@param`/`@returns`:

```text
@feature employeeSelfOnboarding
@featureOn employeeSelfOnboarding What changes when the flag is on.
@featureOff employeeSelfOnboarding What changes when the flag is off.
```

The `tsdoc-coverage/require-features-tag` rule keeps these in sync. Run `npm run lint` and it autofixes missing, stale, and unsorted tags; a flag passed to `useFeature` that isn't a key of `Features` is reported but not fixable.

- **Internal components and hooks** (not `@public`/`@beta`/`@alpha`) only need `@feature <flag>`. It marks them as carrying the flag so public symbols that render or call them are traced with one hop.
- **Public, beta, and alpha components and hooks** also need `@featureOn` and `@featureOff`. The autofix scaffolds both with `TODO: describe`. That placeholder is **not** reported by lint and ships verbatim to the generated docs, so replace it with the observable behavior difference before finishing.
- **Tag a public wrapper by hand when the rule can't trace it.** The rule finds flags through `useFeature` calls and by following references to internal tagged declarations. A public component that reaches a tagged internal one some other way (for example through a state machine) gets no autofix. Add the tags yourself; they are kept as long as the flag is a key of `Features`. The rule does not report a misspelled flag name in a hand-written tag, so check the spelling against `Features` yourself.
- **Flows don't need their own tags.** Entries roll up through `@components`, so a flow's Feature flags table is built from the blocks it lists. Keep `@components` accurate (see the flows guide) and the flag table follows.
- **Alpha / unstable-feature-gated blocks** follow the same omission rule as `@events`: don't surface their flags on the `@public` parent.

## @example

Include for all public block components. For components typically consumed via a flow rather than standalone, a minimal usage example (component with required props) is still useful — it shows the basic API without requiring full flow context.

## Release tags

- Block components exported from domain barrels → `@public`
- Flow components exported from domain barrels → `@public`
- Presentation-only subcomponents not in any barrel → `@internal`

## Props interfaces

Component props are declared as interfaces extending `BaseComponentInterface<'Namespace.Component'>`, pinning the component's i18n resource namespace as the type argument:

```ts
export interface ContractorSubmitProps extends BaseComponentInterface<'Contractor.Submit'> {
  /** UUID of the contractor being submitted. */
  contractorId: string
}
```

Document only the props **declared on this interface**. The members inherited from `BaseComponentInterface` / `CommonComponentInterface` — `children`, `className`, `defaultValues`, `dictionary`, `onEvent`, `FallbackComponent`, `LoadingIndicator` — are already documented on the base; do not redeclare or re-document them.

The one common exception is **narrowing**: a component may re-declare `defaultValues` with its own form-data shape (e.g. `defaultValues?: Partial<ContractorProfileFormData>`). When a member is re-declared to narrow its type, give it a `/** description */` describing that component's shape.

`require-member-comment` enforces a one-line `/** description */` on every own member. Use `interface` over `type = { ... }` — TypeDoc renders interfaces with full property tables, and IDE hover tooltips only show per-property docs for interfaces.

## The component function

Document the component itself separately from its props interface. The dominant convention delegates the param to the interface rather than repeating each prop:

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

The component takes no `@typeParam` — the `TResourceKey` generic is pinned in the props interface, not re-exposed on the component.
