import { LocationsList } from '../LocationsList'
import type { LocationsContextInterface } from '../shared/locationsComponents'
import { useFlow } from '@/components/Flow/useFlow'
import type { BaseComponentInterface } from '@/components/Base'
import { ensureRequired } from '@/helpers/ensureRequired'

/**
 * Props for {@link LocationsFlow}.
 *
 * @alpha
 */
export interface LocationsFlowProps extends Pick<
  BaseComponentInterface<'Company.Locations'>,
  'onEvent' | 'dictionary'
> {
  /** Identifier of the company whose locations are managed. */
  companyId: string
}

/**
 * The address list as a resting screen.
 *
 * @remarks
 * Drops the Continue button the onboarding list carries: a management surface has no next step
 * to continue to, so the surface hosting the flow supplies the way out.
 *
 * @internal
 */
export function LocationsFlowListContextual() {
  const { companyId, onEvent } = useFlow<LocationsContextInterface>()
  return (
    <LocationsList
      companyId={ensureRequired(companyId)}
      onEvent={onEvent}
      showContinueButton={false}
    />
  )
}
