import { useState } from 'react'
import { type Form as FormSchema } from '@gusto/embedded-api/models/components/form'
import { useCompanyFormsGetAllSuspense } from '@gusto/embedded-api/react-query/companyFormsGetAll'
import { useSignatoriesListSuspense } from '@gusto/embedded-api/react-query/signatoriesList'
import { useGustoEmbeddedContext } from '@gusto/embedded-api/react-query/_context'
import { companyFormsGetPdf } from '@gusto/embedded-api/funcs/companyFormsGetPdf'
import { Head } from './Head'
import { List } from './List'
import { ManageSignatories } from './ManageSignatories'
import { Actions } from './Actions'
import { DocumentListProvider } from './useDocumentList'
import { useI18n, useComponentDictionary } from '@/i18n'
import { BaseComponent, type BaseComponentInterface } from '@/components/Base/Base'
import { useBase } from '@/components/Base/useBase'
import { Flex } from '@/components/Common'
import { companyEvents } from '@/shared/constants'
import { useObservability } from '@/contexts/ObservabilityProvider/useObservability'
import { normalizeToSDKError } from '@/types/sdkError'
import { openLinkInNewTab } from '@/helpers/openLinkInNewTab'
import { ensureRequired } from '@/helpers/ensureRequired'

/**
 * Props for {@link DocumentList}.
 *
 * @public
 */
export interface DocumentListProps extends BaseComponentInterface<'Company.DocumentList'> {
  /** The associated company identifier. */
  companyId: string
  /**
   * Identifier of the signatory viewing the documents. When it matches the
   * company's saved signatory, the user is treated as that signatory and is
   * allowed to sign documents.
   */
  signatoryId?: string
  /**
   * Controls visibility of the Continue button below the document list.
   *
   * When `false`, hides the Continue button. Use this when the list is a resting screen with
   * nothing to continue to, rather than one step in a setup flow.
   *
   * @defaultValue `true`
   */
  showContinueButton?: boolean
}

/**
 * Displays the list of company documents to be signed and lets the user manage signatories.
 *
 * @remarks
 * Lower-level building block used internally by `CompanyOnboarding.DocumentSigner` for its list
 * view. Use this component directly when you need full control over navigation between the
 * document list and the signature form.
 *
 * When `signatoryId` matches the currently saved signatory's id, the user is treated as the
 * signatory and is allowed to sign documents.
 *
 * Each form's description is rendered as returned by the API, unless the `dictionary` prop
 * supplies a `forms.<name>.description` override for that form's `name` (e.g.
 * `forms.US_8655.description`).
 *
 * @events
 * | Event | Description | Data |
 * | ----- | ----------- | ---- |
 * | `company/forms/view` | Fired when a user selects a form to sign from the document list | The selected company form |
 * | `company/forms/editSignatory` | Fired when user requests to change the document signatory | The current signatory entity |
 * | `company/forms/done` | Fired when user completes the document signing process. Not raised when `showContinueButton` is `false` | — |
 *
 * @param props - Component props including the company id and optional signatory id
 * @returns The document list view with signatory management and continue action
 * @public
 */
export function DocumentList(props: DocumentListProps) {
  return (
    <BaseComponent {...props}>
      <Root {...props}>{props.children}</Root>
    </BaseComponent>
  )
}

function Root({
  companyId,
  signatoryId,
  className,
  children,
  dictionary,
  showContinueButton = true,
}: DocumentListProps) {
  useComponentDictionary('Company.DocumentList', dictionary)
  useI18n('Company.DocumentList')
  const { onEvent, componentName } = useBase()
  const gustoEmbedded = useGustoEmbeddedContext()
  const { observability } = useObservability()
  const [viewingFormUuid, setViewingFormUuid] = useState<string | null>(null)
  const [viewFormError, setViewFormError] = useState(false)

  const {
    data: { forms },
    error: documentListError,
  } = useCompanyFormsGetAllSuspense({
    companyId,
  })
  const companyForms = ensureRequired(forms)

  const {
    data: { signatories: signatoryList },
  } = useSignatoriesListSuspense({
    companyUuid: companyId,
  })
  const signatories = ensureRequired(signatoryList)

  // For now, this will only ever have one entry for the current signatory since companies can
  // only have one signatory. If that changes in the future, this UX will need to be revisited.
  const signatory = signatories[0]
  const isSelfSignatory = !!signatoryId && signatory?.uuid === signatoryId

  const handleRequestFormToSign = (form: FormSchema) => {
    onEvent(companyEvents.COMPANY_VIEW_FORM_TO_SIGN, form)
  }

  const handleChangeSignatory = () => {
    onEvent(companyEvents.COMPANY_FORM_EDIT_SIGNATORY, signatory)
  }

  const handleContinue = () => {
    onEvent(companyEvents.COMPANY_FORMS_DONE)
  }

  const handleViewForm = async (formUuid: string) => {
    setViewFormError(false)
    setViewingFormUuid(formUuid)
    try {
      const result = await companyFormsGetPdf(gustoEmbedded, { formId: formUuid })
      if (!result.ok) {
        reportUnlessApiError(result.error)
        setViewFormError(true)
        return
      }
      const documentUrl = result.value.formPdf?.documentUrl
      if (!documentUrl || !openLinkInNewTab(documentUrl)) {
        setViewFormError(true)
      }
    } catch (err) {
      reportUnlessApiError(err)
      setViewFormError(true)
    } finally {
      setViewingFormUuid(null)
    }
  }

  function reportUnlessApiError(err: unknown) {
    const sdkError = normalizeToSDKError(err)
    // An `api_error` reached the server and is already visible via request logs; anything
    // else (network failure, client-side validation, unexpected exception) never did.
    if (sdkError.category !== 'api_error') {
      observability?.onError?.({ ...sdkError, timestamp: Date.now(), componentName })
    }
  }

  const dismissViewFormError = () => {
    setViewFormError(false)
  }

  return (
    <section className={className}>
      <DocumentListProvider
        value={{
          companyForms,
          documentListError,
          handleRequestFormToSign,
          handleChangeSignatory,
          handleContinue,
          handleViewForm: formUuid => void handleViewForm(formUuid),
          viewingFormUuid,
          viewFormError,
          dismissViewFormError,
          isSelfSignatory,
          signatory,
        }}
      >
        <Flex flexDirection="column" gap={32}>
          {children ? (
            children
          ) : (
            <>
              <Head />
              <ManageSignatories />
              <List />
              {showContinueButton && <Actions />}
            </>
          )}
        </Flex>
      </DocumentListProvider>
    </section>
  )
}
