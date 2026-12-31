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

  it('identifies the dialog without an expanded state on its trigger', async () => {
    renderWithProviders(<DateRangeFilter {...defaultProps} />)

    const trigger = screen.getByRole('button', { name: /^Filter by date,/ })
    expect(trigger).toHaveAttribute('aria-haspopup', 'dialog')
    expect(trigger).not.toHaveAttribute('aria-expanded')
    await user.click(trigger)

    expect(await screen.findByRole('dialog', { name: 'Select dates' })).toBeInTheDocument()
    expect(trigger).not.toHaveAttribute('aria-expanded')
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
})
