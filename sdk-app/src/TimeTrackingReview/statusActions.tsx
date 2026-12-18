import type { ReactNode } from 'react'
import type { ApiShift, ShiftStatus } from './model'
import { ApproveIcon, PendingIcon, RejectIcon } from './parts'

/** Approve, reject and return to pending, in the order they appear in every row menu. */
export const STATUS_ACTIONS: Array<{
  status: ShiftStatus
  label: string
  allLabel: string
  icon: ReactNode
}> = [
  { status: 'approved', label: 'Approve', allLabel: 'Approve all', icon: <ApproveIcon /> },
  { status: 'rejected', label: 'Reject', allLabel: 'Reject all', icon: <RejectIcon /> },
  {
    status: 'pending',
    label: 'Return to pending',
    allLabel: 'Return all to pending',
    icon: <PendingIcon />,
  },
]

/** Shifts a status change would actually move. Clocked-in shifts stay pending until they end. */
export function statusTargets(shifts: ApiShift[], status: ShiftStatus) {
  return shifts.filter(shift => shift.shift_ended_at && shift.status !== status)
}

/** Menu items for changing the status of one shift, or of all of a person's shifts at once. */
export function statusMenuItems(
  shifts: ApiShift[],
  onStatus: (targets: ApiShift[], status: ShiftStatus, label: string) => void,
) {
  return STATUS_ACTIONS.map(action => {
    const targets = statusTargets(shifts, action.status)
    return {
      label: shifts.length > 1 ? action.allLabel : action.label,
      icon: action.icon,
      isDisabled: targets.length === 0,
      onClick: () => {
        onStatus(targets, action.status, action.label)
      },
    }
  })
}
