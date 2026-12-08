# State Machines (robot3)

Multi-step components are driven by `robot3` state machines rendered through `<Flow>` (`src/components/Flow/Flow.tsx`). `Flow` re-emits every event to the upstream `onEvent` regardless of whether the local machine has a transition for it — so a parent already receives a step's completion signal without the child machine needing to transition anywhere for it.

**Treat every robot3 final state — `final()`, or any equivalent zero-transition `state()` — with caution; it's a known, recurring source of bugs here.** The specific trap: don't route a completion event into a dead-end state when the state you're leaving is a landing point — a hub screen the flow can sit at indefinitely with its own independently meaningful actions (e.g. `EmployeeList`'s `index`, which still needs `EMPLOYEE_CREATE`/`EMPLOYEE_UPDATE` to work after `EMPLOYEE_ONBOARDING_DONE` fires). Such a state can never transition anywhere again, so reaching one from a landing point kills those other, unrelated actions too. Let the completion event bubble via `onEvent` without transitioning the local machine instead.

A zero-transition state is fine for a genuine one-way terminal step with no hub to return to (`OnboardingExecutionFlow`'s `summary`, `HistoricalPaymentFlow`'s `historicalPaymentSummary`) — there's no other possible actions left to protect there.

Trace the machine, don't infer from event names: an event named `.../exit` can still transition back to a hub state, and an event handled in every state may be a loop-back or a bubbling exit. Check whether the machine handles it before documenting or diagramming it.
