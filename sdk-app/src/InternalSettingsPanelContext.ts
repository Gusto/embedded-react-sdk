import { createContext, useContext, useState } from 'react'
import { INTERNAL_SETTINGS_VALUES } from './generated-registry-data'
import type { InternalSettings } from '@/contexts/InternalSettingsProvider/useInternalSetting'

export const INTERNAL_SETTING_KEYS = Object.keys(
  INTERNAL_SETTINGS_VALUES,
) as (keyof InternalSettings)[]

export interface InternalSettingsPanelContextValue {
  internalSettings: InternalSettings
  setInternalSetting: (key: keyof InternalSettings, enabled: boolean) => void
}

export const InternalSettingsPanelContext = createContext<InternalSettingsPanelContextValue>({
  internalSettings: {},
  setInternalSetting: () => {},
})

export const useInternalSettingsPanel = () => useContext(InternalSettingsPanelContext)

export function useInternalSettingsPanelState(): InternalSettingsPanelContextValue {
  const [internalSettings, setInternalSettings] =
    useState<InternalSettings>(INTERNAL_SETTINGS_VALUES)

  const setInternalSetting = (key: keyof InternalSettings, enabled: boolean) => {
    setInternalSettings(prev => ({ ...prev, [key]: enabled }))
  }

  return { internalSettings, setInternalSetting }
}
