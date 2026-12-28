import { render, screen } from '@testing-library/react'
import { useEffect } from 'react'
import { describe, test, expect, afterEach } from 'vitest'
import { ThemeProvider } from './ThemeProvider'
import { useTheme } from './useTheme'
import { NonceContext } from '@/contexts/NonceProvider'
import { requireDefined } from '@/test-utils/assertions'

describe('<ThemeProvider />', () => {
  afterEach(() => {
    document.head.querySelectorAll('style[data-testid="GSDK"]').forEach(style => {
      style.remove()
    })
  })

  test('Wraps child element in .GSDK section', () => {
    render(
      <ThemeProvider>
        <p>Child</p>
      </ThemeProvider>,
    )
    const GSDK = screen.getByTestId('GSDK')

    expect(GSDK).toBeInTheDocument()
    expect(GSDK).toHaveClass('GSDK')
  })

  test('Root is an unnamed section so it exposes neither an article nor a region landmark', () => {
    render(
      <ThemeProvider>
        <p>Child</p>
      </ThemeProvider>,
    )

    expect(screen.getByTestId('GSDK').tagName).toBe('SECTION')
    expect(screen.queryByRole('article')).not.toBeInTheDocument()
    expect(screen.queryByRole('region')).not.toBeInTheDocument()
  })

  test('Reuses style tag after initial insertion', () => {
    const { rerender } = render(
      <ThemeProvider theme={{ colorPrimary: '#000' }}>
        <p>Child</p>
      </ThemeProvider>,
    )

    const styleTagsAfterMount = document.head.querySelectorAll('style[data-testid="GSDK"]')
    expect(styleTagsAfterMount.length).toBe(1)

    rerender(
      <ThemeProvider theme={{ colorPrimary: '#fff' }}>
        <p>Child</p>
      </ThemeProvider>,
    )

    const styleTagsAfterUpdate = document.head.querySelectorAll('style[data-testid="GSDK"]')
    expect(styleTagsAfterUpdate.length).toBe(1)
    expect(styleTagsAfterUpdate[0]).toBe(styleTagsAfterMount[0])
  })

  describe('portalContainer prop', () => {
    afterEach(() => {
      document.body.querySelectorAll('div').forEach(el => {
        el.remove()
      })
    })

    const ContainerInspector = ({
      onContainer,
    }: {
      onContainer: (el: HTMLElement | null) => void
    }) => {
      const { container } = useTheme()
      useEffect(() => {
        onContainer(container.current)
      })
      return null
    }

    test('defaults container to a themed root appended to document.body when portalContainer is not provided', () => {
      let capturedContainer = null as HTMLElement | null

      render(
        <ThemeProvider>
          <ContainerInspector onContainer={el => (capturedContainer = el)} />
        </ThemeProvider>,
      )

      const root = screen.getByTestId('GSDK')
      expect(capturedContainer).not.toBeNull()
      expect(capturedContainer).not.toBe(root)
      expect(requireDefined(capturedContainer).parentElement).toBe(document.body)
      expect(capturedContainer).toHaveClass('GSDK')
      expect(capturedContainer).toHaveClass('GSDK-portal-root')
    })

    test('removes the default portal root on unmount', () => {
      const { unmount } = render(
        <ThemeProvider>
          <p>Child</p>
        </ThemeProvider>,
      )

      const portalRoot = screen.getByTestId('GSDK-portal-root')
      expect(document.body.contains(portalRoot)).toBe(true)

      unmount()

      expect(document.body.contains(portalRoot)).toBe(false)
    })

    test('uses the supplied portalContainer element instead of the GSDK root', () => {
      const portalTarget = document.createElement('div')
      document.body.appendChild(portalTarget)
      let capturedContainer = null as HTMLElement | null

      render(
        <ThemeProvider portalContainer={portalTarget}>
          <ContainerInspector onContainer={el => (capturedContainer = el)} />
        </ThemeProvider>,
      )

      expect(capturedContainer).toBe(portalTarget)
      expect(capturedContainer).not.toBe(screen.getByTestId('GSDK'))
    })

    test('updates container when portalContainer prop changes', () => {
      const firstTarget = document.createElement('div')
      const secondTarget = document.createElement('div')
      document.body.appendChild(firstTarget)
      document.body.appendChild(secondTarget)
      let capturedContainer = null as HTMLElement | null

      const { rerender } = render(
        <ThemeProvider portalContainer={firstTarget}>
          <ContainerInspector onContainer={el => (capturedContainer = el)} />
        </ThemeProvider>,
      )
      expect(capturedContainer).toBe(firstTarget)

      rerender(
        <ThemeProvider portalContainer={secondTarget}>
          <ContainerInspector onContainer={el => (capturedContainer = el)} />
        </ThemeProvider>,
      )
      expect(capturedContainer).toBe(secondTarget)
    })
  })

  describe('nonce', () => {
    test('Applies the nonce from NonceContext to the injected style element', () => {
      render(
        <NonceContext.Provider value="csp-test-nonce">
          <ThemeProvider>
            <p>Child</p>
          </ThemeProvider>
        </NonceContext.Provider>,
      )

      const styleTag = document.head.querySelector<HTMLStyleElement>('style[data-testid="GSDK"]')
      expect(styleTag?.nonce).toBe('csp-test-nonce')
    })

    test('Leaves nonce empty when no value is provided', () => {
      render(
        <ThemeProvider>
          <p>Child</p>
        </ThemeProvider>,
      )

      const styleTag = document.head.querySelector<HTMLStyleElement>('style[data-testid="GSDK"]')
      expect(styleTag?.nonce).toBe('')
    })
  })

  test('Updates style tag textContent when theme changes', () => {
    const { rerender } = render(
      <ThemeProvider theme={{ colorPrimary: '#000' }}>
        <p>Child</p>
      </ThemeProvider>,
    )

    const styleTag = document.head.querySelector('style[data-testid="GSDK"]')
    expect(styleTag?.textContent).toContain('--g-colorPrimary: #000')

    rerender(
      <ThemeProvider theme={{ colorPrimary: '#fff' }}>
        <p>Child</p>
      </ThemeProvider>,
    )

    expect(styleTag?.textContent).toContain('--g-colorPrimary: #fff')
    expect(styleTag?.textContent).not.toContain('--g-colorPrimary: #000')
  })
})
