import { useState } from 'react'
import { useEmployeeFormsListSuspense } from '@gusto/embedded-api/react-query/employeeFormsList'
import { useGustoEmbeddedContext } from '@gusto/embedded-api/react-query/_context'
import { employeeFormsGetPdf } from '@gusto/embedded-api/funcs/employeeFormsGetPdf'
import { type Form } from '@gusto/embedded-api/models/components/form'
import { Head } from './Head'
import { List } from './List'
import { Actions } from './Actions'
import { DocumentListProvider } from './useDocumentList'
import { BaseComponent, type BaseComponentInterface } from '@/components/Base/Base'
import { useBase } from '@/components/Base/useBase'
import { useI18n, useComponentDictionary } from '@/i18n'
import { componentEvents } from '@/shared/constants'
import { Flex } from '@/components/Common'
import { useObservability } from '@/contexts/ObservabilityProvider/useObservability'
import { normalizeToSDKError } from '@/types/sdkError'
import { openLinkInNewTab } from '@/helpers/openLinkInNewTab'
import { ensureRequired } from '@/helpers/ensureRequired'

/**
 * Props for {@link DocumentList}.
 *
 * @public
 */
export interface DocumentListProps extends BaseComponentInterface<'Employee.DocumentSigner'> {
  /** The associated employee identifier. */
  employeeId: string
}

/**
 * Lists the employee's documents pending signature.
 *
 * @remarks
 * Fetches the employee's forms and renders the list of documents that still
 * require signing along with a continue action once everything is signed.
 *
 * Each form's description is rendered as returned by the API, unless the `dictionary` prop
 * supplies a `forms.<name>.description` override for that form's `name` (e.g.
 * `forms.employee_direct_deposit.description`).
 *
 * @events
 * | Event | Description | Data |
 * | ----- | ----------- | ---- |
 * | `employee/forms/view` | Fired when a form's "Sign" action is selected | `{ uuid: string; name?: string }` |
 * | `employee/forms/done` | Fired when all required forms have been signed and the parent flow can advance | — |
 *
 * @param props - See {@link DocumentListProps}.
 * @returns The employee document list.
 * @public
 */
export function DocumentList(props: DocumentListProps) {
  return (
    <BaseComponent {...props}>
      <Root {...props} />
    </BaseComponent>
  )
}

function Root({ employeeId, className, children, dictionary }: DocumentListProps) {
  useComponentDictionary('Employee.DocumentSigner', dictionary)
  useI18n('Employee.DocumentSigner')
  const { onEvent, componentName } = useBase()
  const gustoEmbedded = useGustoEmbeddedContext()
  const { observability } = useObservability()
  const [viewingFormUuid, setViewingFormUuid] = useState<string | null>(null)
  const [viewFormError, setViewFormError] = useState(false)

  const { data, error: documentListError } = useEmployeeFormsListSuspense({ employeeId })
  const employeeForms = ensureRequired(data.forms)

  const hasSignedAllForms = employeeForms.every(employeeForm => !employeeForm.requiresSigning)

  const handleRequestFormToSign = (data: Form) => {
    const fullForm = employeeForms.find(f => f.uuid === data.uuid)
    onEvent(componentEvents.EMPLOYEE_VIEW_FORM_TO_SIGN, { uuid: data.uuid, name: fullForm?.name })
  }

  const handleContinue = () => {
    onEvent(componentEvents.EMPLOYEE_FORMS_DONE)
  }

  const handleViewForm = async (formUuid: string) => {
    setViewFormError(false)
    setViewingFormUuid(formUuid)
    try {
      const result = await employeeFormsGetPdf(gustoEmbedded, { employeeId, formId: formUuid })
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
          employeeForms,
          hasSignedAllForms,
          handleContinue,
          handleRequestFormToSign,
          handleViewForm: formUuid => void handleViewForm(formUuid),
          viewingFormUuid,
          viewFormError,
          dismissViewFormError,
          documentListError,
        }}
      >
        {children ? (
          children
        ) : (
          <Flex flexDirection="column">
            <Head />
            <List />
            <Actions />
          </Flex>
        )}
      </DocumentListProvider>
    </section>
  )
}
