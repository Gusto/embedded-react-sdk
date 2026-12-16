import { useTranslation } from 'react-i18next'
import { useLocationsList } from './useLocationsList'
import styles from './List.module.scss'
import { DataView, EmptyData, useDataView, VisuallyHidden } from '@/components/Common'
import { useComponentContext } from '@/contexts/ComponentAdapter/useComponentContext'
import { formatStreetForDisplay, getCityStateZip } from '@/helpers/formattedStrings'

/** @internal */
export const List = () => {
  const Components = useComponentContext()
  const {
    locationList,
    handleEditLocation,
    currentPage,
    totalPages,
    totalCount,
    handleFirstPage,
    handleItemsPerPageChange,
    handleLastPage,
    handleNextPage,
    handlePreviousPage,
    handleAddLocation,
    itemsPerPage,
    isFetching,
  } = useLocationsList()

  const { t } = useTranslation('Company.Locations')
  const { ...dataViewProps } = useDataView({
    data: locationList,
    columns: [
      {
        key: 'name',
        title: t('locationListCol1'),
        render: location => {
          return (
            <address className={styles.addressCell}>
              <Components.Text size="sm" weight="medium">
                {formatStreetForDisplay(location)}
              </Components.Text>
              <Components.Text size="sm">{getCityStateZip(location)}</Components.Text>
            </address>
          )
        },
      },
      {
        key: 'status',
        title: <VisuallyHidden>{t('locationListCol2')}</VisuallyHidden>,
        render: location => {
          return (
            <>
              {location.mailingAddress && (
                <Components.Badge status={'info'}>{t('mailingAddress')}</Components.Badge>
              )}
              {location.filingAddress && (
                <>
                  {' '}
                  <Components.Badge status={'info'}>{t('filingAddress')}</Components.Badge>
                </>
              )}
            </>
          )
        },
      },
    ],
    itemMenu: location => {
      return (
        <Components.Button
          variant="secondary"
          onClick={() => {
            handleEditLocation(location.uuid)
          }}
          aria-label={t('editAriaLabel', { address: formatStreetForDisplay(location) })}
          data-testid="edit-location"
        >
          {t('editCta')}
        </Components.Button>
      )
    },
    pagination: {
      handleNextPage,
      handleFirstPage,
      handleLastPage,
      handlePreviousPage,
      handleItemsPerPageChange,
      currentPage,
      totalPages,
      totalCount,
      itemsPerPage,
    },
    emptyState: () => (
      <EmptyData title={t('emptyTableTitle')} description={t('emptyTableDescription')}>
        <Components.Button variant="secondary" onClick={handleAddLocation}>
          {t('addFirstLocationCta')}
        </Components.Button>
      </EmptyData>
    ),
    isFetching,
  })
  return <DataView label={t('locationListLabel')} {...dataViewProps} />
}
