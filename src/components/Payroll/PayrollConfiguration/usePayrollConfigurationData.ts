import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useEmployeesList } from '@gusto/embedded-api/react-query/employeesList'
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { usePaySchedulesGet } from '@gusto/embedded-api/react-query/paySchedulesGet'
import { useGustoEmbeddedContext } from '@gusto/embedded-api/react-query/_context'
import { payrollsPrepare } from '@gusto/embedded-api/funcs/payrollsPrepare'
import { employeesGet } from '@gusto/embedded-api/funcs/employeesGet'
import { UnprocessableEntityError } from '@gusto/embedded-api/models/errors/unprocessableentityerror'
import type { PayrollEmployeeCompensationsType } from '@gusto/embedded-api/models/components/payrollemployeecompensationstype'
import type { PayrollPrepared } from '@gusto/embedded-api/models/components/unprocessedpayroll'
import type { Employee } from '@gusto/embedded-api/models/components/employee'
import type { PayrollPayPeriodType } from '@gusto/embedded-api/models/components/payrollpayperiodtype'
import type { PayScheduleShow } from '@gusto/embedded-api/models/components/payschedulelistitem'
import type { PayrollCategory } from '../payrollTypes'
import { derivePayrollCategory } from '../payrollTypes'
import { chunkEmployeeUuids } from '../prepareEmployeeUuidChunks'
import type { PaginationControlProps } from '@/components/Common/PaginationControl/PaginationControlTypes'
import { usePagination } from '@/hooks/usePagination/usePagination'

interface UsePayrollConfigurationDataParams {
  companyId: string
  payrollId: string
  /** When true, don't call prepare and cancel any prepare already running. */
  disablePrepare?: boolean
  excludedEmployeeUuids?: string[]
  /**
   * When true, prepare is called without a roster. A transition payroll's roster is fixed by the
   * pay-schedule transition, so the API rejects any `employeeUuids` sent to prepare.
   */
  isTransitionPayroll?: boolean
}

interface UsePayrollConfigurationDataReturn {
  employeeCompensations: PayrollEmployeeCompensationsType[]
  employeeDetails: Employee[]
  payPeriod: PayrollPayPeriodType | undefined
  paySchedule: PayScheduleShow | undefined
  payrollCategory: PayrollCategory
  pagination: PaginationControlProps
  isLoading: boolean
  isAlreadyProcessed: boolean
  refetch: () => Promise<void>
}

/** @internal */
export const PREPARE_QUERY_KEY = 'payroll-prepare'
const FIVE_MINUTES = 5 * 60 * 1000
const PREPARE_MAX_ATTEMPTS = 3

const isAlreadyProcessedError = (error: unknown): boolean => {
  if (!(error instanceof UnprocessableEntityError)) return false
  return error.errors.some(e => e.category === 'invalid_operation')
}

const getRejectedEmployeeUuids = (error: unknown): Set<string> => {
  if (!(error instanceof UnprocessableEntityError)) return new Set()
  const rejectedUuids = error.errors
    .filter(e => e.errorKey === 'employee_uuids' && e.category === 'invalid_attribute_value')
    .flatMap(e => (e.metadata && 'entities' in e.metadata ? e.metadata.entities : []))
    .filter(entity => entity.entityType === 'Employee')
    .map(entity => entity.entityUuid)
    .filter((uuid): uuid is string => uuid !== undefined)
  return new Set(rejectedUuids)
}

