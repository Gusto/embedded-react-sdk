# Dashboard Component Architecture

How to build dashboard-style management components. A dashboard shows cards. A card can stand alone, or lead to a block or a flow.

A block is one component for one task, like a form or an action. A flow strings several blocks together.

This pattern shows up in several management areas, like employee management and company management.

**Status:** Components are adopting this pattern, but it is not followed everywhere yet. Examples show the target shape. Some, like `CompensationFlow`, do not exist yet.

---

## The pattern

- A **card** displays data and can provide actions. It is the entrypoint to a block or a flow, or it stands alone.
- A **dashboard flow** (for example `EmployeeManagement.DashboardFlow`) owns the state machine and orchestrates all views.
- Only one destination shows at a time. It replaces the cards on screen.

## Why

We used to build orchestrated cards, like `EmployeeManagement.Compensation`. Each had its own state machine and moved itself from the card to the form.

That breaks when two sit on one page. Click Edit on Compensation and the form appears, but the Deductions card is still on screen above it. They cannot be used together.

So cards no longer own navigation. The dashboard does. Cards and blocks stay separate, so each can be composed and customized.

## Rules

1. A card owns no navigation state. The dashboard flow owns the state machine and orchestrates all views.
2. A card is standalone, or has one destination: a block or a flow.
3. If the destination is one block, build that block. It can be a form or an action.
4. If the destination is several blocks, build a flow.
5. A flow holds the destination blocks only. It does not render the card. It opens on the block the card asked for.
6. Export every piece: the card, each block, and the flow. A flow's blocks stay exported on their own.
7. Do not build an orchestrated card: one component that bundles a card with its blocks.

## Card shapes

| Shape           | Example                                         |
| --------------- | ----------------------------------------------- |
| Standalone card | `PaystubsCard` (downloads happen on the card)   |
| Card and block  | `HomeAddressCard` and `HomeAddressEditForm`     |
| Card and flow   | `CompensationCard` and `CompensationFlow`       |
| Card and flow   | `PaySchedulesCard` and `PayScheduleFlow`        |

A standalone card acts on the card itself, like a paystub download. It does not navigate.

## Naming

- Flows end in `Flow`: `CompensationFlow`.
- Forms end in `Form`: `CompensationAddJobForm`.
- Cards end in `Card`: `CompensationCard`.

## Exports

Export every piece. For compensation, the target set is:

`CompensationCard`, `CompensationFlow`, `CompensationEditForm`, `CompensationAddJobForm`, `CompensationAddAnotherJobForm`, `CompensationHistory`

The orchestrated `EmployeeManagement.Compensation` is not part of it.

## How the dashboard connects them

```text
Dashboard --(card action)--> CompensationFlow
CompensationFlow --(done or cancelled)--> Dashboard, with a success alert
```

- The card emits a `*Requested` event. The dashboard flow shows the destination. The destination's done or cancel event brings the dashboard back.
- The dashboard is a hub. Never send a completion event to a `final()` state. See "State Machines (robot3)" in `CLAUDE.md`.
- Events stay scoped to the component and carry the API response data. See "Component & Feature Conventions" in `CLAUDE.md`.
