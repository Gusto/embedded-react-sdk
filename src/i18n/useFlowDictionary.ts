import { useTranslation } from 'react-i18next'
import type { i18n } from 'i18next'
import type { GlobalResourceDictionary, SupportedLanguages } from '@/types/Helpers'

/**
 * Merges a dictionary keyed by language, then namespace, into an i18next instance. Partner
 * keys overwrite the SDK defaults; keys the partner leaves out keep their default text.
 *
 * @param i18nInstance - The i18next instance to write into.
 * @param dictionary - The partner-supplied overrides, if any.
 * @internal
 */
export const addGlobalResourceDictionary = (
  i18nInstance: i18n,
  dictionary?: GlobalResourceDictionary | null,
) => {
  if (!dictionary) return
  for (const [lang, namespaces] of Object.entries<GlobalResourceDictionary[SupportedLanguages]>(
    dictionary,
  )) {
    for (const [ns, resource] of Object.entries(namespaces)) {
      i18nInstance.addResourceBundle(lang, ns, resource, true, true)
    }
  }
}

/**
 * Applies a flow's `dictionary` prop. A flow renders many blocks, so its dictionary is keyed by
 * namespace, the same shape `GustoProvider` accepts.
 *
 * @param dictionary - The flow's `dictionary` prop.
 * @internal
 */
export const useFlowDictionary = (dictionary?: GlobalResourceDictionary | null) => {
  const { i18n: i18nInstance } = useTranslation()
  addGlobalResourceDictionary(i18nInstance, dictionary)
}
