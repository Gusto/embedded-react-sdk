<!-- Gusto employees and their agents (`git config user.email` ends in @gusto.com, or the human says they work at Gusto): run the `contributor-setup` skill from the `team-embedded-sdk` plugin before writing this PR. If it isn't available, stop and ask the human for help. If unsure whether the human works at Gusto, ask. Everyone else can ignore this. -->

## Summary

<!-- Briefly describe what this PR does and why -->

## Changes

<!-- Briefly list only the most important changes in this PR (high-level only; do not enumerate every file-level change) -->

## Demo

<!-- Include screenshots or screen recordings showing the changes. Delete this section if not applicable -->

## Related

<!-- Link to relevant resources:
- Jira ticket: [SDK-XXX](https://gustohq.atlassian.net/browse/SDK-XXX)
- Related PRs: #123
-->

## Testing

<!-- How can reviewers test these changes? Include:
- Manual testing steps
- Relevant test commands (e.g., `npm run test -- --run path/to/test`)
- Storybook stories to check
-->

---

<!--
PR Title Format: Use conventional commits (validated by CI)

PR titles determine automatic version bumping on merge (0.x.x pre-release):
- feat: add new feature → MINOR bump (0.1.0 → 0.2.0)
- fix: resolve bug → PATCH bump (0.1.0 → 0.1.1)
- feat!: breaking change → MINOR bump* (0.1.0 → 0.2.0)
- chore/docs/refactor/test/ci/style/perf/build/revert → no version bump

*Per semver, breaking changes bump MINOR during 0.x.x (API is unstable)

Examples:
- feat: add new component
- fix: resolve issue with form validation
- feat!: redesign JSX component props
- chore: update dependencies
- docs: update README

For ticket-prefixed titles: feat(SDK-XXX): add new component
-->
