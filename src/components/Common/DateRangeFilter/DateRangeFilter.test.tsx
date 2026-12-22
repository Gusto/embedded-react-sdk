import { describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DateRangeFilter } from './DateRangeFilter'
import { renderWithProviders } from '@/test-utils/renderWithProviders'

const defaultProps = {
  startDate: null,
  endDate: null,
  onStartDateChange: vi.fn(),
  onEndDateChange: vi.fn(),
  onClear: vi.fn(),
  startDateLabel: 'From',
  endDateLabel: 'To',
  applyLabel: 'Apply',
  cancelLabel: 'Cancel',
  resetLabel: 'Reset',
  selectDatesLabel: 'Select dates',
  getTriggerLabel: (selection: string) => `Filter by date, ${selection}`,
  invalidRangeMessage: 'Choose a shorter range',
  getMaxEndDate: () => undefined,
}

const LATEST_END = new Date(2027, 2, 7)
const getMaxEndDateWithinYear = (startDate: Date | null) => {
  if (!startDate) return LATEST_END
  const spanLimit = new Date(startDate)
  spanLimit.setMonth(spanLimit.getMonth() + 12)
  return spanLimit < LATEST_END ? spanLimit : LATEST_END
}

describe('DateRangeFilter', () => {
  const user = userEvent.setup()

  it('renders the filter trigger button', () => {
    renderWithProviders(<DateRangeFilter {...defaultProps} />)

    expect(screen.getByRole('button', { name: /^Filter by date,/ })).toBeInTheDocument()
  })

  it('opens popover with date range picker on trigger click', async () => {
    renderWithProviders(<DateRangeFilter {...defaultProps} />)

    await user.click(screen.getByRole('button', { name: /^Filter by date,/ }))

    await waitFor(() => {
      expect(screen.getByText('From')).toBeInTheDocument()
      expect(screen.getByText('To')).toBeInTheDocument()
      expect(screen.getByRole('group', { name: 'From – To' })).toBeInTheDocument()
    })
  })

  it('names the popover dialog descriptively', async () => {
    renderWithProviders(<DateRangeFilter {...defaultProps} />)

    await user.click(screen.getByRole('button', { name: /^Filter by date,/ }))

    expect(await screen.findByRole('dialog', { name: 'Select dates' })).toBeInTheDocument()
  })

  it('shows Apply and Reset buttons in popover', async () => {
    renderWithProviders(<DateRangeFilter {...defaultProps} />)

    await user.click(screen.getByRole('button', { name: /^Filter by date,/ }))

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Apply' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Reset' })).toBeInTheDocument()
    })
  })

  it('clears draft selection and calls onClear on Apply after Reset', async () => {
    const onClear = vi.fn()
    const onStartDateChange = vi.fn()
    const onEndDateChange = vi.fn()
    renderWithProviders(
      <DateRangeFilter
        {...defaultProps}
        startDate={new Date(2025, 2, 10)}
        endDate={new Date(2025, 3, 16)}
        onClear={onClear}
        onStartDateChange={onStartDateChange}
        onEndDateChange={onEndDateChange}
      />,
    )

    await user.click(screen.getByRole('button', { name: /^Filter by date,/ }))

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Reset' })).toBeInTheDocument()
    })

    await user.click(screen.getByRole('button', { name: 'Reset' }))

    // Popover stays open
    expect(screen.getByRole('button', { name: 'Apply' })).toBeInTheDocument()

    // Apply after Reset calls onClear since draft was cleared
    await user.click(screen.getByRole('button', { name: 'Apply' }))

    expect(onClear).toHaveBeenCalledOnce()
    expect(onStartDateChange).not.toHaveBeenCalled()
    expect(onEndDateChange).not.toHaveBeenCalled()
  })

  it('closes popover without applying changes when Cancel is clicked', async () => {
    const onStartDateChange = vi.fn()
    const onEndDateChange = vi.fn()
    const onClear = vi.fn()
    renderWithProviders(
      <DateRangeFilter
        {...defaultProps}
        onStartDateChange={onStartDateChange}
        onEndDateChange={onEndDateChange}
        onClear={onClear}
      />,
    )

    await user.click(screen.getByRole('button', { name: /^Filter by date,/ }))

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument()
    })

    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(onStartDateChange).not.toHaveBeenCalled()
    expect(onEndDateChange).not.toHaveBeenCalled()
    expect(onClear).not.toHaveBeenCalled()
  })

  it('shows the date range on the trigger when both dates are set', () => {
    renderWithProviders(
      <DateRangeFilter
        {...defaultProps}
        startDate={new Date(2025, 2, 10)}
        endDate={new Date(2025, 3, 16)}
      />,
    )

    const trigger = screen.getByRole('button', { name: 'Filter by date, Mar 10 – Apr 16' })
    expect(trigger).toHaveAttribute('data-variant', 'secondary')
    expect(trigger).toHaveTextContent('Mar 10 – Apr 16')
  })

  it('shows the selectDatesLabel on the trigger when no dates are set', () => {
    renderWithProviders(<DateRangeFilter {...defaultProps} />)

    const trigger = screen.getByRole('button', { name: 'Filter by date, Select dates' })
    expect(trigger).toHaveAttribute('data-variant', 'secondary')
    expect(trigger).toHaveTextContent('Select dates')
  })

  describe('range validation', () => {
    const boundedProps = {
      ...defaultProps,
      startDate: new Date(2026, 11, 7),
      endDate: new Date(2027, 2, 7),
      getMaxEndDate: getMaxEndDateWithinYear,
    }

    it('disables Apply and shows the message while a typed end date is past the latest end', async () => {
      const onEndDateChange = vi.fn()
      renderWithProviders(<DateRangeFilter {...boundedProps} onEndDateChange={onEndDateChange} />)

      await user.click(screen.getByRole('button', { name: /^Filter by date,/ }))
      await user.click(await screen.findByRole('spinbutton', { name: /^year.*end date/i }))
      await user.keyboard('2028')

      const apply = screen.getByRole('button', { name: 'Apply' })
      await waitFor(() => {
        expect(apply).toBeDisabled()
      })
      expect(screen.getByText('Choose a shorter range')).toBeInTheDocument()
      expect(screen.getByRole('application')).toHaveAttribute('data-invalid', 'true')

      await user.click(apply)
      expect(onEndDateChange).not.toHaveBeenCalled()
    })

    it('measures the 12 month span from the typed start date, not the applied one', async () => {
      const onStartDateChange = vi.fn()
      const onEndDateChange = vi.fn()
      renderWithProviders(
        <DateRangeFilter
          {...boundedProps}
          onStartDateChange={onStartDateChange}
          onEndDateChange={onEndDateChange}
        />,
      )

      await user.click(screen.getByRole('button', { name: /^Filter by date,/ }))
      await user.click(await screen.findByRole('spinbutton', { name: /^month.*start date/i }))
      await user.keyboard('01212026')
      await user.click(screen.getByRole('spinbutton', { name: /^month.*end date/i }))
      await user.keyboard('03012026')

      const apply = screen.getByRole('button', { name: 'Apply' })
      expect(apply).toBeEnabled()
      await user.click(apply)

      expect(onStartDateChange).toHaveBeenCalledWith(new Date(2026, 0, 21))
      expect(onEndDateChange).toHaveBeenCalledWith(new Date(2026, 2, 1))
    })

    it('disables Apply while the typed span is longer than 12 months', async () => {
      renderWithProviders(<DateRangeFilter {...boundedProps} />)

      await user.click(screen.getByRole('button', { name: /^Filter by date,/ }))
      await user.click(await screen.findByRole('spinbutton', { name: /^month.*start date/i }))
      await user.keyboard('01042026')

      await waitFor(() => {
        expect(screen.getByRole('button', { name: 'Apply' })).toBeDisabled()
      })
      expect(screen.getByText('Choose a shorter range')).toBeInTheDocument()
    })
  })

  describe('with a default range', () => {
    const defaultRange = { start: new Date(2026, 11, 7), end: new Date(2027, 2, 7) }

    it('shows the default dates after Reset and calls onClear on Apply', async () => {
      const onClear = vi.fn()
      const onStartDateChange = vi.fn()
      renderWithProviders(
        <DateRangeFilter
          {...defaultProps}
          startDate={new Date(2027, 0, 1)}
          endDate={new Date(2027, 1, 1)}
          defaultRange={defaultRange}
          onClear={onClear}
          onStartDateChange={onStartDateChange}
        />,
      )

      await user.click(screen.getByRole('button', { name: /^Filter by date,/ }))
      await user.click(await screen.findByRole('button', { name: 'Reset' }))

      expect(screen.getByRole('spinbutton', { name: /^month.*start date/i })).toHaveAttribute(
        'aria-valuenow',
        '12',
      )
      expect(screen.getByRole('spinbutton', { name: /^day.*end date/i })).toHaveAttribute(
        'aria-valuenow',
        '7',
      )

      await user.click(screen.getByRole('button', { name: 'Apply' }))

      expect(onClear).toHaveBeenCalledOnce()
      expect(onStartDateChange).not.toHaveBeenCalled()
    })
  })
})
