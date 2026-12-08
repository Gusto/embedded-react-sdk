---
name: docs-check
description: >-
  Verify docs are publish-ready: frontmatter, relative-link, markdown, and spelling
  lint. Use before finishing docs work or opening a docs PR, or on "check/verify
  the docs".
---

# Check the docs before you're done

Run from the repo root, in order. Stop at the first failure and report its output.

```bash
test -d typedoc/node_modules || npm run docs:install
npm run derive             # 1. regenerate reference so checks run against what publishes
npx run-s 'docs:lint:*'    # 2. frontmatter, relative links, markdownlint, cspell
```

- **`derive`** rebuilds the generated reference. If TSDoc or reference config changed
  since the last regen, the checks would otherwise pass against stale content. After it
  runs, review `git diff docs/reference/` — unexpected churn is itself a finding.
  (`docs-regen` has the fast iterate-only path; for a publish check, `derive` is right.)
- **`docs:lint:links`** ensures that all relative links resolve.
  Anchors (`#heading`) are not checked locally.

## When a check fails

- **Broken link** — the output names the file, line, and bad target. Fix the relative
  markdown link.
- **Missing frontmatter** — add `title` and `description` to the named file.
- **Failure under `docs/reference/**`** — don't hand-edit generated files; see
  `docs-regen` and `docs-change-ia`.

## Verifying a Flow component's reference page

When a task touches a Flow component's generated page, check these by reading the source
(`*StateMachine.ts`, `*Components.tsx`, TSDoc on the flow function) — the build won't
catch them, but they're the difference between a good and a misleading reference. TSDoc
rules for `@events`, `@components`, and `@example` are in `src/components/CLAUDE.md`
("Documenting Flows"); this section covers the `GUIDE.md` diagram and the cross-checks.

### 1. Does it have a GUIDE.md with a step-flow diagram?

Every Flow needs a `GUIDE.md` beside its source with one Mermaid `flowchart` in an
`<!-- slot: overview -->` or `<!-- slot: appendix -->` section (two only if genuinely
distinct top-level paths don't converge; merge near-duplicates into one diagram). After
regenerating, the diagram must appear on the generated flow page. Draw it from the real
state machine — trace actual transition targets, not memory of what the flow "should" do.

### 2. Layout and markers

- **Hub/loop** (resting list that routes to spokes and back, no terminal state, e.g.
  `PayrollFlow`, `EmployeeListFlow`): `flowchart LR` (TD reads worse for this shape),
  start marker, **no done marker**.
- **Guided** (linear/branching steps with a real exit, e.g. `OnboardingExecutionFlow`,
  `TerminationFlow`): `flowchart TD`, start **and** done marker.
- Markers: `start@{ shape: sm-circ } --> <first>`, `<last> --> done@{ shape: fr-circ, label: " " }`.
- An event that bubbles out via `onEvent` with no machine transition still counts as a
  `done` if it ends the flow. Label the edge with the exact event string from
  `componentEvents` in `src/shared/constants.ts`, and note the bubbling in a prose line in
  the GUIDE.md (e.g. "The flow exits when `payroll/saveAndExit` fires — it bubbles to the
  partner's `onEvent` handler.").

### 3. Edges

- Solid `-->` = named event transition. Dotted `-.->` = condition/branch outcome
  (auto-colored via the `branch` class). Return/back-navigation edges are solid.
- A dotted edge can't carry an event label. To fire an event after a branch outcome,
  insert an `f-circ` junction: `cond{{...}} -.->|"yes"| j@{ shape: f-circ }` then
  `j -->|"some/event"| Target`.
- Multiple events between the same source and target go on **one** edge joined with
  `<br/>` — never a comma, never parallel edges.
- A `CANCEL`-style transition from one specific state goes on that state's existing return
  edge. A cancel/exit reachable from _every_ step is not drawn — keep it in prose
  (floating edges and "any step" subgraphs render badly). Exception: a small enumerable set
  of exit-capable states — dashed edge from each to one shared `done`
  (`linkStyle <indices> stroke-dasharray:6 4`, standard color), label only one with the
  real event name.
- **Labels:** keep them when a few spokes route to distinct destinations via distinct
  events; drop to unlabeled `Hub <--> Spoke` when every spoke is the same interaction
  shape (e.g. a dozen identical card↔edit-form spokes) and carry the detail in prose and
  each block's events table.

### 4. Nodes and styling

- Node id = component name as it appears in `@components`, not the raw machine state name.
  Hub node id = the resting component, not the machine's initial state.
- Cross-namespace nodes use the real namespace in the label:
  `Employees["EmployeeOnboarding.OnboardingFlow"]`.
- `class X branch` for hexagon decision nodes. `class X flow` only for a sub-flow with its
  own dedicated reference page, not every component that internally renders a `<Flow>`.
- A composed sub-flow is **one** node — don't re-expand its steps. The diagram and
  `@components` must agree on what's collapsed.
- Thicken `<-->` edges: `linkStyle <indices> stroke-width:2.5px` at the end. Color vars,
  the handDrawn theme, and the `branch`/`flow` classes are centralized in the docs site
  config (maintained outside this repo) — no per-diagram `classDef`s.

### 5. Diagram renders tiny?

Long edge labels are almost always the cause. In order: (1) drop edge labels and move
detail to prose; (2) wrap at a slash with `<br/>`; (3) lengthen a cramped edge
(`-->` → `--->`); (4) wrap a long node label with `<br/>`. Don't use prefix-stripped event
names, `useMaxWidth: false` plus scroll, `stateDiagram-v2`, or the ELK engine.

### 6. Cross-checks

- Every edge's target matches the machine; bubbling exit vs loop-back verified (see
  `src/components/Flow/CLAUDE.md`).
- `@components` lists the same rendered pieces as the diagram.
- Exit events (machine terminal transition or `onEvent` bubble) appear in the TSDoc
  `@example` and events table. Check `*Components.tsx` for `onEvent` calls and
  `*StateMachine.ts` for terminal states.

Script map and content model: [`docs-shared.md`](../../doc-guides/docs-shared.md).
