<!-- Partner-facing guide content, published to the SDK docs site. -->

# HistoricalPaymentFlow

## Step flow <!-- slot: appendix -->

The flow opens on `CreateHistoricalPayment`, where the user picks the paid date and contractors, enters amounts, and reviews before submitting. Submitting creates the payment group and emits `contractor/historicalPayments/created`, which moves the flow to `HistoricalPaymentSummary`. That summary is the last screen.

The flow exits when `contractor/historicalPayments/exit` fires. The flow's machine has no transition for it, so the event bubbles to your `onEvent` handler and you decide where to navigate next. The summary stays interactive until you unmount the flow.

```mermaid
flowchart TD
  start@{ shape: sm-circ } --> CreateHistoricalPayment
  CreateHistoricalPayment -->|"contractor/historicalPayments/created"| HistoricalPaymentSummary
  HistoricalPaymentSummary -->|"contractor/historicalPayments/exit"| done@{ shape: fr-circ, label: " " }
```
