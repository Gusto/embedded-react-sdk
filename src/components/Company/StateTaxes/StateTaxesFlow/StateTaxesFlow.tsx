import { useState } from 'react'
import { createStateTaxesMachine } from '../shared/stateTaxesMachine'
import { StateTaxesFlowListContextual, type StateTaxesFlowProps } from './StateTaxesFlowComponents'
import { Flow } from '@/components/Flow/Flow'
import { translateEvents } from '@/components/Company/shared/translateEvents'
import { useUnstableFeature } from '@/contexts/UnstableFeaturesProvider/useUnstableFeature'
import { useComponentDictionary } from '@/i18n/I18n'
import { componentEvents } from '@/shared/constants'

/**
 * Hub for reviewing a company's state tax setup and scheduling upcoming tax rate changes.
 *
 * @remarks
 * Requires the `companySettingsDashboard` flag in {@link UnstableFeatures}. Starts on the list of
 * states the company has tax requirements in. From each state's actions menu the user either
 * edits that state's requirements or opens its tax rate history, where current, scheduled and
 * past rates are listed and a new rate can be scheduled for one of the effective dates the state
 * accepts. Both return to the list.
 *
 * Unlike `CompanyOnboarding.StateTaxes`, the list has no Continue button and no self-onboarding
 * warning: it is a resting screen with no next step, so the surface hosting the flow supplies the
 * way out. `CompanyManagement.DashboardFlow` does this with its "Back to company settings"
 * header. A company often updates several states, or schedules several rates, in one visit, so
 * a save keeps the flow open.
 *
 * A scheduled rate cannot be cancelled: the tax requirements API has no operation for removing a
 * future-dated requirement set.
 *
 * Pair it with {@link StateTaxesCard}, which raises
 * `company/management/stateTaxes/editRequested` to ask for it.
 *
 * Events emitted by the blocks bubble up through the single `onEvent` handler.
 *
 * @events
 * | Event | Description | Data |
 * | ----- | ----------- | ---- |
 * | `company/stateTaxes/edit` | A state was chosen for editing; its requirements form opens | `{ state: string }` |
 * | `company/stateTaxes/manageRates` | A state's tax rate history was chosen; it opens | `{ state: string }` |
 * | `company/stateTaxes/updated` | A state's requirements were saved; the list returns. The API returns no body for this update, so the payload echoes what was saved | `{ state: string, requirementSets: { state: string, key: string, effectiveFrom?: string | null, requirements: { key: string, value: string }[] }[] }` |
 * | `company/stateTaxes/rateScheduled` | A future-dated tax rate was scheduled; the rate history stays open | The scheduled requirement set |
 * | `company/management/stateTaxes/updated` | A state was saved or a rate scheduled, raised alongside the two events above | The same payload |
 * | `cancel` | The requirements form or the rate history was left; the list returns | — |
 *
 * @components
 * - {@link StateTaxesList}
 * - {@link StateTaxesForm}
 * - {@link TaxRateManagement}
 *
 * @param props - See {@link StateTaxesFlowProps}.
 * @returns The state taxes hub.
 * @alpha
 *
 * @example
 * ```tsx title="App.tsx"
 * import { CompanyManagement, GustoProvider } from '@gusto/embedded-react-sdk'
 *
 * function MyApp() {
 *   return (
 *     <GustoProvider
 *       config={{ baseUrl: '/api/gusto/' }}
 *       unstableFeatures={{ companySettingsDashboard: true }}
 *     >
 *       <CompanyManagement.StateTaxesFlow
 *         companyId="a007e1ab-3595-43c2-ab4b-af7a5af2e365"
 *         onEvent={() => {}}
 *       />
 *     </GustoProvider>
 *   )
 * }
 * ```
 */
export const StateTaxesFlow = ({ companyId, onEvent, dictionary }: StateTaxesFlowProps) => {
  useUnstableFeature('companySettingsDashboard', { throwIfDisabled: true })
  useComponentDictionary('Company.StateTaxes', dictionary)

  // Remount and reset all state if companyId ever changes.
  return <StateTaxesFlowMachine key={companyId} companyId={companyId} onEvent={onEvent} />
}

function StateTaxesFlowMachine({
  companyId,
  onEvent,
}: Pick<StateTaxesFlowProps, 'companyId' | 'onEvent'>) {
  // Built once via a lazy useState initializer. `useMemo` is a performance hint React is free to
  // discard, and a new machine reference makes `useMachine` tear down the interpreter and restart
  // from the initial state, which would silently drop the user back to the list.
  const [stateTaxesFlow] = useState(() =>
    createStateTaxesMachine(StateTaxesFlowListContextual, { companyId }),
  )

  return (
    <Flow
      machine={stateTaxesFlow}
      onEvent={translateEvents(onEvent, {
        [componentEvents.COMPANY_STATE_TAX_UPDATED]:
          componentEvents.COMPANY_MANAGEMENT_STATE_TAXES_UPDATED,
        [componentEvents.COMPANY_STATE_TAX_RATE_SCHEDULED]:
          componentEvents.COMPANY_MANAGEMENT_STATE_TAXES_UPDATED,
      })}
    />
  )
}
