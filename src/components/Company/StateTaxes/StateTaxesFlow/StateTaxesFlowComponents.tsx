import { useTranslation } from 'react-i18next'
import { StateTaxesList } from '../StateTaxesList/StateTaxesList'
import type { StateTaxesContextInterface } from '../shared/stateTaxesComponents'
import { Flex } from '@/components/Common'
import { useFlow } from '@/components/Flow/useFlow'
import type { BaseComponentInterface } from '@/components/Base'
import { useComponentContext } from '@/contexts/ComponentAdapter/useComponentContext'
import { ensureRequired } from '@/helpers/ensureRequired'
import { useI18n } from '@/i18n'
import type { GlobalResourceDictionary } from '@/types/Helpers'

/**
 * Props for {@link StateTaxesFlow}.
 *
 * @public
 */
export interface StateTaxesFlowProps extends Pick<
  BaseComponentInterface<'Company.StateTaxes'>,
  'onEvent'
> {
  /** Identifier of the company whose state taxes are managed. */
  companyId: string
  /**
   * Overrides for the text in this flow, keyed by language and then namespace. Takes the same
   * shape as the `GustoProvider` `dictionary`, so it can reach any screen the flow renders. Every
   * language key is optional; a language left out keeps the SDK's default text.
   */
  dictionary?: Partial<GlobalResourceDictionary>
}

/**
 * The state list as a resting screen.
 *
 * @remarks
 * The onboarding list is one step of a larger setup flow, so it carries a Continue button and a
 * standing warning that self-onboarding employees can reopen setup. Here there is nothing to
 * continue to, and a state that needs setup again already shows it in its status badge, so both
 * are dropped and the list sits under a heading of its own.
 *
 * The heading belongs to the management surface, so it lives in that namespace rather than
 * sharing `Company.StateTaxes` with the onboarding list. `useComponentDictionary` merges into a
 * process-wide i18next instance, so a shared namespace would let a partner's onboarding copy
 * override retune this heading too.
 *
 * @internal
 */
export function StateTaxesFlowListContextual() {
  const { companyId, onEvent } = useFlow<StateTaxesContextInterface>()
  useI18n('Company.Management.StateTaxes')
  const { t } = useTranslation('Company.Management.StateTaxes', { keyPrefix: 'manage' })
  const Components = useComponentContext()

  return (
    <Flex flexDirection="column" gap={24} alignItems="stretch">
      <Flex flexDirection="column" gap={4}>
        <Components.Heading as="h2">{t('title')}</Components.Heading>
        <Components.Text>{t('description')}</Components.Text>
      </Flex>
      <StateTaxesList
        companyId={ensureRequired(companyId)}
        onEvent={onEvent}
        showContinueButton={false}
      />
    </Flex>
  )
}
