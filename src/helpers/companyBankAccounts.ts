/**
 * Selects the default company bank account, preserving the first-account fallback.
 *
 * @typeParam T - A company bank account with an optional default designation.
 * @param accounts - Enabled company bank accounts returned by the API.
 * @returns The default account, the first account when none is marked, or `undefined`.
 * @internal
 */
export function selectDefaultCompanyBankAccount<T extends { uuid: string; default?: boolean }>(
  accounts: readonly T[] | undefined,
): T | undefined {
  return accounts?.find(account => account.default) ?? accounts?.[0]
}

/**
 * Resolves a payroll's selected funding account without substituting a different account.
 *
 * @typeParam T - A company bank account with its funding-method identity.
 * @param accounts - Enabled company bank accounts returned by the API.
 * @param selectedFundingMethodUuid - The payroll's selected funding method, when provided.
 * @returns The matching account; the default/first account only when selection is absent.
 * @internal
 */
export function selectPayrollFundingBankAccount<
  T extends { uuid: string; default?: boolean; fundingMethodUuid?: string },
>(
  accounts: readonly T[] | undefined,
  selectedFundingMethodUuid: string | null | undefined,
): T | undefined {
  return selectedFundingMethodUuid == null
    ? selectDefaultCompanyBankAccount(accounts)
    : accounts?.find(account => account.fundingMethodUuid === selectedFundingMethodUuid)
}