/** @internal */
export function usePayrollConfigurationData({
  companyId,
  payrollId,
  disablePrepare = false,
  excludedEmployeeUuids = [],
  isTransitionPayroll = false,
}: UsePayrollConfigurationDataParams): UsePayrollConfigurationDataReturn {
  const gustoClient = useGustoEmbeddedContext()
  const queryClient = useQueryClient()

  const { currentPage, itemsPerPage, getPaginationProps } = usePagination({
    defaultItemsPerPage: 25,
  })
  const [displayedEmployees, setDisplayedEmployees] = useState<Employee[]>([])
  const [isDataInSync, setIsDataInSync] = useState(false)
  const hasInitialDataRef = useRef(false)

  const { data: employeeData, isFetching: isFetchingEmployeeData } = useEmployeesList(
    {
      companyId,
      payrollUuid: payrollId,
      per: itemsPerPage,
      page: currentPage,
      sortBy: 'name',
    },
    { placeholderData: keepPreviousData, throwOnError: true },
  )

  const employeeDataRef = useRef(employeeData)
  employeeDataRef.current = employeeData

  const listedEmployeeUuids = useMemo(() => {
    return employeeData?.showEmployees?.map(e => e.uuid) || []
  }, [employeeData?.showEmployees])

  const missingExcludedUuids = useMemo(() => {
    const listedSet = new Set(listedEmployeeUuids)
    return excludedEmployeeUuids.filter(uuid => !listedSet.has(uuid))
  }, [excludedEmployeeUuids, listedEmployeeUuids])

  const isEmployeeListLoaded = employeeData !== undefined

  const employeeUuids = useMemo(() => {
    if (!isEmployeeListLoaded) {
      return []
    }
    if (currentPage === 1) {
      return [...listedEmployeeUuids, ...missingExcludedUuids]
    }
    return listedEmployeeUuids
  }, [isEmployeeListLoaded, listedEmployeeUuids, missingExcludedUuids, currentPage])

  const employeeUuidsKey = useMemo(() => employeeUuids.join(','), [employeeUuids])

  const {
    data: prepareData,
    error: prepareError,
    isLoading: isPrepareLoading,
    isFetching: isPrepareFetching,
  } = useQuery({
    queryKey: [PREPARE_QUERY_KEY, payrollId, employeeUuidsKey],
    queryFn: async ({ signal }) => {
      const prepare = (uuids: string[]) =>
        payrollsPrepare(
          gustoClient,
          {
            companyId,
            payrollId,
            sortBy: 'last_name',
            requestBody: {
              employeeUuids: isTransitionPayroll ? undefined : uuids,
            },
          },
          { signal },
        )

      const prepareChunk = async (uuids: string[]) => {
        let result = await prepare(uuids)
        if (!result.ok) {
          const rejectedUuids = getRejectedEmployeeUuids(result.error)
          if (rejectedUuids.size > 0) {
            const acceptedUuids = uuids.filter(uuid => !rejectedUuids.has(uuid))
            if (acceptedUuids.length === 0) return undefined
            result = await prepare(acceptedUuids)
          }
        }

        if (!result.ok) {
          throw result.error
        }

        return result.value.payrollPrepared
      }

      const chunks = isTransitionPayroll ? [employeeUuids] : chunkEmployeeUuids(employeeUuids)
      const employeeCompensations: PayrollEmployeeCompensationsType[] = []
      let lastPrepared: PayrollPrepared | undefined
      for (const chunk of chunks) {
        const prepared = await prepareChunk(chunk)
        if (prepared) {
          lastPrepared = prepared
          employeeCompensations.push(...(prepared.employeeCompensations ?? []))
        }
      }

      return { ...lastPrepared, employeeCompensations }
    },
    enabled: employeeUuids.length > 0 && !disablePrepare,
    staleTime: FIVE_MINUTES,
    placeholderData: keepPreviousData,
    throwOnError: error => !isAlreadyProcessedError(error),
    // An "already processed" prepare failure is terminal — retrying it wastes time. Other
    // errors (network blips, etc.) still get the standard retry treatment.
    retry: (failureCount, error) =>
      !isAlreadyProcessedError(error) && failureCount < PREPARE_MAX_ATTEMPTS,
  })

  const isAlreadyProcessed = isAlreadyProcessedError(prepareError)

  useEffect(() => {
    return () => {
      void queryClient.cancelQueries({
        queryKey: [PREPARE_QUERY_KEY, payrollId],
      })
    }
  }, [queryClient, payrollId])

  useEffect(() => {
    if (disablePrepare) {
      void queryClient.cancelQueries({
        queryKey: [PREPARE_QUERY_KEY, payrollId],
      })
    }
  }, [disablePrepare, queryClient, payrollId])

  const excludedUuidsKey = useMemo(() => missingExcludedUuids.join(','), [missingExcludedUuids])

  const { data: excludedEmployeeDetails } = useQuery({
    queryKey: ['excluded-employee-details', excludedUuidsKey],
    queryFn: async () => {
      const results = await Promise.all(
        missingExcludedUuids.map(uuid => employeesGet(gustoClient, { employeeId: uuid })),
      )
      const failedResult = results.find(result => !result.ok)
      if (failedResult) {
        throw failedResult.error
      }

      return results
        .filter(result => result.ok)
        .map(result => result.value.employeeShow)
        .filter((e): e is Employee => e != null)
    },
    enabled: missingExcludedUuids.length > 0 && !disablePrepare,
    staleTime: FIVE_MINUTES,
  })

  const syncData = useCallback(() => {
    const currentEmployeeData = employeeDataRef.current
    if (!currentEmployeeData?.showEmployees || !prepareData?.employeeCompensations) {
      setIsDataInSync(false)
      return
    }

    const currentUuids = currentEmployeeData.showEmployees.map(e => e.uuid)
    const preparedUuids = new Set(prepareData.employeeCompensations.map(c => c.employeeUuid))
    const allListedInSync =
      currentUuids.length > 0 && currentUuids.every(uuid => preparedUuids.has(uuid))

    if (allListedInSync) {
      const mergedEmployees = [...currentEmployeeData.showEmployees]
      if (currentPage === 1 && excludedEmployeeDetails?.length) {
        const listedSet = new Set(currentUuids)
        for (const employee of excludedEmployeeDetails) {
          if (!listedSet.has(employee.uuid)) {
            mergedEmployees.push(employee)
          }
        }
      }
      setDisplayedEmployees(mergedEmployees)
      setIsDataInSync(true)
      hasInitialDataRef.current = true
    } else {
      setIsDataInSync(false)
    }
  }, [prepareData?.employeeCompensations, excludedEmployeeDetails, currentPage])

  useEffect(() => {
    syncData()
  }, [syncData])

  const { data: payScheduleData, isLoading: isPayScheduleLoading } = usePaySchedulesGet(
    {
      companyId,
      payScheduleId: prepareData?.payPeriod?.payScheduleUuid || '',
    },
    {
      enabled: !!prepareData?.payPeriod?.payScheduleUuid,
    },
  )

  const handleRefetch = useCallback(async () => {
    await queryClient.invalidateQueries({
      queryKey: [PREPARE_QUERY_KEY, payrollId],
    })
  }, [queryClient, payrollId])

  const isInitialLoading = isPrepareLoading && !hasInitialDataRef.current
  const isPaginating = isPrepareFetching && hasInitialDataRef.current
  const isPaginationFetching = isFetchingEmployeeData || isPaginating || !isDataInSync
  const isLoading =
    isInitialLoading || isPayScheduleLoading || (!employeeData && isFetchingEmployeeData)

  const headers = employeeData?.httpMeta.response.headers ?? new Headers()
  const pagination: PaginationControlProps = getPaginationProps(headers, isPaginationFetching)

  return {
    employeeCompensations: prepareData?.employeeCompensations ?? [],
    employeeDetails: displayedEmployees,
    payPeriod: prepareData?.payPeriod,
    paySchedule: payScheduleData?.payScheduleShow,
    payrollCategory: derivePayrollCategory(prepareData ?? {}),
    pagination,
    isLoading,
    isAlreadyProcessed,
    refetch: handleRefetch,
  }
}
