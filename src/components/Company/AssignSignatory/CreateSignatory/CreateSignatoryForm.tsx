import { useTranslation } from 'react-i18next'
import type { z } from 'zod'
import { useCreateSignatory } from './useCreateSignatory'
import type { generateCreateSignatorySchema } from './Schema'
import { TextInputField, Grid, Flex, SelectField, DatePickerField } from '@/components/Common'
import { STATES_ABBR } from '@/shared/constants'
import { normalizeSSN, usePlaceholderSSN } from '@/helpers/ssn'
import { TitleSelect } from '@/components/Company/AssignSignatory/TitleSelect'
import { commonMasks, useMaskedTransform } from '@/helpers/mask'
import { useComponentContext } from '@/contexts/ComponentAdapter/useComponentContext'

/** @internal */
export type CreateSignatoryInputs = z.infer<ReturnType<typeof generateCreateSignatorySchema>>

/** @internal */
export const CreateSignatoryForm = () => {
  const Components = useComponentContext()
  const { currentSignatory } = useCreateSignatory()
  const { t } = useTranslation('Company.AssignSignatory')
  const placeholderSSN = usePlaceholderSSN(currentSignatory?.hasSsn)
  const transformPhone = useMaskedTransform(commonMasks.phoneMask)

  return (
    <Flex flexDirection="column" gap={32}>
      <Flex flexDirection="column" gap={32} alignItems="stretch">
        <header>
          <Flex flexDirection="column" gap={4}>
            <Components.Heading as="h2">{t('signatoryDetails.title')}</Components.Heading>
            <Components.Text variant="supporting">
              {t('signatoryDetails.description')}
            </Components.Text>
          </Flex>
        </header>

        <Grid
          gridTemplateColumns={{
            base: '1fr',
            // eslint-disable-next-line @typescript-eslint/no-deprecated
            small: ['1fr', '1fr'],
          }}
          gap={20}
        >
          <TextInputField
            name="firstName"
            autoComplete="given-name"
            label={t('signatoryDetails.firstName')}
            isRequired
            errorMessage={t('validations.firstName')}
          />
          <TextInputField
            name="lastName"
            autoComplete="family-name"
            label={t('signatoryDetails.lastName')}
            isRequired
            errorMessage={t('validations.lastName')}
          />
          <TextInputField
            name="email"
            autoComplete="email"
            label={t('signatoryDetails.email')}
            isRequired
            errorMessage={t('validations.email')}
            isDisabled={Boolean(currentSignatory)}
          />
          <TitleSelect />
          <TextInputField
            name="phone"
            autoComplete="tel"
            label={t('signatoryDetails.phone')}
            isRequired
            errorMessage={t('validations.phone')}
            transform={transformPhone}
          />
          <TextInputField
            name="ssn"
            label={t('signatoryDetails.ssn')}
            errorMessage={t('validations.ssn', { ns: 'common' })}
            isRequired={!currentSignatory?.hasSsn}
            transform={normalizeSSN}
            placeholder={placeholderSSN}
          />
          <DatePickerField
            name="birthday"
            label={t('signatoryDetails.birthday')}
            errorMessage={t('validations.dob')}
            isRequired
          />
        </Grid>
      </Flex>

      <Flex flexDirection="column" gap={32} alignItems="stretch">
        <header>
          <Flex flexDirection="column" gap={4}>
            <Components.Heading as="h2">{t('address.title')}</Components.Heading>
            <Components.Text variant="supporting">{t('address.description')}</Components.Text>
          </Flex>
        </header>

        <Grid
          gridTemplateColumns={{
            base: '1fr',
            // eslint-disable-next-line @typescript-eslint/no-deprecated
            small: ['1fr', '1fr'],
          }}
          gap={20}
        >
          <TextInputField
            name="street1"
            autoComplete="address-line1"
            label={t('address.street1')}
            isRequired
            errorMessage={t('validations.address.street1')}
          />
          <TextInputField
            name="street2"
            autoComplete="address-line2"
            label={t('address.street2')}
          />
          <TextInputField
            name="city"
            autoComplete="address-level2"
            label={t('address.city')}
            isRequired
            errorMessage={t('validations.address.city')}
          />
          <SelectField
            name="state"
            options={STATES_ABBR.map((stateAbbr: (typeof STATES_ABBR)[number]) => ({
              label: t(`statesHash.${stateAbbr}`, { ns: 'common' }),
              value: stateAbbr,
            }))}
            label={t('address.state')}
            placeholder={t('address.statePlaceholder')}
            errorMessage={t('validations.address.state')}
            isRequired
          />
          <TextInputField
            name="zip"
            autoComplete="postal-code"
            label={t('address.zip')}
            isRequired
            errorMessage={t('validations.address.zip')}
          />
        </Grid>
      </Flex>
    </Flex>
  )
}
