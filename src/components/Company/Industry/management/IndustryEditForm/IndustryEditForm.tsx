import { useTranslation } from 'react-i18next'
import { Industry } from '../../onboarding'
import { Head } from '../../onboarding/Head'
import { Edit } from '../../onboarding/Edit'
import { useIndustryFormContext } from '../../onboarding/Context'
import { translateEvents } from '@/components/Company/shared/translateEvents'
import { ActionsLayout } from '@/components/Common'
import { useComponentContext } from '@/contexts/ComponentAdapter/useComponentContext'
import { useUnstableFeature } from '@/contexts/UnstableFeaturesProvider/useUnstableFeature'
import { componentEvents } from '@/shared/constants'
import type { BaseComponentInterface } from '@/components/Base'

/**
 * Props for {@link IndustryEditForm}.
 *
 * @alpha
 */
export interface IndustryEditFormProps extends Omit<
  BaseComponentInterface<'Company.Industry'>,
  'children' | 'defaultValues'
> {
  /** The associated company identifier. */
  companyId: string
}

function IndustryManagementActions() {
  const { t } = useTranslation('Company.Industry')
  const { status } = useIndustryFormContext()
  const Components = useComponentContext()

  return (
    <ActionsLayout>
      <Components.Button type="submit" isLoading={status.isPending}>
        {t('saveCta')}
      </Components.Button>
    </ActionsLayout>
  )
}

/**
 * The company industry form for a management surface.
 *
 * @remarks
 * Renders the onboarding industry form with a Save button in place of its Continue, since a
 * management edit has no next step. The form is submit-only, so the surface hosting it supplies
 * the way back. `CompanyManagement.DashboardFlow` does this with its "Back to company settings"
 * header.
 *
 * Pair it with {@link IndustryCard}, which raises `company/management/industry/editRequested`
 * to ask for it.
 *
 * Requires the `companySettingsDashboard` unstable feature flag; mounting it without the flag
 * throws.
 *
 * @events
 * | Event | Description | Data |
 * | ----- | ----------- | ---- |
 * | `company/industry/selected` | The classification was saved, raised by the form itself | The updated {@link APIModels.Industry} |
 * | `company/management/industry/updated` | The classification was saved, raised alongside the event above | The updated {@link APIModels.Industry} |
 *
 * @param props - See {@link IndustryEditFormProps}.
 * @returns The rendered industry edit form.
 * @alpha
 *
 * @example
 * ```tsx
 * import { CompanyManagement } from '@gusto/embedded-react-sdk'
 *
 * function MyComponent() {
 *   return (
 *     <CompanyManagement.IndustryEditForm
 *       companyId="a007e1ab-3595-43c2-ab4b-af7a5af2e365"
 *       onEvent={() => {}}
 *     />
 *   )
 * }
 * ```
 */
export function IndustryEditForm({ onEvent, ...props }: IndustryEditFormProps) {
  useUnstableFeature('companySettingsDashboard', { throwIfDisabled: true })

  return (
    <Industry
      {...props}
      onEvent={translateEvents(onEvent, {
        [componentEvents.COMPANY_INDUSTRY_SELECTED]:
          componentEvents.COMPANY_MANAGEMENT_INDUSTRY_UPDATED,
      })}
    >
      <Head />
      <Edit />
      <IndustryManagementActions />
    </Industry>
  )
}
