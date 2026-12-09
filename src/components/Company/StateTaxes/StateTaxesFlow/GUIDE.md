<!-- Partner-facing guide content, published to the SDK docs site. -->

# StateTaxesFlow

## Step flow <!-- slot: appendix -->

`StateTaxesFlow` centers on `StateTaxesList` as its hub. From a state's actions menu, the user either edits that state's requirements (`company/stateTaxes/edit`), which opens `StateTaxesForm`, or opens its tax rate history (`company/stateTaxes/manageRates`), which opens `TaxRateManagement`. Saving a state (`company/stateTaxes/updated`) or backing out (`cancel`) returns to the list.

```mermaid
flowchart LR
  start@{ shape: sm-circ } --> StateTaxesList
  StateTaxesList -->|"company/stateTaxes/edit"| StateTaxesForm
  StateTaxesList -->|"company/stateTaxes/manageRates"| TaxRateManagement
  StateTaxesForm -->|"company/stateTaxes/updated<br/>cancel"| StateTaxesList
  TaxRateManagement -->|"cancel"| StateTaxesList
```

The flow has no terminal step. The list has no Continue button, so the surface hosting the flow supplies the way out. A company is rarely done after one state, so a save keeps the flow open. Unmount it when you no longer need it.

Scheduling a future-dated rate (`company/stateTaxes/rateScheduled`) keeps the rate history open, so several rates can be scheduled in one visit. Saving a state and scheduling a rate also raise `company/management/stateTaxes/updated` alongside the event they raise themselves, so a surface that wants to react to "something changed" can listen for one event instead of two.

## Tax rate history <!-- slot: appendix -->

The tax rate history lists a state's past, current and scheduled rates. A new rate can be scheduled only for one of the effective dates the state accepts, which the API supplies. A scheduled rate cannot be cancelled: the tax requirements API has no operation for removing one.
