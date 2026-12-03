import { state } from 'robot3'
import type { ComponentType } from 'react'
import {
  CompensationEditFormContextual,
  CompensationAddJobFormContextual,
  CompensationAddAnotherJobFormContextual,
  CompensationHistoryContextual,
} from '../CompensationComponents'
import type { MachineTransition } from '@/types/Helpers'

/**
 * The block {@link CompensationFlow} opens on.
 *
 * @public
 */
export type CompensationFlowBlock = 'edit' | 'addJob' | 'addAnotherJob' | 'history'

/** @internal */
export const compensationFlowBlockComponents: Record<CompensationFlowBlock, ComponentType> = {
  edit: CompensationEditFormContextual,
  addJob: CompensationAddJobFormContextual,
  addAnotherJob: CompensationAddAnotherJobFormContextual,
  history: CompensationHistoryContextual,
}

/** @internal */
export const compensationFlowStateMachine = {
  edit: state<MachineTransition>(),
  addJob: state<MachineTransition>(),
  addAnotherJob: state<MachineTransition>(),
  history: state<MachineTransition>(),
}
