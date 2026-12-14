import { useTranslation } from 'react-i18next'
import { useLocationsList } from './useLocationsList'
import { ActionsLayout } from '@/components/Common'
import { useComponentContext } from '@/contexts/ComponentAdapter/useComponentContext'

/** @internal */
export function Actions() {
  const { t } = useTranslation('Company.Locations')
  const { handleAddLocation, handleContinue, showContinueButton } = useLocationsList()
  const Components = useComponentContext()

  return (
    <ActionsLayout>
      <Components.Button variant="secondary" onClick={handleAddLocation}>
        {t('addLocationCta')}
      </Components.Button>
      {showContinueButton && (
        <Components.Button onClick={handleContinue}>{t('continueCta')}</Components.Button>
      )}
    </ActionsLayout>
  )
}
