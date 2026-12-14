<!-- Partner-facing guide content, published to the SDK docs site. -->

# CreatePaymentFlow

## Step flow <!-- slot: appendix -->

`CreatePaymentFlow` has no hub of its own — it's a straight line from creating a payment to reviewing the result. `CreatePayment` handles selecting a date, editing per-contractor amounts, and submitting; Fast ACH blockers and wire transfer requirements are handled inline. On success (`contractor/payments/created`) the flow hands off to `PaymentSummary`, which shows the created group, debit details, and wire instructions when required.

```mermaid
flowchart TD
  start@{ shape: sm-circ } --> CreatePayment
  CreatePayment -->|"contractor/payments/created"| PaymentSummary
  PaymentSummary -->|"contractor/payments/exit"| done@{ shape: fr-circ, label: " " }
```

The flow exits when `contractor/payments/exit` fires. The flow's machine has no transition for it, so the event bubbles to your `onEvent` handler and you decide where to navigate next. Submitting wire-transfer details (`payroll/wire/form/done`) surfaces a success alert on `PaymentSummary` without leaving the step. `breadcrumb/navigate` is handled by a parent flow such as `PaymentFlow`; when you render `CreatePaymentFlow` on its own it shows only its own breadcrumb trail, with no parent breadcrumbs to navigate back to.
