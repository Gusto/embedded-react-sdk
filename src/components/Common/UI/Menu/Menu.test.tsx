import { describe, expect, it, vi } from 'vitest'
import { useRef, useState } from 'react'
import userEvent from '@testing-library/user-event'
import { screen, waitFor } from '@testing-library/react'
import { Menu } from './Menu'
import type { MenuItem } from './MenuTypes'
import { renderWithProviders } from '@/test-utils/renderWithProviders'

// Test wrapper component
const TestMenuWrapper = ({
  items = [],
  isOpen = false,
  'aria-label': ariaLabel = 'Menu',
}: {
  items?: MenuItem[]
  isOpen?: boolean
  'aria-label'?: string
}) => {
  const triggerRef = useRef<HTMLButtonElement>(null)
  const [menuIsOpen, setMenuIsOpen] = useState(isOpen)

  return (
    <div>
      <p>Outside menu</p>
      <button>Before menu</button>
      <button
        ref={triggerRef}
        onClick={() => {
          setMenuIsOpen(true)
        }}
      >
        Menu Trigger
      </button>
      <button>After menu</button>
      <Menu
        triggerRef={triggerRef}
        items={items}
        isOpen={menuIsOpen}
        onClose={() => {
          setMenuIsOpen(false)
        }}
        aria-label={ariaLabel}
      />
    </div>
  )
}

describe('Menu', () => {
  const mockItems = [
    { label: 'Option 1', onClick: vi.fn() },
    { label: 'Option 2', onClick: vi.fn() },
    { label: 'Option 3', onClick: vi.fn() },
  ]

  it('renders menu trigger', () => {
    renderWithProviders(<TestMenuWrapper items={mockItems} />)
    expect(screen.getByRole('button', { name: 'Menu Trigger' })).toBeInTheDocument()
  })

  it.each([
    { direction: 'forward', shift: false, target: 'After menu' },
    { direction: 'backward', shift: true, target: 'Before menu' },
  ])('closes and moves focus $direction when tabbing', async ({ shift, target }) => {
    const user = userEvent.setup()
    renderWithProviders(<TestMenuWrapper items={mockItems} />)
    await user.click(screen.getByRole('button', { name: 'Menu Trigger' }))
    expect(await screen.findByRole('menuitem', { name: 'Option 1' })).toHaveFocus()

    await user.tab({ shift })

    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: target })).toHaveFocus()
  })

  it('still closes on outside interaction and Escape', async () => {
    const user = userEvent.setup()
    renderWithProviders(<TestMenuWrapper items={mockItems} />)
    const trigger = screen.getByRole('button', { name: 'Menu Trigger' })
    await user.click(trigger)
    await screen.findByRole('menu')
    await user.click(screen.getByText('Outside menu'))
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()

    await user.click(trigger)
    await screen.findByRole('menu')
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    await waitFor(() => {
      expect(trigger).toHaveFocus()
    })
  })

  describe('Accessibility', () => {
    const testCases = [
      {
        name: 'basic menu',
        props: { items: mockItems, 'aria-label': 'Basic menu' },
      },
      {
        name: 'menu with disabled items',
        props: {
          items: [
            { label: 'Enabled', onClick: vi.fn() },
            { label: 'Disabled', onClick: vi.fn(), isDisabled: true },
          ],
          'aria-label': 'Menu with disabled items',
        },
      },
      {
        name: 'empty menu',
        props: {
          items: [],
          'aria-label': 'Empty menu',
        },
      },
    ]

    it.each(testCases)(
      'should not have any accessibility violations - $name',
      async ({ props }) => {
        const { container } = renderWithProviders(<TestMenuWrapper {...props} />)
        await expectNoAxeViolations(container)
      },
    )
  })
})
