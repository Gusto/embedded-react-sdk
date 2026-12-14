<!-- Partner-facing guide content, published to the SDK docs site. -->

# PayScheduleFlow

## Step flow <!-- slot: appendix -->

`PayScheduleFlow` centers on `PayScheduleOverview` as its hub. Editing a schedule, adding one, and assigning employees each open their own screen and return to the overview. When the company has no pay schedule yet, the flow opens on the create form instead, without a Cancel action, and moves to the overview once the schedule is saved.

```mermaid
flowchart LR
  start@{ shape: sm-circ } --> PayScheduleOverview
  PayScheduleOverview <--> PayScheduleEditForm
  PayScheduleOverview <--> PayScheduleAssignmentTypeSelect
  PayScheduleAssignmentTypeSelect <--> PayScheduleAssignmentForm
  PayScheduleAssignmentForm --> PayScheduleOverview
  PayScheduleAssignmentForm <--> PayScheduleCreateForm

  linkStyle 1,2,3,5 stroke-width:2.5px
```

The flow has no terminal step. The overview shows a dismissible success alert after an assignment is saved. Unmount the flow when you no longer need it.

The AutoPilot dialog opens in place over the overview from an AutoPilot row's Edit action, and closes on save or dismiss. It emits its own events but never changes the screen, so it is not drawn above.

## Assigning employees <!-- slot: appendix -->

Assigning starts with choosing how employees are grouped (`PayScheduleAssignmentTypeSelect`), then picking a schedule for each group and reviewing the affected employees before submitting (`PayScheduleAssignmentForm`). The form opens on the company's current schedules when the type matches the one already in effect.

Choosing "Add pay schedule" while picking schedules leaves the form for the create form. The flow remembers your picks and restores them, along with the new schedule, when you return. Going back to the type screen and choosing a different type clears the picks.

If you build your own navigation around these blocks, pass the picks from the `paySchedule/create` and `paySchedule/management/assignment/back` events back to `PayScheduleAssignmentForm` as `defaultValues`. Reloading during review returns to choosing schedules.

## Current limitations <!-- slot: appendix -->

While this flow is in alpha, note the following:

- **Requires the `managePaySchedules` unstable feature flag.**
- **AutoPilot and the Manage action are opt-in.** Pass `enableAutoPilot` and `enableMultipleSchedules` to show them.
