import { createMachine } from 'robot3'
import { useState } from 'react'
import { useSignatoriesListSuspense } from '@gusto/embedded-api/react-query/signatoriesList'
import { AssignSignatory } from '../shared/documentSignerComponents'
import { createDocumentSignerMachine } from '../shared/documentSignerMachine'
import type { DocumentSignerContextInterface } from '../shared/useDocumentSigner'
import {
  CompanyFormsFlowListContextual,
  type CompanyFormsFlowProps,
} from './CompanyFormsFlowComponents'
import { translateEvents } from '@/components/Company/shared/translateEvents'
import { Flow } from '@/components/Flow/Flow'
import { BaseComponent } from '@/components/Base'
import { useUnstableFeature } from '@/contexts/UnstableFeaturesProvider/useUnstableFeature'
import { useFlowDictionary } from '@/i18n/useFlowDictionary'
import { componentEvents } from '@/shared/constants'

/**
 * Hub for reading and signing a company's required forms.
 *
 * @remarks
 * Requires the `companySettingsDashboard` flag in {@link UnstableFeatures}. Starts on the
 * document list when the company has a signatory, and on the assign-signatory screen when it does
 * not, since nothing can be signed without one. From the list, the user opens a form to sign or
 * changes the signatory. Both return to the list.
 *
 * A company signs its forms one at a time, so a signature keeps the signature form open instead
 * of moving anywhere. The list has no Continue button, so the surface hosting the flow supplies
 * the way out. `CompanyManagement.DashboardFlow` does this with its "Back to company settings"
 * header.
 *
 * Signing requires knowing who is looking at the flow. Pass `viewerSignatoryId` with the
 * identifier of the signatory using it and each outstanding form offers a Sign action. Leave it
 * unset and the flow is review-only: every form can be opened and the signatory can be changed,
 * but outstanding forms read as "Not signed" with no Sign action. Changing the signatory does not
 * lift this: signing stays bound to `viewerSignatoryId`, because inferring it would treat anyone
 * who opens the flow as the signatory and let them sign the company's federal tax forms. The flow
 * resets when the company or `viewerSignatoryId` changes.
 *
 * Pair it with {@link CompanyFormsCard}, which raises
 * `company/management/companyForms/editRequested` to ask for it.
 *
 * Events emitted by the blocks bubble up through the single `onEvent` handler.
 *
 * @events
 * | Event | Description | Data |
 * | ----- | ----------- | ---- |
 * | `company/forms/view` | A form was selected for signing; the signature form opens | The selected `Form` |
 * | `company/forms/editSignatory` | The user chose to change the signatory; the assign-signatory screen opens | The current `Signatory` |
 * | `company/forms/sign/signForm` | A form was signed; the signature form stays open | The signed `Form` |
 * | `company/management/companyForms/updated` | A form was signed, raised alongside the event above | The signed `Form` |
 * | `company/forms/sign/done` | The signature step closed; the list returns | — |
 * | `company/forms/sign/back` | The user left the signature form; the list returns | — |
 * | `company/signatory/assignSignatory/modeUpdated` | The user switched between entering details and inviting | The selected mode (`'createSignatory'` or `'inviteSignatory'`) |
 * | `company/signatory/created` | A signatory was created; the list returns | Response from the create signatory API request |
 * | `company/signatory/updated` | The signatory was updated; the list returns | Response from the update signatory API request |
 * | `company/signatory/invited` | A signatory invitation was sent; the list returns | Response from the invite signatory API request |
 * | `company/signatory/assignSignatory/done` | The assignment finished, raised alongside the three events above | — |
 *
 * @components
 * - {@link DocumentList}
 * - {@link SignatureForm}
 * - {@link CompanyOnboarding.AssignSignatory}
 *
 * @param props - See {@link CompanyFormsFlowProps}.
 * @returns The company forms hub.
 * @alpha
 *
 * @example
 * ```tsx title="App.tsx"
 * import { CompanyManagement, GustoProvider } from '@gusto/embedded-react-sdk'
 *
 * function MyApp() {
 *   return (
 *     <GustoProvider
 *       config={{ baseUrl: '/api/gusto/' }}
 *       unstableFeatures={{ companySettingsDashboard: true }}
 *     >
 *       <CompanyManagement.CompanyFormsFlow
 *         companyId="a007e1ab-3595-43c2-ab4b-af7a5af2e365"
 *         viewerSignatoryId="b6a1d5c0-3d6b-4e0e-9a43-0c1c8f1d2c11"
 *         onEvent={() => {}}
 *       />
 *     </GustoProvider>
 *   )
 * }
 * ```
 */
export const CompanyFormsFlow = ({ dictionary, ...props }: CompanyFormsFlowProps) => {
  useUnstableFeature('companySettingsDashboard', { throwIfDisabled: true })
  useFlowDictionary(dictionary)

  return (
    <BaseComponent {...props}>
      <CompanyFormsFlowRoot {...props} />
    </BaseComponent>
  )
}

function CompanyFormsFlowRoot({
  companyId,
  viewerSignatoryId,
  onEvent,
}: Omit<CompanyFormsFlowProps, 'dictionary'>) {
  const {
    data: { signatories },
  } = useSignatoriesListSuspense({ companyUuid: companyId })
  const doesSignatoryExist = (signatories ?? []).length > 0

  // Remount and reset all state if the company or the viewer ever changes. The machine reads the
  // viewer only when it is built, so a new viewer needs a new machine.
  return (
    <CompanyFormsFlowMachine
      key={`${companyId}:${viewerSignatoryId ?? ''}`}
      companyId={companyId}
      viewerSignatoryId={viewerSignatoryId}
      doesSignatoryExist={doesSignatoryExist}
      onEvent={onEvent}
    />
  )
}

interface CompanyFormsFlowMachineProps extends Pick<
  CompanyFormsFlowProps,
  'companyId' | 'viewerSignatoryId' | 'onEvent'
> {
  doesSignatoryExist: boolean
}

function CompanyFormsFlowMachine({
  companyId,
  viewerSignatoryId,
  doesSignatoryExist,
  onEvent,
}: CompanyFormsFlowMachineProps) {
  // Built once via a lazy useState initializer, from whether a signatory existed at mount.
  // Assigning one from the first screen refetches the signatory list, and a machine rebuilt on
  // that change would reset the flow to its first screen mid-visit.
  const [companyFormsFlow] = useState(() =>
    createMachine(
      doesSignatoryExist ? 'documentList' : 'index',
      createDocumentSignerMachine(CompanyFormsFlowListContextual),
      (initialContext: DocumentSignerContextInterface) => ({
        ...initialContext,
        component: doesSignatoryExist ? CompanyFormsFlowListContextual : AssignSignatory,
        companyId,
        signatoryId: viewerSignatoryId,
        // Signing stays bound to the host's claim about who is viewing, so changing the
        // signatory from the document list never grants the viewer signing rights.
        adoptsAssignedSignatory: false,
      }),
    ),
  )

  return (
    <Flow
      machine={companyFormsFlow}
      onEvent={translateEvents(onEvent, {
        [componentEvents.COMPANY_SIGN_FORM]:
          componentEvents.COMPANY_MANAGEMENT_COMPANY_FORMS_UPDATED,
      })}
    />
  )
}
