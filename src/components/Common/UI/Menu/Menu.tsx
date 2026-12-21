import { useEffect, useRef, useState } from 'react'
import { createFocusManager } from '@react-aria/focus'
import { useInteractOutside } from 'react-aria'
import { Menu as AriaMenu, MenuItem as AriaMenuItem, Popover } from 'react-aria-components'
import { OverlayPortalProvider } from '../hooks/OverlayPortalProvider'
import styles from './Menu.module.scss'
import { type MenuProps, MenuDefaults } from './MenuTypes'
import { applyMissingDefaults } from '@/helpers/applyMissingDefaults'

/**
 * Popover menu anchored to a trigger element, with a configurable list of actions.
 *
 * @param rawProps - See {@link MenuProps}.
 * @returns The rendered menu popover, or `null` content when closed.
 * @internal
 */
export function Menu(rawProps: MenuProps) {
  const resolvedProps = applyMissingDefaults(rawProps, MenuDefaults)
  const {
    triggerRef,
    items,
    isOpen,
    onClose,
    placement,
    portalContainer,
    'aria-label': ariaLabel,
    ...otherProps
  } = resolvedProps
  const [menuElement, setMenuElement] = useState<HTMLDivElement | null>(null)
  useEffect(() => {
    if (menuElement) {
      createFocusManager({ current: menuElement }).focusFirst()
    }
  }, [menuElement])
  const popoverRef = useRef<HTMLDivElement>(null)
  useInteractOutside({ ref: popoverRef, isDisabled: !isOpen, onInteractOutside: onClose })
  const handleOpenChange = (isOpen: boolean) => {
    if (!isOpen) {
      onClose?.()
    }
  }

  return (
    <OverlayPortalProvider portalContainer={portalContainer}>
      <Popover
        ref={popoverRef}
        isNonModal
        onOpenChange={handleOpenChange}
        isOpen={isOpen}
        triggerRef={triggerRef}
        placement={placement}
        offset={8}
        shouldUpdatePosition={true}
        aria-label={ariaLabel}
      >
        <AriaMenu
          ref={setMenuElement}
          onClose={onClose}
          aria-label={ariaLabel}
          className={styles.root}
          {...otherProps}
        >
          {items?.map(({ onClick, isDisabled, href, icon, label, ...itemProps }, index) => (
            <AriaMenuItem
              key={index}
              onAction={() => {
                onClick()
              }}
              isDisabled={isDisabled}
              href={href}
              className={styles.menuItem}
              {...itemProps}
            >
              {icon && <div className={styles.menuIcon}>{icon}</div>}
              {label}
            </AriaMenuItem>
          ))}
        </AriaMenu>
      </Popover>
    </OverlayPortalProvider>
  )
}
