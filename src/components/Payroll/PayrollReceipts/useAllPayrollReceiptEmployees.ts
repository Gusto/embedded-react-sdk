import { useSuspenseQueries } from '@tanstack/react-query'
import { useGustoEmbeddedContext } from '@gusto/embedded-api/react-query/_context'
import {
  buildPayrollsGetReceiptQuery,
  usePayrollsGetReceiptSuspense,
} from '@gusto/embedded-api/react-query/payrollsGetReceipt'
import type { PayrollReceipt } from '@gusto/embedded-api/models/components/payrollreceipt'

const SERVER_MAX_PER_PAGE = 100

/**
 * Fetches every page of a payroll receipt and merges the employee compensations into one flat
 * list, so the receipt always shows every employee on the payroll regardless of its size.
 *
 * @remarks
 * The receipt endpoint always paginates `employee_compensations` (page size up to
 * {@link SERVER_MAX_PER_PAGE}); `totals`, `taxes`, and every other field are payroll-wide
 * aggregates the endpoint repeats identically on every page, so only the employee list needs
 * merging across pages -- everything else is taken from the first page.
 *
 * Unlike other "fetch every page client-side" hooks in the SDK, this one has no page cap: a
 * payroll receipt is a financial record that must show every employee it debited, so truncating
 * it would misstate the receipt rather than just degrade a convenience list.
 *
 * @param payrollId - The UUID of the payroll whose receipt should be fetched.
 * @returns The merged receipt, or `undefined` if the payroll has no receipt yet.
 * @internal
 */
export function useAllPayrollReceiptEmployees(payrollId: string): PayrollReceipt | undefined {
  const gustoClient = useGustoEmbeddedContext()

  const { data: firstPage } = usePayrollsGetReceiptSuspense({
    payrollUuid: payrollId,
    page: 1,
    per: SERVER_MAX_PER_PAGE,
  })

  const totalServerPages = Number(firstPage.httpMeta.response.headers.get('x-total-pages') ?? 1)

  // One suspense query per remaining page, fetched in parallel via the generated query builder
  // (hooks can't be called in a loop, so this is the SDK's established pattern for fanning out --
  // see useAllTaxPayments and useSelectEmployeesData).
  const restPageResults = useSuspenseQueries({
    queries: Array.from({ length: Math.max(0, totalServerPages - 1) }, (_, index) =>
      buildPayrollsGetReceiptQuery(gustoClient, {
        payrollUuid: payrollId,
        page: index + 2,
        per: SERVER_MAX_PER_PAGE,
      }),
    ),
  })

  const payrollReceipt = firstPage.payrollReceipt
  if (!payrollReceipt) {
    return undefined
  }

  return {
    ...payrollReceipt,
    employeeCompensations: [
      ...(payrollReceipt.employeeCompensations ?? []),
      ...restPageResults.flatMap(result => result.data.payrollReceipt?.employeeCompensations ?? []),
    ],
  }
}
