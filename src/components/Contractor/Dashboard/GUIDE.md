<!-- Partner-facing guide content, published to the SDK docs site. -->

# DashboardFlow

## Tabs <!-- slot: overview -->

The dashboard organizes a contractor's information into three tabs. Switching tabs emits `contractor/dashboard/tabChange`.

- **Details** — legal name, start date, tax ID (SSN or EIN), and email, plus the contractor's mailing address. Fields are read-only with "Edit" CTAs.
- **Pay** — payment method (Check, or a Direct Deposit bank account), compensation (Fixed or Hourly, with the hourly rate when applicable), and a read-only "Recent payments" card with each payment's date, total, method, and status, newest first, with a "View details" CTA that opens the payment statement.

  The payments endpoint returns cancelled payments alongside active ones and has no field to tell them apart: a payment's status is only `Funded` or `Unfunded`, so a payment cancelled after funding still reads as `Funded`.
- **Documents** — a read-only table of the contractor's forms with a "View" CTA per row that opens the document's PDF in a new tab.

## Step flow <!-- slot: appendix -->

The dashboard is a hub: the `Dashboard` cards view is the resting state. A card's Edit CTA opens that section's edit form; submitting or cancelling returns to the cards, and a successful save shows a dismissible success alert.

```mermaid
flowchart LR
  start@{ shape: sm-circ } --> Dashboard
  Dashboard <--> ProfileEditForm
  Dashboard <--> AddressEditForm
  Dashboard <--> PaymentMethodEditForm
  Dashboard <--> CompensationEditForm
  linkStyle 1,2,3,4 stroke-width:2.5px
```

Some actions stay on the cards view without a screen swap: switching tabs (`contractor/dashboard/tabChange`), dismissing a success alert (`contractor/dashboard/alertDismissed`), removing a bank account, and viewing a document (which opens the PDF in a new tab rather than swapping the dashboard body).

## Empty states <!-- slot: appendix -->

Each section handles missing data on its own: the payment method card shows "Check" until a bank account is added; the compensation card only surfaces an hourly rate row when the contractor is paid Hourly; documents show a "No documents yet" message.
