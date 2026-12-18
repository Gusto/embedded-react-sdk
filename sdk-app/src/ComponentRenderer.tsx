import {
  Suspense,
  useState,
  useCallback,
  useEffect,
  useMemo,
  Component,
  type ReactNode,
} from 'react'
import { useParams } from 'react-router-dom'
import { findComponent, CATEGORIES } from './registry'
import { resolveDefaults } from './component-defaults'
import { useResolvedTheme } from './useThemeModeContext'
import { useLanguageModeContext } from './LanguageModeContext'
import { darkTheme } from './darkTheme'
import { useThemeEditor } from './ThemePanel/ThemeEditorContext'
import { useDesignSystem } from './ThemePanel/DesignSystemContext'
import { useUnstableFeaturesPanel } from './UnstableFeaturesPanelContext'
import { useFeaturesPanel } from './FeaturesPanelContext'
import { useInternalSettingsPanel } from './InternalSettingsPanelContext'
import { nativeComponents } from './ThemePanel/adapters/nativeAdapter'
import type { EntityIds } from './useEntities'
import styles from './ComponentRenderer.module.scss'
import { useCurrentComponentRegistry } from './useCurrentComponent'
import { GustoProvider } from '@/contexts'
import type { ObservabilityHook } from '@/types/observability'

const observability: ObservabilityHook = {
  onError: error => {
    // eslint-disable-next-line no-console
    console.error('[sdk-app observability] onError', error)
  },
  onMetric: metric => {
    // eslint-disable-next-line no-console
    console.debug('[sdk-app observability] onMetric', metric)
  },
}

interface ComponentRendererProps {
  entities: EntityIds
  chromeHidden?: boolean
}

interface EventLogEntry {
  timestamp: string
  event: unknown
}

interface ErrorBoundaryProps {
  children: ReactNode
  onReset: () => void
}

interface ErrorBoundaryState {
  error: Error | null
}

interface ValidationIssue {
  path: string
  message: string
}

const CATEGORY_LABELS: Record<string, string> = {
  InformationRequests: 'Info Requests',
  EmployeeManagement: 'Employee Management',
  EmployeeOnboarding: 'Employee Onboarding',
}

function formatCategoryLabel(category: string): string {
  return CATEGORY_LABELS[category] ?? category
}

function parseValidationError(error: Error): ValidationIssue[] | null {
  const cause = (error as { cause?: { issues?: { path?: string[]; message?: string }[] } }).cause
  if (cause?.issues) {
    return cause.issues.map(issue => ({
      path: issue.path?.join('.') || 'unknown',
      message: issue.message || 'Required',
    }))
  }

  const message = error.message
  if (!message.includes('validation failed') && !message.includes('invalid_type')) return null

  try {
    const match = message.match(/\[[\s\S]*\]/)
    if (match) {
      const issues = JSON.parse(match[0])
      if (Array.isArray(issues)) {
        return issues.map((issue: { path?: string[]; message?: string }) => ({
          path: issue.path?.join('.') || 'unknown',
          message: issue.message || 'Required',
        }))
      }
    }
  } catch {
    // Not parseable, fall through
  }
  return null
}

class ComponentErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  handleReset = () => {
    this.setState({ error: null })
    this.props.onReset()
  }

  render() {
    if (this.state.error) {
      const validationIssues = parseValidationError(this.state.error)

      if (validationIssues) {
        return (
          <div className={styles.contentBody}>
            <div className={styles.warningCard}>
              <strong>Missing required props</strong>
              <p>
                This component requires additional props that aren&apos;t set. These may need to be
                provided manually via the Settings panel or are only available in specific contexts.
              </p>
              <div className={styles.warningTags}>
                {validationIssues.map((issue, i) => (
                  <span key={i} className={styles.warningTag}>
                    {issue.path}
                  </span>
                ))}
              </div>
              <div className={styles.warningActions}>
                <button onClick={this.handleReset} type="button" className={styles.retryBtn}>
                  Try again
                </button>
              </div>
            </div>
          </div>
        )
      }

      return (
        <div className={styles.contentError}>
          <div className={styles.contentErrorMessage}>
            <strong>Error</strong>
            <pre>{this.state.error.message}</pre>
          </div>
          <button onClick={this.handleReset} type="button">
            Try again
          </button>
        </div>
      )
    }
    return this.props.children
  }
}

