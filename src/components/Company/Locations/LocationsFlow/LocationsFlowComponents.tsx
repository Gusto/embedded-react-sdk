import { LocationsList } from '../LocationsList'
import type { LocationsContextInterface } from '../shared/locationsComponents'
import { useFlow } from '@/components/Flow/useFlow'
import type { BaseComponentInterface } from '@/components/Base'
import { ensureRequired } from '@/helpers/ensureRequired'
import type { GlobalResourceDictionary } from '@/types/Helpers'

/**
 * Props for {@link LocationsFlow}.
 *
 * @public
 */
export interface LocationsFlowProps extends Pick<
  BaseComponentInterface<'Company.Locations'>,
  'onEvent'
> {
  /** Identifier of the company whose locations are managed. */
  companyId: string
  /**
   * Overrides for the text in this flow, keyed by language and then namespace. Takes the same
   * shape as the `GustoProvider` `dictionary`, so it can reach any screen the flow renders. Every
   * language key is optional; a language left out keeps the SDK's default text.
   */
  dictionary?: Partial<GlobalResourceDictionary>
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
