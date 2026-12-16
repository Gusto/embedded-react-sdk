import { useTranslation } from 'react-i18next'
import { LocationForm } from '../../LocationForm/LocationForm'
import { Head } from '../../LocationForm/Head'
import { Form } from '../../LocationForm/Form'
import { useLocationsForm } from '../../LocationForm/useLocationForm'
import { translateEvents } from '@/components/Company/shared/translateEvents'
import { ActionsLayout } from '@/components/Common'
import { useComponentContext } from '@/contexts/ComponentAdapter/useComponentContext'
import { useUnstableFeature } from '@/contexts/UnstableFeaturesProvider/useUnstableFeature'
import { componentEvents } from '@/shared/constants'
import type { BaseComponentInterface } from '@/components/Base'

/**
 * Props for {@link LocationAddForm}.
 *
 * @alpha
 */
export interface LocationAddFormProps extends Omit<
  BaseComponentInterface<'Company.Locations'>,
  'children' | 'defaultValues'
> {
  /** The associated company identifier. */
  companyId: string
}

function LocationAddActions() {
  const { t } = useTranslation('Company.Locations')
  const { isPending } = useLocationsForm()
  const Components = useComponentContext()

  return (
    <ActionsLayout>
      <Components.Button type="submit" isLoading={isPending} data-testid="location-submit">
        {t('saveCta')}
      </Components.Button>
    </ActionsLayout>
  )
}

/**
 * The form for adding a company address, for a management surface.
 *
 * @remarks
 * Renders the address form with a Save button in place of its Cancel and Save pair. The form is
 * submit-only, so the surface hosting it supplies the way back. `CompanyManagement.DashboardFlow`
 * does this with its "Back to company settings" header.
 *
 * Pair it with {@link LocationsCard}, which raises `company/management/locations/addRequested`
 * to ask for it.
 *
 * Requires the `companySettingsDashboard` unstable feature flag; mounting it without the flag
 * throws.
 *
 * @events
 * | Event | Description | Data |
 * | ----- | ----------- | ---- |
 * | `company/location/add/done` | The address was created, raised by the form itself | The created {@link APIModels.Location} |
 * | `company/management/locations/updated` | The address was created, raised alongside `company/location/add/done` | The created {@link APIModels.Location} |
 *
 * @param props - See {@link LocationAddFormProps}.
 * @returns The rendered add address form.
 * @alpha
 *
 * @example
 * ```tsx
 * import { CompanyManagement } from '@gusto/embedded-react-sdk'
 *
 * function MyComponent() {
 *   return (
 *     <CompanyManagement.LocationAddForm
 *       companyId="a007e1ab-3595-43c2-ab4b-af7a5af2e365"
 *       onEvent={() => {}}
 *     />
 *   )
 * }
 * ```
 */
export function LocationAddForm({ onEvent, ...props }: LocationAddFormProps) {
  useUnstableFeature('companySettingsDashboard', { throwIfDisabled: true })

  return (
    <LocationForm
      {...props}
      onEvent={translateEvents(onEvent, {
        [componentEvents.COMPANY_LOCATION_CREATED]:
          componentEvents.COMPANY_MANAGEMENT_LOCATIONS_UPDATED,
      })}
    >
      <Head />
      <Form />
      <LocationAddActions />
    </LocationForm>
  )
}