export function ComponentRenderer({ entities, chromeHidden = false }: ComponentRendererProps) {
  const { category, component: componentName } = useParams<{
    category: string
    component: string
  }>()
  const resolvedTheme = useResolvedTheme()
  const { lng, locale } = useLanguageModeContext()
  const { themeOverrides } = useThemeEditor()
  const { designSystem } = useDesignSystem()
  const resolvedComponents = designSystem === 'native' ? nativeComponents : undefined
  const { unstableFeatures } = useUnstableFeaturesPanel()
  const { features } = useFeaturesPanel()
  const { internalSettings } = useInternalSettingsPanel()
  const resolvedSDKTheme = useMemo(() => {
    const base = resolvedTheme === 'dark' ? darkTheme : undefined
    const hasOverrides = Object.keys(themeOverrides).length > 0
    if (!base && !hasOverrides) return undefined
    return { ...base, ...themeOverrides }
  }, [resolvedTheme, themeOverrides])
  const { register, unregister } = useCurrentComponentRegistry()
  const [events, setEvents] = useState<EventLogEntry[]>([])
  const [eventsOpen, setEventsOpen] = useState(false)
  const [resetKey, setResetKey] = useState(0)

  const handleEvent = useCallback((...args: unknown[]) => {
    const entry: EventLogEntry = {
      timestamp: new Date().toLocaleTimeString(),
      event: args.length === 1 ? args[0] : args,
    }
    setEvents(prev => [entry, ...prev].slice(0, 100))
  }, [])

  const matchedCategory = category
    ? CATEGORIES.find(c => c.toLowerCase() === category.toLowerCase())
    : undefined
  const entry =
    matchedCategory && componentName ? findComponent(matchedCategory, componentName) : undefined

  useEffect(() => {
    if (entry) register({ entry, entities })
    else unregister()
    return () => {
      unregister()
    }
  }, [entry, entities, register, unregister])

  if (!category || !componentName) {
    return (
      <div className={styles.contentBody}>
        <p className={styles.contentHint}>Select a component from the sidebar.</p>
      </div>
    )
  }

  if (!entry) {
    return (
      <div className={styles.contentBody}>
        <div className={styles.contentError}>
          <div className={styles.contentErrorMessage}>
            Component not found: {category}/{componentName}
          </div>
        </div>
      </div>
    )
  }

  const SdkComponent = entry.component
  const displayCategory = formatCategoryLabel(entry.category)

  const registryKey = `${entry.category}.${entry.name}`
  const defaults = resolveDefaults(registryKey)

  const componentProps: Record<string, unknown> = {
    onEvent: handleEvent,
    ...defaults,
  }

  const missingIds: string[] = []
  for (const requiredId of entry.requiredEntityIds) {
    const entityValue = entities[requiredId as keyof EntityIds]
    if (entityValue) {
      componentProps[requiredId] = entityValue
    } else {
      missingIds.push(requiredId)
    }
  }

  for (const prop of entry.additionalRequiredProps) {
    if (!(prop in componentProps)) {
      const entityValue = entities[prop as keyof EntityIds]
      if (entityValue) {
        componentProps[prop] = entityValue
      }
    }
  }

  const missingAdditionalProps = entry.additionalRequiredProps.filter(
    prop =>
      !(prop in componentProps) ||
      componentProps[prop] === undefined ||
      componentProps[prop] === '',
  )

  const providerKey = `${category}/${componentName}/${entry.requiredEntityIds.map(id => entities[id as keyof EntityIds] || '').join('/')}/${resetKey}/${JSON.stringify(unstableFeatures)}`

  return (
    <>
      {!chromeHidden && (
        <div className={styles.contentHeader}>
          {displayCategory} &rsaquo; <span>{entry.name}</span>
        </div>
      )}
      {missingIds.length > 0 || missingAdditionalProps.length > 0 ? (
        <div className={styles.componentContainer}>
          <div className={styles.contentBody}>
            <div className={styles.warningCard}>
              <strong>
                {missingIds.length > 0 ? 'Missing required IDs' : 'Missing required props'}
              </strong>
              {missingIds.length > 0 && (
                <>
                  <div className={styles.warningTags}>
                    {missingIds.map(id => (
                      <span key={id} className={styles.warningTag}>
                        {id}
                      </span>
                    ))}
                  </div>
                  <div className={styles.warningDescription}>
                    Set these IDs in <strong>Settings</strong> (top right) or run{' '}
                    <code>npm run sdk-app:setup --env=demo</code>
                  </div>
                </>
              )}
              {missingAdditionalProps.length > 0 && (
                <div className={styles.warningDescription}>
                  <div>
                    This component requires props that are not auto-provisioned. It typically needs
                    context from a parent flow (e.g. a form ID selected in a previous step).
                  </div>
                  <div className={styles.warningTags}>
                    {missingAdditionalProps.map(prop => (
                      <span key={prop} className={`${styles.warningTag} ${styles.warningTagAlt}`}>
                        {prop}
                      </span>
                    ))}
                  </div>
                  <div className={styles.warningHint}>
                    Try the parent flow component instead, or pass these props manually if testing.
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className={styles.componentContainer}>
          <div className={styles.contentBody}>
            <ComponentErrorBoundary
              key={providerKey}
              onReset={() => {
                setResetKey(k => k + 1)
              }}
            >
              <GustoProvider
                config={{ baseUrl: `${window.location.origin}/api/`, observability }}
                theme={resolvedSDKTheme}
                components={resolvedComponents}
                features={features}
                unstableFeatures={unstableFeatures}
                internalSettings={internalSettings}
                lng={lng}
                locale={locale}
                key={providerKey}
              >
                <Suspense fallback={<div className={styles.contentLoading}>Loading...</div>}>
                  <SdkComponent {...componentProps} />
                </Suspense>
              </GustoProvider>
            </ComponentErrorBoundary>
          </div>
        </div>
      )}
      {!chromeHidden && (
        <div className={styles.eventsLog}>
          <div className={styles.eventsLogHeader}>
            <span>Events Log ({events.length})</span>
            <button
              className={styles.eventsLogToggle}
              onClick={() => {
                setEventsOpen(o => !o)
              }}
              type="button"
            >
              {eventsOpen ? 'Collapse' : 'Expand'}
            </button>
          </div>
          {eventsOpen &&
            (events.length > 0 ? (
              <div className={styles.eventsLogEntries}>
                {events.map((entry, i) => (
                  <div key={i} className={styles.eventsLogEntry}>
                    <span className={styles.eventsLogTimestamp}>[{entry.timestamp}]</span>{' '}
                    {typeof entry.event === 'object'
                      ? JSON.stringify(entry.event, null, 2)
                      : JSON.stringify(entry.event)}
                  </div>
                ))}
              </div>
            ) : (
              <div className={styles.eventsLogEmpty}>
                No events yet. Interact with the component above.
              </div>
            ))}
        </div>
      )}
    </>
  )
}
