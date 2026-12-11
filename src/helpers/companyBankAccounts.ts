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
