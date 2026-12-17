import { useTranslation } from 'react-i18next'
import { StateTaxesForm } from '../../StateTaxesForm/StateTaxesForm'
import { Head } from '../../StateTaxesForm/Head'
import { Form } from '../../StateTaxesForm/Form'
import { useStateTaxesForm } from '../../StateTaxesForm/context'
import { translateEvents } from '@/components/Company/shared/translateEvents'
import { ActionsLayout } from '@/components/Common'
import { useComponentContext } from '@/contexts/ComponentAdapter/useComponentContext'
import { useUnstableFeature } from '@/contexts/UnstableFeaturesProvider/useUnstableFeature'
import { componentEvents } from '@/shared/constants'
import type { BaseComponentInterface } from '@/components/Base'

/**
 * Props for {@link StateTaxesEditForm}.
 *
 * @alpha
 */
export interface StateTaxesEditFormProps extends Omit<
  BaseComponentInterface<'Company.StateTaxes'>,
  'children' | 'defaultValues'
> {
  /** The associated company identifier. */
  companyId: string
  /** Two-letter code of the state whose tax requirements are edited. */
  state: string
}

function StateTaxesManagementActions() {
  const { t } = useTranslation('Company.StateTaxes', { keyPrefix: 'form' })
  const { isPending } = useStateTaxesForm()
  const Components = useComponentContext()

  return (
    <ActionsLayout>
      <Components.Button variant="primary" type="submit" isDisabled={isPending}>
        {t('saveCta')}
      </Components.Button>
    </ActionsLayout>
  )
}

/**
 * One state's tax requirements form for a management surface.
 *
 * @remarks
 * Renders the state tax requirements form with a Save button and no Cancel, since a management
 * edit opened from a card has no list to return to. The form is submit-only, so the surface
 * hosting it supplies the way back. `CompanyManagement.DashboardFlow` does this with its "Back to
 * company settings" header.
 *
 * Pair it with {@link StateTaxesCard}, whose state menu raises
 * `company/management/stateTaxes/stateEditRequested` to ask for it.
 *
 * Requires the `companySettingsDashboard` unstable feature flag; mounting it without the flag
 * throws.
 *
 * @events
 * | Event | Description | Data |
 * | ----- | ----------- | ---- |
 * | `company/stateTaxes/updated` | The requirements were saved, raised by the form itself. The API returns no body for this update, so the payload echoes what was saved | `{ state: string, requirementSets: { state: string, key: string, effectiveFrom?: string | null, requirements: { key: string, value: string }[] }[] }` |
 * | `company/management/stateTaxes/updated` | The requirements were saved, raised alongside `company/stateTaxes/updated` | The same payload |
 *
 * @param props - See {@link StateTaxesEditFormProps}.
 * @returns The rendered state taxes edit form.
 * @alpha
 *
 * @example
 * ```tsx
 * import { CompanyManagement } from '@gusto/embedded-react-sdk'
 *
 * function MyComponent() {
 *   return (
 *     <CompanyManagement.StateTaxesEditForm
 *       companyId="a007e1ab-3595-43c2-ab4b-af7a5af2e365"
 *       state="CA"
 *       onEvent={() => {}}
 *     />
 *   )
 * }
 * ```
 */
export function StateTaxesEditForm({ onEvent, ...props }: StateTaxesEditFormProps) {
  useUnstableFeature('companySettingsDashboard', { throwIfDisabled: true })

  return (
    <StateTaxesForm
      {...props}
      onEvent={translateEvents(onEvent, {
        [componentEvents.COMPANY_STATE_TAX_UPDATED]:
          componentEvents.COMPANY_MANAGEMENT_STATE_TAXES_UPDATED,
      })}
    >
      <Head />
      <Form />
      <StateTaxesManagementActions />
    </StateTaxesForm>
  )
}
