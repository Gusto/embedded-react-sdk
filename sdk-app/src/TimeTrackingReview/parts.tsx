import { useState, type ReactNode } from 'react'
import styles from './TimeTrackingReview.module.scss'
import { Flex } from '@/components/Common'
import PlusCircleSvg from '@/assets/icons/plus-circle.svg?react'
import type { AlertProps } from '@/components/Common/UI/Alert/AlertTypes'
import { useComponentContext } from '@/contexts/ComponentAdapter/useComponentContext'

/** An SDK Alert the user can close. It comes back if its label changes, e.g. a new count. */
export function Banner({ onDismiss, ...props }: AlertProps) {
  const Components = useComponentContext()
  const [dismissedLabel, setDismissedLabel] = useState<string | null>(null)
  if (dismissedLabel === props.label) return null
  return (
    <Components.Alert
      disableScrollIntoView
      {...props}
      className={props.className ? `${styles.banner} ${props.className}` : styles.banner}
      onDismiss={() => {
        setDismissedLabel(props.label)
        onDismiss?.()
      }}
    />
  )
}

/** A table’s heading with an optional action on the right, the way SDK list pages title a table. */
export function SectionHeader({ title, action }: { title: ReactNode; action?: ReactNode }) {
  const Components = useComponentContext()
  return (
    <div className={styles.sectionHeader}>
      <Components.Heading as="h2" styledAs="h4">
        {title}
      </Components.Heading>
      {action}
    </div>
  )
}

/** A rule between form sections. The form's own gap spaces it, so it sits evenly between them. */
export function FormDivider() {
  return <hr className={styles.formDivider} />
}

/** The SDK’s form error summary, shown at the top of a form after a failed save. Each error also shows on its field. */
export function FormErrorSummary({ errors, isShown }: { errors: string[]; isShown: boolean }) {
  const Components = useComponentContext()
  if (!isShown || errors.length === 0) return null
  return (
    <Banner
      status="error"
      label={
        errors.length === 1
          ? 'There was a problem with your submission'
          : 'There were multiple problems with your submission'
      }
    >
      <Components.UnorderedList
        items={errors.map(error => (
          <span key={error}>{error}</span>
        ))}
      />
    </Banner>
  )
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M4.5 10.5L8.5 14.5L15.5 6"
        style={{ stroke: 'var(--row-icon-color)' }}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function XIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M14.5 5.5L5.5 14.5M5.5 5.5L14.5 14.5"
        style={{ stroke: 'var(--row-icon-color)' }}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function CalendarIcon() {
  return (
    <svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true">
      <rect x="3" y="4.5" width="14" height="12.5" rx="2" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="M3 8.5H17M7 3V6M13 3V6"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  )
}

export function RetryIcon() {
  return (
    <svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true">
      <path
        d="M16 10a6 6 0 1 1-1.76-4.24M16 3.5v3h-3"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function ClockIcon() {
  return (
    <svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true">
      <circle cx="10" cy="10" r="7" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="M10 6v4l2.5 2.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function RepeatIcon() {
  return (
    <svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true">
      <path
        d="M4 9V8a3 3 0 0 1 3-3h9M13 2l3 3-3 3M16 11v1a3 3 0 0 1-3 3H4M7 18l-3-3 3-3"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function SendIcon() {
  return (
    <svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true">
      <path
        d="M17 3L9 11M17 3L12 17L9 11M17 3L3 8L9 11"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/** Puts an icon inside an SDK Select, which has no icon slot of its own. */
export function IconSelect({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <div className={styles.iconSelect}>
      <span className={styles.selectIcon}>{icon}</span>
      {children}
    </div>
  )
}

/** The SDK’s add icon (plus in a circle), as used by Add buttons across SDK screens. */
export function PlusIcon() {
  return <PlusCircleSvg aria-hidden />
}

export function ApproveIcon() {
  return (
    <span className={styles.approveIcon}>
      <CheckIcon />
    </span>
  )
}

export function UnapproveIcon() {
  return (
    <span className={styles.unapproveIcon}>
      <XIcon />
    </span>
  )
}

export function ApprovalActions({
  label,
  approveCount,
  unapproveCount,
  onApprove,
  onUnapprove,
}: {
  label: string
  approveCount: number
  unapproveCount: number
  onApprove: () => void
  onUnapprove: () => void
}) {
  const Components = useComponentContext()
  return (
    <div className={styles.approveReject}>
      <Components.Button
        variant="secondary"
        aria-label={`Unapprove ${label}`}
        isDisabled={unapproveCount === 0}
        onClick={onUnapprove}
        icon={<UnapproveIcon />}
      >
        Unapprove ({unapproveCount})
      </Components.Button>
      <Components.Button
        aria-label={`Approve ${label}`}
        isDisabled={approveCount === 0}
        onClick={onApprove}
        icon={<ApproveIcon />}
      >
        Approve ({approveCount})
      </Components.Button>
    </div>
  )
}

export interface Crumb {
  label: string
  onClick: () => void
}

export function Trail({ trail, current }: { trail: Crumb[]; current: string }) {
  const Components = useComponentContext()
  return (
    <div className={styles.trail}>
      <Components.Breadcrumbs
        breadcrumbs={[
          ...trail.map((crumb, index) => ({ id: String(index), label: crumb.label })),
          {
            id: 'current',
            label: <>{current}</>,
            isClickable: false,
          },
        ]}
        currentBreadcrumbId="current"
        onClick={id => {
          trail[Number(id)]?.onClick()
        }}
      />
    </div>
  )
}

export function SubPage({
  trail,
  current,
  title,
  description,
  actions,
  footer,
  narrow,
  children,
}: {
  trail: Crumb[]
  current: string
  title: ReactNode
  description?: ReactNode
  actions?: ReactNode
  footer?: ReactNode
  narrow?: boolean
  children: ReactNode
}) {
  const Components = useComponentContext()
  const width = narrow ? `${styles.subPageBody} ${styles.formPage}` : styles.subPageBody
  return (
    <Flex flexDirection="column" gap={16}>
      <Trail trail={trail} current={current} />
      <div className={styles.subPageHeader}>
        <div className={styles.subPageTitle}>
          <Components.Heading as="h2" styledAs="h3">
            {title}
          </Components.Heading>
          {description && <Components.Text variant="supporting">{description}</Components.Text>}
        </div>
        {actions && <div className={styles.subPageActions}>{actions}</div>}
      </div>
      <div className={width}>
        <Flex flexDirection="column" gap={16}>
          {children}
        </Flex>
      </div>
      {footer && <div className={width}>{footer}</div>}
    </Flex>
  )
}
