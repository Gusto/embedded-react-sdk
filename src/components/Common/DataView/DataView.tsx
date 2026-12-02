import { useMemo, useRef } from 'react'
import { PaginationControl } from '../PaginationControl/PaginationControl'
import type { TableProps } from '../UI/Table/TableTypes'
import styles from './DataView.module.scss'
import { DataTable } from './DataTable/DataTable'
import type { useDataViewPropReturn, SelectionMode } from './useDataView'
import { DataCards } from './DataCards/DataCards'
import type { useContainerBreakpointsProps } from '@/hooks/useContainerBreakpoints/useContainerBreakpoints'
import useContainerBreakpoints from '@/hooks/useContainerBreakpoints/useContainerBreakpoints'

/** @internal */
export type DataViewProps<T> = {
  columns: useDataViewPropReturn<T>['columns']
  data: T[]
  pagination?: useDataViewPropReturn<T>['pagination']
  label: string
  itemMenu?: useDataViewPropReturn<T>['itemMenu']
  onSelect?: useDataViewPropReturn<T>['onSelect']
  onSelectAll?: useDataViewPropReturn<T>['onSelectAll']
  getIsItemSelected?: (item: T) => boolean
  hideSelectAll?: useDataViewPropReturn<T>['hideSelectAll']
  breakAt?: string
  breakpoints?: useContainerBreakpointsProps['breakpoints']
  footer?: useDataViewPropReturn<T>['footer']
  isFetching?: boolean
  isWithinBox?: TableProps['isWithinBox']
  emptyState?: useDataViewPropReturn<T>['emptyState']
  selectionMode?: SelectionMode
  sortDescriptor?: useDataViewPropReturn<T>['sortDescriptor']
  onSortChange?: useDataViewPropReturn<T>['onSortChange']
}

/** @internal */
export const DataView = <T,>({
  pagination,
  isFetching,
  breakAt = 'small',
  breakpoints: customBreakpoints,
  footer,
  isWithinBox,
  emptyState,
  selectionMode,
  onSelectAll,
  ...dataViewProps
}: DataViewProps<T>) => {
  const containerRef = useRef<HTMLElement | null>(null)
  const breakpoints = useContainerBreakpoints({
    ref: containerRef,
    breakpoints: customBreakpoints,
  })

  // Wait for breakpoints to be detected before rendering
  const isBreakpointsDetected = breakpoints.length > 0
  const isMobile = !breakpoints.includes(breakAt)

  const Component = useMemo(() => {
    return isMobile ? DataCards : DataTable
  }, [isMobile])

  return (
    <div
      data-testid="data-view"
      className={styles.dataViewContainer}
      ref={ref => {
        containerRef.current = ref
      }}
    >
      {isBreakpointsDetected && (
        <Component
          {...dataViewProps}
          onSelectAll={onSelectAll}
          footer={footer}
          isWithinBox={isWithinBox}
          emptyState={emptyState}
          selectionMode={selectionMode}
          isFetching={isFetching}
        />
      )}
      {pagination && (
        <div className={isWithinBox ? styles.paginationWithinBox : undefined}>
          <PaginationControl {...pagination} isFetching={isFetching} />
        </div>
      )}
    </div>
  )
}
