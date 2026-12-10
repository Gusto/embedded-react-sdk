import { useTaxRequirementsGetAllSuspense } from '@gusto/embedded-api/react-query/taxRequirementsGetAll'
import { Head } from './Head'
import { StateTaxesListProvider } from './context'
import { Actions } from './Actions'
import { List } from './List'
import type { BaseComponentInterface } from '@/components/Base/Base'
import { BaseComponent } from '@/components/Base/Base'
import { useI18n } from '@/i18n/I18n'
import { Flex } from '@/components/Common/Flex/Flex'
import { componentEvents } from '@/shared/constants'
import { useBase } from '@/components/Base'

/**
 * Props for the {@link StateTaxesList} component.
 *
 * @public
 */
export interface StateTaxesListProps extends BaseComponentInterface<'Company.StateTaxes'> {
  /** The associated company identifier. */
  companyId: string
  /**
   * Controls visibility of the Continue button below the state tax list.
   *
   * When `false`, hides the Continue button. Use this when the list is embedded
   * as one step inside a larger flow that provides its own navigation.
   *
   * @defaultValue `true`
   */
  showContinueButton?: boolean
  /**
   * Controls visibility of the warning above the list that self-onboarding employees can change
   * the company's tax requirements.
   *
   * When `false`, hides the warning. Use this when the list is a resting screen rather than one
   * step in a setup flow. The warning is also hidden when the `employeeSelfOnboarding` flag in
   * {@link Features} is `false`.
   *
   * @defaultValue `true`
   */
  showSelfOnboardingWarning?: boolean
}

/**
 * Displays the list of state tax requirements for a company with their setup status.
 *
 * @remarks
 * Standalone building block used internally by the orchestrated `StateTaxes` component for its list view. Use this directly when you need full control over navigation between the list and form views.
 *
 * @events
 * | Event | Description | Data |
 * | ----- | ----------- | ---- |
 * | `company/stateTaxes/edit` | A user chose to edit requirements for a specific state | `{ state: string }` |
 * | `company/stateTaxes/manageRates` | A user chose to view rate history/scheduling for a specific state | `{ state: string }` |
 * | `company/stateTaxes/done` | The user chose to proceed to the next step | — |
 *
 * @param props - Component props including the `companyId` whose state tax requirements should be listed.
 * @returns The rendered state taxes list section.
 * @public
 */
export function StateTaxesList(props: StateTaxesListProps) {
  return (
    <BaseComponent {...props}>
      <Root {...props}>{props.children}</Root>
    </BaseComponent>
  )
}

function Root({
  className,
  children,
  companyId,
  showContinueButton = true,
  showSelfOnboardingWarning = true,
}: StateTaxesListProps) {
  useI18n('Company.StateTaxes')
  const { onEvent } = useBase()
  const { data } = useTaxRequirementsGetAllSuspense({ companyUuid: companyId })
  const stateTaxRequirements = data.taxRequirementStatesList!

  const handleContinue = () => {
    onEvent(componentEvents.COMPANY_STATE_TAX_DONE)
  }

  const handleChange = (state: string) => {
    onEvent(componentEvents.COMPANY_STATE_TAX_EDIT, { state })
  }

  const handleManageRates = (state: string) => {
    onEvent(componentEvents.COMPANY_STATE_TAX_MANAGE_RATES, { state })
  }

  return (
    <section className={className}>
      <StateTaxesListProvider
        value={{
          isPending: false,
          stateTaxRequirements,
          handleContinue,
          handleChange,
          handleManageRates,
        }}
      >
        <Flex flexDirection="column" gap={32}>
          {children ? (
            children
          ) : (
            <>
              {showSelfOnboardingWarning && <Head />}
              <List />
              {showContinueButton && <Actions />}
            </>
          )}
        </Flex>
      </StateTaxesListProvider>
    </section>
  )
}
