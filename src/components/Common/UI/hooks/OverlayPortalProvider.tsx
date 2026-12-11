import type { ReactNode } from 'react'
import { UNSAFE_PortalProvider } from 'react-aria'
import { useTheme } from '@/contexts/ThemeProvider'

/**
 * Props for {@link OverlayPortalProvider}.
 *
 * @internal
 */
export interface OverlayPortalProviderProps {
  /** Element to portal overlays into instead of the theme container. */
  portalContainer?: HTMLElement
  /** Components whose popovers and menus should portal into the resolved container. */
  children: ReactNode
}

/**
 * Portals the overlays rendered by its children into the theme container so they inherit the SDK's
 * theme variables.
 *
 * @remarks
 * Falls back to `document.body` while the theme container is not mounted; react-aria renders no
 * overlay at all when the resolved container is `null`.
 *
 * @param props - See {@link OverlayPortalProviderProps}.
 * @returns The children, with overlays routed to the resolved container.
 * @internal
 */
export function OverlayPortalProvider({ portalContainer, children }: OverlayPortalProviderProps) {
  const { container } = useTheme()

  return (
    <UNSAFE_PortalProvider
      getContainer={() => portalContainer ?? container.current ?? document.body}
    >
      {children}
    </UNSAFE_PortalProvider>
  )
}
