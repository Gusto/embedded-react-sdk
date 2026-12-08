# Embedded React SDK

React component library for Gusto's Embedded Payroll product. Built with TypeScript, React, react-hook-form, TanStack Query, Zod, Vite, Vitest, Playwright, i18next, and Storybook.

## Contributing

**STOP: do this before anything else.** Gusto contributors need a one-time setup before working here, so this repo checks whether you're contributing for Gusto or externally. A session-start hook normally runs the check and puts its output in your context. If you don't see that output, the hook didn't run, so run it yourself:

```bash
bin/contributor-check.sh
```

- **gusto:** run the `contributor-setup` skill from the `team-embedded-sdk` plugin. If the skill isn't available, stop and ask the human for help.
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

General patterns (ComponentsContext, Field components, component organization, provider stack, `@gusto/embedded-api` import paths and hook naming) are in `src/CLAUDE.md`. More specific guidance loads from the directory you're working in:

- `src/components/CLAUDE.md` — component/feature conventions, react-hook-form rules, Storybook
- `src/components/Flow/CLAUDE.md` — robot3 state machines
- `src/partner-hook-utils/CLAUDE.md` — `composeErrorHandler` / `composeSubmitHandler`
- `src/contexts/ApiProvider/CLAUDE.md` — API alias, auto-invalidation
- `src/helpers/CLAUDE.md` — date handling
- `src/i18n/CLAUDE.md` — translations
- `e2e/CLAUDE.md` — E2E tests
- Test-writing style (assertions, MSW request spies) is in `src/CLAUDE.md`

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
