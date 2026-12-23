import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, test, expect, vi } from 'vitest'
import { DataCards } from '@/components/Common/DataView/DataCards/DataCards'
import type { DataCardsProps } from '@/components/Common/DataView/DataCards/DataCards'
import { renderWithProviders } from '@/test-utils/renderWithProviders'
import { requireDefined } from '@/test-utils/assertions'

type MockData = { id: number; name: string; age: number }

const testData: MockData[] = [
  { id: 1, name: 'Alice', age: 25 },
  { id: 2, name: 'Bob', age: 30 },
]

const testColumns = [
  { key: 'name', title: 'Name' },
  { key: 'age', title: 'Age' },
] as const

const baseProps: DataCardsProps<MockData> = {
  data: testData,
  columns: [...testColumns],
  label: 'Test Cards',
}

const selectableProps: DataCardsProps<MockData> = {
  ...baseProps,
  onSelect: vi.fn(),
  getIsItemSelected: () => false,
  selectionMode: 'multiple',
}

const renderCards = (overrides: Partial<DataCardsProps<MockData>> = {}) =>
  renderWithProviders(<DataCards {...baseProps} {...overrides} />)

describe('DataCards', () => {
  test('should render the component', () => {
    renderCards({ data: [], columns: [] })
    expect(screen.getByRole('list')).toBeInTheDocument()
    expect(screen.queryByRole('listitem')).not.toBeInTheDocument()
  })

  test('should render the component with data', () => {
    renderCards()
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
    expect(screen.getByText('Alice')).toBeInTheDocument()
    expect(screen.getByText('Bob')).toBeInTheDocument()
  })

  test('should render the component with column headers', () => {
    renderCards()
    expect(screen.getAllByText('Name').length).toBe(testData.length)
    expect(screen.getAllByText('Age').length).toBe(testData.length)
  })

  test('should render the component with custom rendering', () => {
    renderCards({
      columns: [
        { key: 'name', title: 'Custom Name', render: (item: MockData) => `Hello, ${item.name}!` },
      ],
    })
    expect(screen.getAllByText('Custom Name').length).toBeGreaterThan(0)
    expect(screen.getByText('Hello, Alice!')).toBeInTheDocument()
    expect(screen.getByText('Hello, Bob!')).toBeInTheDocument()
  })

  test('should call onSelect when an item is clicked', async () => {
    const onSelectMock = vi.fn()
    renderCards({ ...selectableProps, onSelect: onSelectMock })

    const checkboxes = screen.getAllByRole('checkbox')
    expect(checkboxes).toHaveLength(testData.length + 1)

    await userEvent.click(checkboxes[1] as HTMLElement)
    expect(onSelectMock).toHaveBeenCalledWith(testData[0], true)
  })

  describe('select-all checkbox', () => {
    test('renders a select-all checkbox when selectionMode is multiple and onSelect is set', () => {
      renderCards(selectableProps)
      expect(screen.getAllByRole('checkbox')).toHaveLength(testData.length + 1)
      expect(screen.getByLabelText('Select all rows')).toBeInTheDocument()
    })

    test('does not render select-all checkbox for single selectionMode', () => {
      renderCards({ onSelect: vi.fn(), selectionMode: 'single' })
      expect(screen.queryByLabelText('Select all rows')).not.toBeInTheDocument()
    })

    test('does not render select-all checkbox when no data', () => {
      renderCards({ ...selectableProps, data: [] })
      expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
    })

    test('select-all checkbox is checked when all rows selected', () => {
      renderCards({ ...selectableProps, getIsItemSelected: () => true })
      expect(screen.getByLabelText('Select all rows')).toBeChecked()
    })

    test('clicking select-all fires onSelectAll with true when not all selected', async () => {
      const onSelectAllMock = vi.fn()
      renderCards({ ...selectableProps, onSelectAll: onSelectAllMock })
      await userEvent.click(screen.getAllByRole('checkbox')[0] as HTMLElement)
      expect(onSelectAllMock).toHaveBeenCalledWith(true, testData)
    })

    test('clicking select-all fires onSelectAll with false when all selected', async () => {
      const onSelectAllMock = vi.fn()
      renderCards({
        ...selectableProps,
        onSelectAll: onSelectAllMock,
        getIsItemSelected: () => true,
      })
      await userEvent.click(screen.getAllByRole('checkbox')[0] as HTMLElement)
      expect(onSelectAllMock).toHaveBeenCalledWith(false, testData)
    })

    test('does not render select-all checkbox when hideSelectAll is true', () => {
      renderCards({ ...selectableProps, hideSelectAll: true })
      expect(screen.queryByLabelText('Select all rows')).not.toBeInTheDocument()
      // Per-row checkboxes should still render.
      expect(screen.getAllByRole('checkbox')).toHaveLength(testData.length)
    })
  })

  test('should render empty state with proper accessibility structure when emptyState is provided', () => {
    renderCards({ data: [], columns: [], emptyState: () => <div>No data available</div> })
    expect(screen.getByRole('list')).toBeInTheDocument()
    expect(screen.getByRole('listitem')).toBeInTheDocument()
    expect(screen.getByText('No data available')).toBeInTheDocument()
  })

  describe('isFetching', () => {
    test('marks the cards region as busy and dims it while fetching', () => {
      renderCards({ isFetching: true })
      const cards = screen.getByTestId('data-cards')
      expect(cards).toHaveAttribute('aria-busy', 'true')
      expect(cards.className).toMatch(/isFetching/)
    })

    test('does not mark the cards region as busy when not fetching', () => {
      renderCards()
      const cards = screen.getByTestId('data-cards')
      expect(cards).toHaveAttribute('aria-busy', 'false')
      expect(cards.className).not.toMatch(/isFetching/)
    })
  })

  describe('isWithinBox', () => {
    test('renders without data-within-box attribute', () => {
      renderCards({ isWithinBox: true })
      expect(screen.getByTestId('data-cards')).not.toHaveAttribute('data-within-box')
    })

    test('applies withinBox class when isWithinBox is true', () => {
      renderCards({ isWithinBox: true })
      expect(screen.getByTestId('data-cards').className).toMatch(/withinBox/)
    })

    test('does not apply withinBox class by default', () => {
      renderCards()
      expect(screen.getByTestId('data-cards').className).not.toMatch(/withinBox/)
    })
  })

  test('should render footer when provided', () => {
    const footer = () => ({
      name: <strong>Total Records:</strong>,
      age: <strong>55</strong>,
    })
    renderCards({ footer })
    expect(screen.getAllByRole('listitem')).toHaveLength(3)
    expect(screen.getByText('Total Records:')).toBeInTheDocument()
    expect(screen.getByText('55')).toBeInTheDocument()
  })

  test('labels footer values with their column titles', () => {
    renderCards({ footer: () => ({ name: 'Totals', age: '55' }) })
    const footerCard = within(requireDefined(screen.getAllByRole('listitem').at(-1)))
    expect(footerCard.getByText('Age')).toBeInTheDocument()
    expect(footerCard.getByText('55')).toBeInTheDocument()
  })

  test('renders the first column footer as the row label without its column title', () => {
    renderCards({ footer: () => ({ name: 'Totals', age: '55' }) })
    const footerCard = within(requireDefined(screen.getAllByRole('listitem').at(-1)))
    expect(footerCard.getByText('Totals').className).toMatch(/footerRowLabel/)
    expect(footerCard.queryByText('Name')).toBeNull()
  })

  test('labels footer values for columns without a key by index', () => {
    renderCards({
      columns: [
        { key: 'name', title: 'Name' },
        { title: 'Summary', render: (item: MockData) => `${item.name} (${item.age})` },
      ],
      footer: () => ({ 'column-1': 'All records' }),
    })
    const footerCard = within(requireDefined(screen.getAllByRole('listitem').at(-1)))
    expect(footerCard.getByText('Summary')).toBeInTheDocument()
    expect(footerCard.getByText('All records')).toBeInTheDocument()
  })

  test('should offer a sort control for sortable columns and report the chosen sort', async () => {
    const user = userEvent.setup()
    const onSortChange = vi.fn()
    renderCards({
      columns: [
        { key: 'name', title: 'Name', isSortable: true },
        { key: 'age', title: 'Age' },
      ],
      onSortChange,
    })

    await user.click(screen.getByRole('button', { name: /Sort by/ }))
    const options = await screen.findAllByRole('option')
    expect(options.map(option => option.textContent)).toEqual([
      'Default order',
      'Name (A\u2013Z)',
      'Name (Z\u2013A)',
    ])

    await user.click(screen.getByRole('option', { name: 'Name (Z\u2013A)' }))

    expect(onSortChange).toHaveBeenCalledWith({ columnKey: 'name', direction: 'descending' })
  })

  test('should return the data to its default order', async () => {
    const user = userEvent.setup()
    const onSortChange = vi.fn()
    renderCards({
      columns: [
        { key: 'name', title: 'Name', isSortable: true },
        { key: 'age', title: 'Age' },
      ],
      sortDescriptor: { columnKey: 'name', direction: 'descending' },
      onSortChange,
    })

    await user.click(screen.getByRole('button', { name: /Sort by/ }))
    await user.click(screen.getByRole('option', { name: 'Default order' }))

    expect(onSortChange).toHaveBeenCalledWith(undefined)
  })
})
