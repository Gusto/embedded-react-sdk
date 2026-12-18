import { createMachine } from 'robot3'
import { useSignatoriesListSuspense } from '@gusto/embedded-api/react-query/signatoriesList'
import { useState } from 'react'
import { AssignSignatory } from '../shared/documentSignerComponents'
import { createDocumentSignerMachine } from '../shared/documentSignerMachine'
import type { DocumentSignerContextInterface } from '../shared/useDocumentSigner'
import { DocumentListContextual } from './DocumentListContextual'
import { Flow } from '@/components/Flow/Flow'
import { BaseComponent, type BaseComponentInterface } from '@/components/Base'
import { useComponentDictionary } from '@/i18n/I18n'

/**
 * Props for {@link DocumentSigner}.
 *
 * @public
 */
export interface DocumentSignerProps extends BaseComponentInterface<'Company.DocumentList'> {
  /** The associated company identifier. */
  companyId: string
  /**
   * ID of the signatory. When set and matching the current signatory, the user is treated as the
   * signatory and is allowed to sign documents — the signature form is pre-populated with their
   * information.
   */
  signatoryId?: string
}

interface DocumentSignerFlowProps extends DocumentSignerProps {
  adoptsAssignedSignatory: boolean
}

function DocumentSignerFlow({
  companyId,
  signatoryId,
  adoptsAssignedSignatory,
  onEvent,
  dictionary,
}: DocumentSignerFlowProps) {
  useComponentDictionary('Company.DocumentList', dictionary)
  const {
    data: { signatories: signatoryList },
  } = useSignatoriesListSuspense({
    companyUuid: companyId,
  })
  const signatories = signatoryList ?? []
  const doesSignatoryExist = signatories.length > 0

  // Remount and reset all state if companyId ever changes. `signatoryId` and `doesSignatoryExist`
  // are deliberately not part of the key: they change as the user assigns a signatory mid-flow.
  return (
    <DocumentSignerFlowMachine
      key={companyId}
      companyId={companyId}
      signatoryId={signatoryId}
      doesSignatoryExist={doesSignatoryExist}
      adoptsAssignedSignatory={adoptsAssignedSignatory}
      onEvent={onEvent}
    />
  )
}

interface DocumentSignerFlowMachineProps extends Pick<
  DocumentSignerFlowProps,
  'companyId' | 'signatoryId' | 'adoptsAssignedSignatory' | 'onEvent'
> {
  doesSignatoryExist: boolean
}

function DocumentSignerFlowMachine({
  companyId,
  signatoryId,
  doesSignatoryExist,
  adoptsAssignedSignatory,
  onEvent,
}: DocumentSignerFlowMachineProps) {
  // Built once via a lazy useState initializer, from whether a signatory existed at mount.
  // Assigning one from the first screen refetches the signatory list, and a machine rebuilt on
  // that change would reset the flow to its first screen mid-visit.
  const [documentSigner] = useState(() =>
    createMachine(
      doesSignatoryExist ? 'documentList' : 'index',
      createDocumentSignerMachine(DocumentListContextual),
      (initialContext: DocumentSignerContextInterface) => ({
        ...initialContext,
        component: doesSignatoryExist ? DocumentListContextual : AssignSignatory,
        companyId,
        signatoryId,
        adoptsAssignedSignatory,
      }),
    ),
  )
  return <Flow machine={documentSigner} onEvent={onEvent} />
}

/**
 * Company onboarding step for reading and signing required company documents.
 *
 * @remarks
 * Handles document listing, signatory management, and the signing workflow. If no signatory has
 * been assigned for the company yet, the flow starts on the assign-signatory step before
 * presenting the document list.
 *
 * @events
 * | Event | Description | Data |
 * | ----- | ----------- | ---- |
 * | `company/forms/view` | Fired when a user selects a form to sign from the document list | {@link APIModels.Form} |
 * | `company/forms/editSignatory` | Fired when the user requests to change the document signatory | The current signatory entity |
 * | `company/forms/done` | Fired when the user completes the document signing process | — |
 * | `company/forms/sign/signForm` | Fired when a form is successfully signed | {@link APIModels.Form} |
 * | `company/forms/sign/done` | Fired when the form signing process is complete | — |
 * | `company/forms/sign/back` | Fired when the user navigates back from the signature form | — |
 * | `company/signatory/assignSignatory/modeUpdated` | Fired when the signatory assignment mode changes | `'createSignatory'` or `'inviteSignatory'` |
 * | `company/signatory/assignSignatory/done` | Fired when the signatory assignment process is complete | — |
 * | `company/signatory/created` | Fired when a new signatory is created successfully | {@link APIModels.Signatory} |
 * | `company/signatory/updated` | Fired when an existing signatory is updated successfully | {@link APIModels.Signatory} |
 * | `company/signatory/invited` | Fired when a signatory is successfully invited to the company | {@link APIModels.Signatory} |
 *
 * @param props - See {@link DocumentSignerProps}.
 * @returns The document signer flow.
 * @public
 */
export function DocumentSigner(props: DocumentSignerProps) {
  return (
    <BaseComponent {...props}>
      <DocumentSignerFlow {...props} adoptsAssignedSignatory />
    </BaseComponent>
  )
}
