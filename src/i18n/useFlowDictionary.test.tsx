import { describe, expect, it } from 'vitest'
import { renderHook } from '@testing-library/react'
import i18next from 'i18next'
import { I18nextProvider, initReactI18next } from 'react-i18next'
import type { ReactNode } from 'react'
import { useFlowDictionary } from './useFlowDictionary'

const createI18n = () => {
  const instance = i18next.createInstance()
  void instance.use(initReactI18next).init({
    lng: 'en',
    resources: {
      en: {
        'Company.Industry': { submitCta: 'Save industry', title: 'Industry' },
      },
    },
  })
  return instance
}

const renderWithI18n = (instance: ReturnType<typeof createI18n>, callback: () => void) =>
  renderHook(callback, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <I18nextProvider i18n={instance}>{children}</I18nextProvider>
    ),
  })

describe('useFlowDictionary', () => {
  it('applies overrides for every namespace in the dictionary', () => {
    const instance = createI18n()

    renderWithI18n(instance, () => {
      useFlowDictionary({
        en: {
          'Company.Industry': { submitCta: 'Confirm industry' },
          'Company.Management.Industry': { card: { title: 'Sector' } },
        },
      })
    })

    expect(instance.t('submitCta', { ns: 'Company.Industry' })).toBe('Confirm industry')
    expect(instance.t('card.title', { ns: 'Company.Management.Industry' })).toBe('Sector')
  })

  it('keeps the default text for keys the dictionary leaves out', () => {
    const instance = createI18n()

    renderWithI18n(instance, () => {
      useFlowDictionary({ en: { 'Company.Industry': { submitCta: 'Confirm industry' } } })
    })

    expect(instance.t('title', { ns: 'Company.Industry' })).toBe('Industry')
  })
})
