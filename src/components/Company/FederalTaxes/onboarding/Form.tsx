import { useMemo } from 'react'
import { useTranslation, Trans } from 'react-i18next'
import { TaxPayerType, FilingForm } from '@gusto/embedded-api/models/components/federaltaxdetails'
import { useFederalTaxes } from './useFederalTaxes'
import { TextInputField, SelectField, Flex } from '@/components/Common'
import { usePlaceholderEin, normalizeEin } from '@/helpers/federalEin'
import { useComponentContext } from '@/contexts/ComponentAdapter/useComponentContext'

/**
 * @param lockIdentity - Shows the legal entity name and the EIN as read-only once each is on file.
 * The API rejects changes to either after onboarding, so a management surface locks them.
 * @internal
 */
export function Form({ lockIdentity = false }: { lockIdentity?: boolean }) {
  const { t } = useTranslation('Company.FederalTaxes')
  const { federalTaxDetails } = useFederalTaxes()
  const Components = useComponentContext()

  const placeholderEin = usePlaceholderEin(federalTaxDetails?.hasEin)
  const isEinLocked = lockIdentity && !!federalTaxDetails?.hasEin
  const isLegalNameLocked = lockIdentity && !!federalTaxDetails?.legalName

  const taxPayerTypeOptions = useMemo(
    () =>
      Object.values(TaxPayerType).map(value => ({
        value: value,
        label: t(`taxPayerType.${value}`),
      })),
    [t],
  )

  const filingFormOptions = useMemo(
    () =>
      Object.values(FilingForm).map(value => ({
        value: value,
        label: t(`filingForm.${value}`),
      })),
    [t],
  )

  return (
    <Flex flexDirection="column" gap={20}>
      <TextInputField
        name="federalEin"
        label={t('federalEinLabel')}
        description={
          isEinLocked ? (
            t('federalEinLockedDescription')
          ) : (
            <Trans
              t={t}
              i18nKey="federalEinDescription"
              components={{
                applyLink: (
                  <Components.Link
                    href="https://www.irs.gov/businesses/employer-identification-number"
                    target="_blank"
                    rel="noopener noreferrer"
                  />
                ),
              }}
            />
          )
        }
        isRequired={!isEinLocked}
        isDisabled={isEinLocked}
        transform={normalizeEin}
        placeholder={placeholderEin}
      />
      <SelectField
        name="taxPayerType"
        label={t('taxpayerTypeLabel')}
        description={t('taxpayerTypeDescription')}
        placeholder={t('taxpayerTypePlaceholder')}
        options={taxPayerTypeOptions}
        isRequired
      />
      <SelectField
        name="filingForm"
        label={t('federalFilingFormLabel')}
        description={
          <Trans
            t={t}
            i18nKey="federalFilingFormDescription"
            components={{
              irsLink: (
                <Components.Link
                  href="https://www.irs.gov/newsroom/employers-should-you-file-form-944-or-941"
                  target="_blank"
                  rel="noopener noreferrer"
                />
              ),
            }}
          />
        }
        placeholder={t('federalFilingFormPlaceholder')}
        options={filingFormOptions}
        isRequired
      />
      <TextInputField
        name="legalName"
        label={t('legalEntityNameLabel')}
        description={t(
          isLegalNameLocked ? 'legalEntityNameLockedDescription' : 'legalEntityNameDescription',
        )}
        isRequired={!isLegalNameLocked}
        isDisabled={isLegalNameLocked}
        errorMessage={t('legalEntityNameError')}
      />
    </Flex>
  )
}
