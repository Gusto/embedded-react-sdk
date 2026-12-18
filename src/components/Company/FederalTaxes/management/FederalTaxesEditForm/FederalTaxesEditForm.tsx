import { useTranslation } from 'react-i18next'
import { FederalTaxes } from '../../onboarding'
import { Head } from '../../onboarding/Head'
import { Form } from '../../onboarding/Form'
import { useFederalTaxes } from '../../onboarding/useFederalTaxes'
import { translateEvents } from '@/components/Company/shared/translateEvents'
import { ActionsLayout } from '@/components/Common'
import { useComponentContext } from '@/contexts/ComponentAdapter/useComponentContext'
import { componentEvents } from '@/shared/constants'
import type { BaseComponentInterface } from '@/components/Base'

/**
 * Props for {@link FederalTaxesEditForm}.
 *
 * @public
 */
export interface FederalTaxesEditFormProps extends Omit<
  BaseComponentInterface<'Company.FederalTaxes'>,
  'children' | 'defaultValues'
> {
  /** The associated company identifier. */
  companyId: string
}

function FederalTaxesManagementActions() {
  const { t } = useTranslation('Company.FederalTaxes')
  const { isPending } = useFederalTaxes()
  const Components = useComponentContext()

  return (
    <ActionsLayout>
      <Components.Button type="submit" isLoading={isPending}>
        {t('saveCta')}
      </Components.Button>
    </ActionsLayout>
  )
}

/**
 * The company federal tax details form for a management surface.
 *
 * @remarks
 * Renders the onboarding federal tax form with a Save button in place of its Continue, since a
 * management edit has no next step. The legal entity name, and the EIN once one is on file, are
 * shown read-only: the API rejects changes to either after onboarding. The form is submit-only,
 * so the surface hosting it supplies the way back. `CompanyManagement.DashboardFlow` does this with its "Back to company settings"
 * header.
 *
 * Pair it with {@link FederalTaxesCard}, which raises
 * `company/management/federalTaxes/editRequested` to ask for it.
 *
 * @events
 * | Event | Description | Data |
 * | ----- | ----------- | ---- |
 * | `company/federalTaxes/updated` | The details were saved, raised by the form itself | The updated {@link APIModels.FederalTaxDetails} |
 * | `company/federalTaxes/done` | The form finished saving, raised by the form itself right after the event above | — |
 * | `company/management/federalTaxes/updated` | The details were saved, raised alongside `company/federalTaxes/updated` | The updated {@link APIModels.FederalTaxDetails} |
 *
 * @param props - See {@link FederalTaxesEditFormProps}.
 * @returns The rendered federal taxes edit form.
 * @public
 *
 * @example
 * ```tsx
 * import { CompanyManagement } from '@gusto/embedded-react-sdk'
 *
 * function MyComponent() {
 *   return (
 *     <CompanyManagement.FederalTaxesEditForm
 *       companyId="a007e1ab-3595-43c2-ab4b-af7a5af2e365"
 *       onEvent={() => {}}
 *     />
 *   )
 * }
 * ```
 */
export function FederalTaxesEditForm({ onEvent, ...props }: FederalTaxesEditFormProps) {
  return (
    <FederalTaxes
      {...props}
      onEvent={translateEvents(onEvent, {
        [componentEvents.COMPANY_FEDERAL_TAXES_UPDATED]:
          componentEvents.COMPANY_MANAGEMENT_FEDERAL_TAXES_UPDATED,
      })}
    >
      <Head />
      <Form lockIdentity />
      <FederalTaxesManagementActions />
    </FederalTaxes>
  )
}
