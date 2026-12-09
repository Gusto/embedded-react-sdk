import { useTranslation } from 'react-i18next'
import { useComponentContext } from '@/contexts/ComponentAdapter/useComponentContext'
import { useFeature } from '@/contexts/FeaturesProvider/useFeature'

/**
 * @features
 * - `selfOnboarding`: When `false`, hides the warning that self-onboarding employees can change the company's state tax requirements.
 *
 * @internal
 */
export function Head() {
  const { t } = useTranslation('Company.StateTaxes')
  const Components = useComponentContext()
  const isSelfOnboardingEnabled = useFeature('employeeSelfOnboarding')
  if (!isSelfOnboardingEnabled) return null
  return (
    <div>
      <Components.Alert status="warning" label={t('list.selfOnboardingWarningLabel')}>
        {t('list.selfOnboardingWarningDescription')}
      </Components.Alert>
    </div>
  )
}
