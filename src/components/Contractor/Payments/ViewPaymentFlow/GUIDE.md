<!-- Partner-facing guide content, published to the SDK docs site. -->

# ViewPaymentFlow

## Step flow <!-- slot: appendix -->

`ViewPaymentFlow` opens on `PaymentHistory`, which shows a payment group's details. From there the user can drill into an individual contractor's statement (`contractor/payments/view/details` → `PaymentStatement`) and use the breadcrumb to return to the history.

Cancelling an individual contractor payment from `PaymentHistory` emits `contractor/payments/cancel` with `{ paymentId }`. The flow's machine has no transition for it, so the event bubbles to your `onEvent` handler and the history screen stays in place; you decide where to navigate next. A parent flow such as `PaymentFlow` handles it by returning to the payments list.

```mermaid
flowchart TD
  start@{ shape: sm-circ } --> PaymentHistory
  PaymentHistory -->|"contractor/payments/<br/>view/details"| PaymentStatement
  PaymentHistory -->|"contractor/payments/cancel"| done@{ shape: fr-circ, label: " " }
```
