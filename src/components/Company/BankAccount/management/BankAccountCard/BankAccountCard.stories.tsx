import { fn } from 'storybook/test'
import { BankAccountCard } from './BankAccountCard'
import { BaseComponent } from '@/components/Base'
import { UnstableFeaturesProvider } from '@/contexts/UnstableFeaturesProvider/UnstableFeaturesProvider'

export default {
  title: 'Domain/CompanyManagement/BankAccount/BankAccountCard',
  decorators: [
    (Story: React.ComponentType) => (
      <UnstableFeaturesProvider value={{ companySettingsDashboard: true }}>
        <BaseComponent onEvent={fn().mockName('onEvent')}>
          <Story />
        </BaseComponent>
      </UnstableFeaturesProvider>
    ),
  ],
}

const onEvent = fn().mockName('onEvent')

export const Default = () => <BankAccountCard companyId="company-123" onEvent={onEvent} />
