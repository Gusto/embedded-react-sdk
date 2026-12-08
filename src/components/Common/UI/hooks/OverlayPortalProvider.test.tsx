import { afterEach, describe, expect, it } from 'vitest'
import { useRef } from 'react'
import { render, screen } from '@testing-library/react'
import { Menu } from '../Menu/Menu'
import { ThemeContext } from '@/contexts/ThemeProvider/useTheme'
import { renderWithProviders } from '@/test-utils/renderWithProviders'

const OpenMenu = ({ portalContainer }: { portalContainer?: HTMLElement }) => {
  const triggerRef = useRef<HTMLButtonElement>(null)

  return (
    <div>
      <button ref={triggerRef}>Menu Trigger</button>
      <Menu
        triggerRef={triggerRef}
        items={[{ label: 'Option 1', onClick: () => {} }]}
        isOpen
        onClose={() => {}}
        portalContainer={portalContainer}
        aria-label="Menu"
      />
    </div>
  )
}

describe('OverlayPortalProvider', () => {
  afterEach(() => {
    document.body.querySelectorAll('[data-testid="override-target"]').forEach(el => {
      el.remove()
    })
  })

  it('portals overlays into the theme portal root', async () => {
    renderWithProviders(<OpenMenu />)

    const menu = await screen.findByRole('menu', { hidden: true })

    expect(menu.closest('.GSDK-portal-root')).toBeInstanceOf(HTMLElement)
  })

  it('portals overlays into an explicit portalContainer instead of the theme root', async () => {
    const target = document.createElement('div')
    target.dataset.testid = 'override-target'
    document.body.appendChild(target)

    renderWithProviders(<OpenMenu portalContainer={target} />)

    const menu = await screen.findByRole('menu', { hidden: true })

    expect(target).toContainElement(menu)
  })

  it('falls back to document.body while the theme container is not mounted', async () => {
    render(
      <ThemeContext.Provider value={{ container: { current: null } }}>
        <OpenMenu />
      </ThemeContext.Provider>,
    )

    const menu = await screen.findByRole('menu', { hidden: true })

    expect(document.body).toContainElement(menu)
  })
})
