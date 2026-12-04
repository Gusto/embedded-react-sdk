<!-- Partner-facing guide content, published to the SDK docs site. -->

# CompanyFormsFlow

## Step flow <!-- slot: appendix -->

`CompanyFormsFlow` centers on `DocumentList` as its hub. It opens on `AssignSignatory` instead when the company has no signatory yet. Selecting a form (`company/forms/view`) opens `SignatureForm`, and changing the signatory (`company/forms/editSignatory`) opens `AssignSignatory`. Both return to the list.

```mermaid
flowchart LR
  start@{ shape: sm-circ } --> hasSignatory{{"Signatory assigned?"}}
  hasSignatory -.->|"yes"| DocumentList
  hasSignatory -.->|"no"| AssignSignatory["CompanyOnboarding.AssignSignatory"]
  DocumentList -->|"company/forms/view"| SignatureForm
  DocumentList -->|"company/forms/editSignatory"| AssignSignatory
  SignatureForm -->|"company/forms/sign/done<br/>company/forms/sign/back"| DocumentList
  AssignSignatory -->|"company/signatory/created<br/>company/signatory/updated<br/>company/signatory/invited"| DocumentList
  class hasSignatory branch
```

The flow has no terminal step. A company signs its forms one at a time, so a signature (`company/forms/sign/signForm`) keeps the signature form open instead of moving anywhere, and the list has no Continue button, so the surface hosting the flow supplies the way out. Unmount it when you no longer need it.

Each signature also raises `company/management/companyForms/updated` alongside the event the form raises, so a surface that wants to react to "something changed" can listen for one event instead of two.

## Who can sign <!-- slot: appendix -->

Signing a company form requires knowing who is looking at the flow. Pass `viewerSignatoryId` with the identifier of the signatory using it, and the document list offers a Sign action for each outstanding form. Leave it unset and the flow is review-only: every form can be opened and the signatory can be changed, but outstanding forms read as "Not signed" with no Sign action.

Changing the signatory from the list does not lift this. Signing stays bound to `viewerSignatoryId`, and the flow never infers it from the company's saved signatory, because that would treat anyone who opens the flow as the signatory and let them sign the company's federal tax forms. The flow resets when the company or `viewerSignatoryId` changes.
