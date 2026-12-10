/** @internal */
export const PREPARE_EMPLOYEE_UUID_LIMIT = 25

/** @internal */
export function chunkEmployeeUuids(uuids: string[]): string[][] {
  const chunks: string[][] = []
  for (let start = 0; start < uuids.length; start += PREPARE_EMPLOYEE_UUID_LIMIT) {
    chunks.push(uuids.slice(start, start + PREPARE_EMPLOYEE_UUID_LIMIT))
  }
  return chunks
}
