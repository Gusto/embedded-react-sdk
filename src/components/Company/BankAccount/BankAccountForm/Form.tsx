import { useTranslation } from 'react-i18next'
import { Flex, TextInputField } from '@/components/Common'

/** @internal */
export function Form() {
  const { t } = useTranslation('Company.BankAccount')

  return (
    <Flex flexDirection="column" gap={20}>
      <TextInputField
        name="routingNumber"
        isRequired
        label={t('form.routingNumberLabel')}
        description={t('form.routingNumberDescription')}
      />
      <TextInputField name="accountNumber" label={t('form.accountNumberLabel')} isRequired />
    </Flex>
  )
}
