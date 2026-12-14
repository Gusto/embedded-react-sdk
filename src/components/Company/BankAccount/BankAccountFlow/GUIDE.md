<!-- Partner-facing guide content, published to the SDK docs site. -->

# BankAccountFlow

## Step flow <!-- slot: appendix -->

`BankAccountFlow` centers on `BankAccountDetail` as its hub. It opens on `BankAccountForm` instead when the company has no account on file. Changing the account (`company/bankAccount/change`) reopens `BankAccountForm`, and verifying it (`company/bankAccount/verify`) opens `BankAccountVerifyForm`. Both return to the details.

```mermaid
flowchart LR
  start@{ shape: sm-circ } --> hasAccount{{"Account on file?"}}
  hasAccount -.->|"yes"| BankAccountDetail
  hasAccount -.->|"no"| BankAccountForm
  BankAccountDetail -->|"company/bankAccount/change"| BankAccountForm
  BankAccountDetail -->|"company/bankAccount/verify"| BankAccountVerifyForm
  BankAccountForm -->|"company/bankAccount/created<br/>company/bankAccount/cancel"| BankAccountDetail
  BankAccountVerifyForm -->|"company/bankAccount/verified<br/>cancel"| BankAccountDetail
  class hasAccount branch
```

The flow has no terminal step. Adding an account and verifying its micro-deposits are separate steps of one visit, so neither leaves the flow. The details have no Continue button, so the surface hosting the flow supplies the way out. Unmount it when you no longer need it.

Gusto supports a single default company bank account, so the details show one account rather than a list. Creating or verifying an account also raises `company/management/bankAccount/updated` alongside the event the form raises, so a surface that wants to react to "something changed" can listen for one event instead of two.

The flow reads the account on file once, when it mounts, to choose where to open. Changes made inside the flow update the details in place without restarting it.
