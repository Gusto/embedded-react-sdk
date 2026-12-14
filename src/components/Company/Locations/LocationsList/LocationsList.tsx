import { keepPreviousData } from '@tanstack/react-query'
import { useLocationsGet } from '@gusto/embedded-api/react-query/locationsGet'
import { Head } from './Head'
import { List } from './List'
import { Actions } from './Actions'
import { LocationsListProvider } from './useLocationsList'
import { useI18n } from '@/i18n'
import { BaseComponent, BaseLayout, type BaseComponentInterface } from '@/components/Base/Base'
import { useBase } from '@/components/Base/useBase'
import { Flex } from '@/components/Common'
import { companyEvents } from '@/shared/constants'
import { usePagination } from '@/hooks/usePagination/usePagination'

/**
 * Props for the {@link LocationsList} component.
 *
 * @public
 */
export interface LocationsListProps extends BaseComponentInterface<'Company.Locations'> {
  /** The associated company identifier. */
  companyId: string
  /**
   * Controls visibility of the Continue button below the list.
   *
   * When `false`, hides the Continue button and leaves only the add action. Use this when the
   * list is a resting screen with nothing to continue to, rather than one step in a setup flow.
   *
   * @defaultValue `true`
   */
  showContinueButton?: boolean
}

/**
 * Displays the list of work locations for a company.
 *
 * @remarks
 * Standalone building block used internally by the orchestrated `Locations` component for its list view. Use this directly when you need full control over navigation between the list and form views.
 *
 * @events
 * | Event | Description | Data |
 * | ----- | ----------- | ---- |
 * | `company/location/add` | A user chose to add a new location | — |
 * | `company/location/edit` | A user chose to edit a specific location | `{ uuid: string }` |
 * | `company/location/done` | The user chose to proceed to the next step. Not raised when `showContinueButton` is `false` | — |
 *
 * @param props - Component props including the `companyId` whose locations should be listed.
 * @returns The rendered locations list section.
 * @public
 */
export function LocationsList(props: LocationsListProps) {
  return (
    <BaseComponent {...props}>
      <Root {...props}>{props.children}</Root>
    </BaseComponent>
  )
}

function Root({
  companyId,
  className,
  children,
  LoaderComponent,
  showContinueButton = true,
}: LocationsListProps) {
  useI18n('Company.Locations')
  const { onEvent } = useBase()

  const { getPaginationProps } = usePagination()

  const { data, isFetching } = useLocationsGet(
    { companyId },
    { placeholderData: keepPreviousData, throwOnError: true },
  )

  const handleContinue = () => {
    onEvent(companyEvents.COMPANY_LOCATION_DONE)
  }
  const handleAddLocation = () => {
    onEvent(companyEvents.COMPANY_LOCATION_CREATE)
  }
  const handleEditLocation = (uuid: string) => {
    onEvent(companyEvents.COMPANY_LOCATION_EDIT, { uuid })
  }

  if (!data) {
    return <BaseLayout isLoading LoaderComponent={LoaderComponent} />
  }

  const { companyLocationsList, httpMeta } = data

  return (
    <section className={className}>
      <LocationsListProvider
        value={{
          ...getPaginationProps(httpMeta.response.headers, isFetching),
          locationList: companyLocationsList ?? [],
          handleAddLocation,
          handleEditLocation,
          handleContinue,
          showContinueButton,
        }}
      >
        <Flex flexDirection="column" gap={32} alignItems="stretch">
          {children ? (
            children
          ) : (
            <>
              <Head />
              <List />
              <Actions />
            </>
          )}
        </Flex>
      </LocationsListProvider>
    </section>
  )
}
