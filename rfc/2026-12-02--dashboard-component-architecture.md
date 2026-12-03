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

## How engineers use the exports

Every piece is exported so engineers can build in four ways. They are listed from least to most control.

### 1. Dashboard flow user

Places the whole dashboard. Uses `DashboardFlow`. The SDK owns layout and navigation.

```tsx
<EmployeeManagement.DashboardFlow employeeId={employeeId} />
```

### 2. Standalone flow user

Uses a card as the entrypoint and controls navigation to the flow. Uses a card and a flow. They own navigation to the flow. The SDK owns what happens inside it.

```tsx
// On the employee page
<EmployeeManagement.CompensationCard employeeId={employeeId} onEvent={handleCardEvent} />

// On the compensation page
<EmployeeManagement.CompensationFlow employeeId={employeeId} />
```

### 3. DIY dashboard user

Chooses where the cards show and handles navigation themselves. Uses cards, blocks, and flows. They own the layout and navigation. When a card asks to open, they show the destination in place of the cards.

```tsx
<EmployeeManagement.CompensationCard employeeId={employeeId} onEvent={handleCardEvent} />
<EmployeeManagement.DeductionsCard employeeId={employeeId} onEvent={handleCardEvent} />
```

### 4. All blocks user

Builds the flow piece by piece. Uses blocks. Each block gets its own route, and they handle every step. This is how we will build it in flows when implemented there.

```text
/employees/:id                        CompensationCard
/employees/:id/compensation/edit      CompensationEditForm
/employees/:id/compensation/add-job   CompensationAddJobForm
/employees/:id/compensation/history   CompensationHistory
```

Builds 2 to 4 only work because cards own no navigation.

## How the dashboard connects them

```text
Dashboard --(card action)--> CompensationFlow
CompensationFlow --(done or cancelled)--> Dashboard, with a success alert
```

- The card emits a `*Requested` event. The dashboard flow shows the destination. The destination's done or cancel event brings the dashboard back.
- The dashboard is a hub. Never send a completion event to a `final()` state. See "State Machines (robot3)" in `CLAUDE.md`.
- Events stay scoped to the component and carry the API response data. See "Component & Feature Conventions" in `CLAUDE.md`.
