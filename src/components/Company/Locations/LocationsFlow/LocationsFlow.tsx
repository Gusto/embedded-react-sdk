import { createMachine } from 'robot3'
import { useState } from 'react'
import { createLocationsMachine } from '../shared/locationsMachine'
import type { LocationsContextInterface } from '../shared/locationsComponents'
import { LocationsFlowListContextual, type LocationsFlowProps } from './LocationsFlowComponents'
import { translateEvents } from '@/components/Company/shared/translateEvents'
import { Flow } from '@/components/Flow/Flow'
import { useUnstableFeature } from '@/contexts/UnstableFeaturesProvider/useUnstableFeature'
import { useComponentDictionary } from '@/i18n/I18n'
import { componentEvents } from '@/shared/constants'

/**
 * Hub for adding and editing a company's work addresses.
 *
 * @remarks
 * Requires the `companySettingsDashboard` flag in {@link UnstableFeatures}. Starts on the
 * address list. Adding an address or choosing one to edit opens the address form, and saving or
 * cancelling returns to the list.
 *
 * A save keeps the list open: a company usually adds several addresses in one visit. The list has
 * no Continue button, so the surface hosting the flow supplies the way out.
 * `CompanyManagement.DashboardFlow` does this with its "Back to company settings" header.
 *
 * Pair it with {@link LocationsCard}, which raises `company/management/locations/editRequested`
 * to ask for it.
 *
 * Events emitted by the blocks bubble up through the single `onEvent` handler.
 *
 * @events
 * | Event | Description | Data |
 * | ----- | ----------- | ---- |
 * | `company/location/add` | Add was used on the list; the address form opens | — |
 * | `company/location/edit` | An address was selected for editing; the address form opens | `{ uuid: string }` |
 * | `company/location/add/done` | An address was created; the list returns | Response from the create location API |
 * | `company/location/edit/done` | An address was updated; the list returns | Response from the update location API |
 * | `company/management/locations/updated` | An address was created or updated, raised alongside the two events above | The same response |
 * | `cancel` | The address form was cancelled; the list returns | — |
 *
 * @components
 * - {@link LocationsList}
 * - {@link LocationForm}
 *
 * @param props - See {@link LocationsFlowProps}.
 * @returns The addresses hub.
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
 *       <CompanyManagement.LocationsFlow
 *         companyId="a007e1ab-3595-43c2-ab4b-af7a5af2e365"
 *         onEvent={() => {}}
 *       />
 *     </GustoProvider>
 *   )
 * }
 * ```
 */
export const LocationsFlow = ({ companyId, onEvent, dictionary }: LocationsFlowProps) => {
  useUnstableFeature('companySettingsDashboard', { throwIfDisabled: true })
  useComponentDictionary('Company.Locations', dictionary)

  // Remount and reset all state if companyId ever changes.
  return <LocationsFlowMachine key={companyId} companyId={companyId} onEvent={onEvent} />
}

function LocationsFlowMachine({
  companyId,
  onEvent,
}: Pick<LocationsFlowProps, 'companyId' | 'onEvent'>) {
  // Built once via a lazy useState initializer. `useMemo` is a performance hint React is free to
  // discard, and a new machine reference makes `useMachine` tear down the interpreter and restart
  // from the initial state, which would silently drop the user back to the list.
  const [locationsFlow] = useState(() =>
    createMachine(
      'index',
      createLocationsMachine(LocationsFlowListContextual),
      (initialContext: LocationsContextInterface) => ({
        ...initialContext,
        component: LocationsFlowListContextual,
        companyId,
      }),
    ),
  )

  return (
    <Flow
      machine={locationsFlow}
      onEvent={translateEvents(onEvent, {
        [componentEvents.COMPANY_LOCATION_CREATED]:
          componentEvents.COMPANY_MANAGEMENT_LOCATIONS_UPDATED,
        [componentEvents.COMPANY_LOCATION_UPDATED]:
          componentEvents.COMPANY_MANAGEMENT_LOCATIONS_UPDATED,
      })}
    />
  )
}
