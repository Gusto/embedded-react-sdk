import { useEmployeeFormsListSuspense } from '@gusto/embedded-api/react-query/employeeFormsList'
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
  const { onEvent } = useBase()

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

  return (
    <section className={className}>
      <DocumentListProvider
        value={{
          employeeForms,
          hasSignedAllForms,
          handleContinue,
          handleRequestFormToSign,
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
