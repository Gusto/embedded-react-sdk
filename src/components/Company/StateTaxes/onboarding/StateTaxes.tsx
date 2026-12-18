import { useState } from 'react'
import { createStateTaxesMachine } from '../shared/stateTaxesMachine'
import { StateTaxesListContextual } from '../shared/stateTaxesComponents'
import { Flow } from '@/components/Flow/Flow'
import type { BaseComponentInterface } from '@/components/Base'
import { useComponentDictionary } from '@/i18n/I18n'

/**
 * Props for the {@link StateTaxes} flow.
 *
 * @public
 */
export interface StateTaxesProps extends BaseComponentInterface<'Company.StateTaxes'> {
  /** UUID of the company whose state taxes are being managed. */
  companyId: string
  /**
   * Controls visibility of the Continue button below the state tax list.
   *
   * When `false`, hides the Continue button. Use this when the flow is embedded
   * as one step inside a larger flow that provides its own navigation.
   *
   * @defaultValue `true`
   */
  showContinueButton?: boolean
}

/**
 * Orchestrated flow for managing a company's state tax setup.
 *
 * @remarks
 * Switches internally between a list of states with tax requirements and a per-state edit form.
 * For finer-grained control over navigation, use the standalone {@link StateTaxesList} and
 * {@link StateTaxesForm} building blocks directly.
 *
 * @events
 * | Event | Description | Data |
 * | ----- | ----------- | ---- |
 * | `company/stateTaxes/edit` | A state row was selected for editing | `{ state: string }` |
 * | `company/stateTaxes/manageRates` | A state row's tax rate history/scheduling view was opened | `{ state: string }` |
 * | `company/stateTaxes/updated` | State tax requirements were saved. The API returns no body for this update, so the payload echoes what was saved | `{ state: string, requirementSets: { state: string, key: string, effectiveFrom?: string | null, requirements: { key: string, value: string }[] }[] }` |
 * | `company/stateTaxes/rateScheduled` | A new effective-dated tax rate was saved from the tax rate history view | `{ state: string, key: string, effectiveFrom: string, requirements: { key: string, value: string }[] }` |
 * | `company/stateTaxes/done` | The list view was completed | — |
 * | `CANCEL` | Editing or rate management was cancelled and the list was shown again | — |
 *
 * @feature employeeSelfOnboarding
 * @featureOn employeeSelfOnboarding Shows the warning that self-onboarding employees can change the company's state tax requirements.
 * @featureOff employeeSelfOnboarding Hides that warning.
 *
 * @param props - {@link StateTaxesProps}
 * @returns The rendered state taxes flow.
 * @public
 */
export function StateTaxes({ showContinueButton = true, dictionary, ...props }: StateTaxesProps) {
  useComponentDictionary('Company.StateTaxes', dictionary)

  return (
    <StateTaxesMachine
      key={`${props.companyId}:${String(showContinueButton)}`}
      showContinueButton={showContinueButton}
      {...props}
    />
  )
}

function StateTaxesMachine({
  companyId,
  showContinueButton,
  onEvent,
}: Omit<StateTaxesProps, 'dictionary'>) {
  const [manageStateTaxes] = useState(() =>
    createStateTaxesMachine(StateTaxesListContextual, { companyId, showContinueButton }),
  )
  return <Flow machine={manageStateTaxes} onEvent={onEvent} />
}
