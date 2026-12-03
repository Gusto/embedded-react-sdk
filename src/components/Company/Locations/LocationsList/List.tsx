import { useTranslation } from 'react-i18next'
import { useLocationsList } from './useLocationsList'
import styles from './List.module.scss'
import PencilSvg from '@/assets/icons/pencil.svg?react'
import { DataView, EmptyData, useDataView, VisuallyHidden } from '@/components/Common'
import { useComponentContext } from '@/contexts/ComponentAdapter/useComponentContext'
import { HamburgerMenu } from '@/components/Common/HamburgerMenu'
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
        <HamburgerMenu
          items={[
            {
              label: t('editCta'),
              onClick: () => {
                handleEditLocation(location.uuid)
              },
              icon: <PencilSvg aria-hidden />,
              'data-testid': 'edit-location',
            },
          ]}
          data-testid="location-hamburger"
          triggerLabel={t('hamburgerTitle')}
        />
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
