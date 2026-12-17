import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useTaxRequirementsGetSuspense } from '@gusto/embedded-api/react-query/taxRequirementsGet'
import { useTaxRequirementsUpdateStateMutation } from '@gusto/embedded-api/react-query/taxRequirementsUpdateState'
import { TaxRateHistorySection } from './TaxRateHistorySection'
import { AddRateAction } from './AddRateAction'
import { TaxRateManagementProvider, type TaxRateKeyGroup } from './context'
import type { BaseComponentInterface } from '@/components/Base/Base'
import { BaseComponent } from '@/components/Base/Base'
import { useI18n } from '@/i18n/I18n'
import { DetailViewLayout, EmptyData, Flex } from '@/components/Common'
import { componentEvents, type STATES_ABBR } from '@/shared/constants'
import { useBase } from '@/components/Base'
import { useComponentContext } from '@/contexts/ComponentAdapter/useComponentContext'
import { useDateFormatter } from '@/hooks/useDateFormatter'

/**
 * Props for {@link TaxRateManagement}.
 *
 * @public
 */
export interface TaxRateManagementProps extends BaseComponentInterface<'Company.StateTaxes'> {
  /** The associated company identifier. */
  companyId: string
  /** Two-letter code of the state whose tax rate history is managed. */
  state: string
  /**
   * Hides the view's own back button, for a surface that supplies its own way back. `CANCEL` is
   * not raised while it is hidden.
   */
  hideBackButton?: boolean
}

/**
 * Standalone view of a company's effective-dated state tax rate history, with the ability to
 * schedule a new future-dated rate.
 *
 * @remarks
 * Lower-level building block used by both the onboarding and management `StateTaxes` flows for
 * their "manage tax rates" view, exported as `CompanyOnboarding.TaxRateManagement` and
 * `CompanyManagement.TaxRateManagement`. Only effective-dated requirement keys (e.g. tax rates,
 * deposit schedules) are shown — non-dated sections like registration numbers have no
 * history/scheduling story and are edited via {@link StateTaxesForm} instead.
 *
 * A scheduled rate cannot be cancelled from this view: the tax requirements API has no operation
 * for removing a future-dated requirement set.
 *
 * @events
 * | Event | Description | Data |
 * | ----- | ----------- | ---- |
 * | `company/stateTaxes/rateScheduled` | A new effective-dated rate was saved. The API returns no body for this update, so the payload echoes what was saved | `{ state: string, key: string, effectiveFrom: string, requirements: { key: string, value: string }[] }` |
 * | `CANCEL` | The user navigated back to the state tax list. Not raised when `hideBackButton` is set | — |
 *
 * @param props - {@link TaxRateManagementProps}
 * @returns The rendered tax rate history/scheduling view.
 * @public
 *
 * @example
 * ```tsx
 * import { CompanyOnboarding } from '@gusto/embedded-react-sdk'
 *
 * function MyComponent() {
 *   return (
 *     <CompanyOnboarding.TaxRateManagement
 *       companyId="a007e1ab-3595-43c2-ab4b-af7a5af2e365"
 *       state="CA"
 *       onEvent={() => {}}
 *     />
 *   )
 * }
 * ```
 */
export function TaxRateManagement(props: TaxRateManagementProps) {
  return (
    <BaseComponent {...props}>
      <Root {...props}>{props.children}</Root>
    </BaseComponent>
  )
}

function Root({ companyId, state, className, children, hideBackButton }: TaxRateManagementProps) {
  useI18n('Company.StateTaxes')
  const { t } = useTranslation('Company.StateTaxes', { keyPrefix: 'manageRates' })
  const { t: statesHash } = useTranslation('common', { keyPrefix: 'statesHash' })
  const { onEvent, baseSubmitHandler } = useBase()
  const Components = useComponentContext()
  const dateFormatter = useDateFormatter()
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  const { data: currentData } = useTaxRequirementsGetSuspense({ companyUuid: companyId, state })
  const { data: schedulingData } = useTaxRequirementsGetSuspense({
    companyUuid: companyId,
    state,
    scheduling: true,
  })

  const { mutateAsync: updateStateTax, isPending: isPendingUpdate } =
    useTaxRequirementsUpdateStateMutation()

  const groups = useMemo<TaxRateKeyGroup[]>(() => {
    const byKey = new Map<string, TaxRateKeyGroup>()

    currentData.taxRequirementsState?.requirementSets?.forEach(set => {
      if (!set.key || typeof set.effectiveFrom !== 'string') return
      const group = byKey.get(set.key) ?? {
        key: set.key,
        label: set.label,
        sets: [],
        candidateSets: [],
      }
      group.sets.push(set)
      byKey.set(set.key, group)
    })

    schedulingData.taxRequirementsState?.requirementSets?.forEach(set => {
      if (!set.key || typeof set.effectiveFrom !== 'string') return
      const group = byKey.get(set.key)
      if (!group) return
      group.candidateSets.push(set)
    })

    return Array.from(byKey.values())
  }, [currentData, schedulingData])

  const handleCancel = () => {
    onEvent(componentEvents.CANCEL)
  }

  const handleAddRate = async (
    key: string,
    effectiveFrom: string,
    requirements: { key: string; value: string }[],
  ): Promise<boolean> => {
    const result = { succeeded: false }
    setSuccessMessage(null)
    await baseSubmitHandler({ key, effectiveFrom, requirements }, async payload => {
      await updateStateTax({
        request: {
          companyUuid: companyId,
          state,
          requestBody: {
            requirementSets: [
              {
                state,
                key: payload.key,
                effectiveFrom: payload.effectiveFrom,
                requirements: payload.requirements,
              },
            ],
          },
        },
      })
      result.succeeded = true
      onEvent(componentEvents.COMPANY_STATE_TAX_RATE_SCHEDULED, { state, ...payload })
    })
    if (result.succeeded) {
      setSuccessMessage(
        t('rateScheduledSuccess', { date: dateFormatter.formatLongWithYear(effectiveFrom) }),
      )
    }
    return result.succeeded
  }

  const singleGroup = groups.length === 1 ? groups[0] : undefined

  const backNavigation: { onBack: () => void; backLabel: string } | Record<string, never> =
    hideBackButton ? {} : { onBack: handleCancel, backLabel: t('backCta') }

  return (
    <TaxRateManagementProvider
      value={{ state, groups, isPendingUpdate, handleCancel, handleAddRate }}
    >
      <Flex flexDirection="column" gap={16} alignItems="stretch">
        {successMessage && (
          <Components.Alert
            status="success"
            label={successMessage}
            onDismiss={() => {
              setSuccessMessage(null)
            }}
          />
        )}
        <DetailViewLayout
          className={className}
          title={t('title', { state: statesHash(state as (typeof STATES_ABBR)[number]) })}
          subtitle={t('subtitle')}
          {...backNavigation}
          actions={singleGroup && <AddRateAction state={state} group={singleGroup} />}
        >
          <Flex flexDirection="column" gap={32} alignItems="stretch">
            {children ??
              (groups.length === 0 ? (
                <EmptyData title={t('noRatesTitle')} description={t('noRatesDescription')} />
              ) : (
                groups.map(group => (
                  <TaxRateHistorySection
                    key={group.key}
                    group={group}
                    showHeader={groups.length > 1}
                  />
                ))
              ))}
          </Flex>
        </DetailViewLayout>
      </Flex>
    </TaxRateManagementProvider>
  )
}
