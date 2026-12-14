<!-- Partner-facing guide content, published to the SDK docs site. -->

# PaymentFlow

## Payment Workflow <!-- slot: overview -->

The typical step sequence when composing the flow manually:

1. [`PaymentsList`](./blocks.md#paymentslist) — browse existing payment groups and start a new one.
2. [`CreatePaymentFlow`](./create-payment-flow.md) — select a date, edit per-contractor amounts, preview, and submit, then review the created group, debit details, and wire instructions when required.
3. [`ViewPaymentFlow`](./view-payment-flow.md) — inspect a payment group's details, cancel individual payments, and see the full breakdown for one contractor's payment.
4. [`HistoricalPaymentFlow`](./historical-payment-flow.md) — record a payment that was made outside of Gusto and review its summary.

## Step flow <!-- slot: appendix -->

The flow is a hub-and-spoke loop with no terminal state — the payments list is the landing screen, and every path returns to it:

- **Create a payment** — `PaymentsList` → `CreatePaymentFlow` (`CreatePayment` → `PaymentSummary`), then back to the list.
- **View history** — `PaymentsList` → `ViewPaymentFlow` (`PaymentHistory` → `PaymentStatement`); the history view can also cancel a payment and return to the list.
- **Record a historical payment** — `PaymentsList` → `HistoricalPaymentFlow`, then back to the list when `contractor/historicalPayments/exit` fires.
- **Respond to a request** — `PaymentsList` opens the embedded `InformationRequestsFlow`, returning to the list once the request is submitted or cancelled.

Breadcrumbs navigate back to any prior step, and submitting wire-transfer details surfaces a success alert on the list and summary screens. The diagram below shows the topology; the event behind each transition is listed in the events table above.

```mermaid
flowchart LR
  start@{ shape: sm-circ } --> PaymentsList

  PaymentsList <--> CreatePaymentFlow
  PaymentsList <--> ViewPaymentFlow
  PaymentsList <--> HistoricalPaymentFlow
  PaymentsList <--> InformationRequests["InformationRequests.<br/>InformationRequestsFlow"]

  class CreatePaymentFlow,ViewPaymentFlow,HistoricalPaymentFlow,InformationRequests flow
  linkStyle 1,2,3,4 stroke-width:2.5px
```

## Important Notes <!-- slot: appendix -->

### Payment Timing

- Direct deposit payments submitted before 4pm PT on a business day take 2 business days to complete
- Fast ACH (2-day) payments have threshold limits; exceeding the threshold requires wire transfer or switching to 4-day processing

### Payment Requirements

- Only active contractors with completed onboarding can receive payments
- At least one contractor payment must be included in a payment group
- Bank account must be set up for the company to process payments

### Submission Blockers

Payment submission may be blocked by:

- **Fast ACH Threshold Exceeded**: Payment amount exceeds the fast ACH limit
  - Options: Wire transfer (fastest) or switch to 4-day direct deposit
- **Needs Earned Access for Fast ACH**: Company hasn't earned access to faster payments yet
  - Must use standard 4-day processing

### Wire Transfers

When wire transfer is required:

- Instructions are provided in the payment flow
- Must be completed by specified deadline to ensure timely payment
- Confirmation workflow tracks wire transfer submission
