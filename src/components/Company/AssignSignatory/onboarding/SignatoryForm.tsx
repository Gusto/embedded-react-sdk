import { useFormContext } from 'react-hook-form'
import { CreateSignatory } from '../CreateSignatory'
import { InviteSignatory } from '../InviteSignatory'
import { SignatoryAssignmentMode, useAssignSignatory } from './useAssignSignatory'

/** @internal */
export const SignatoryForm = () => {
  const { companyId, signatoryId, onSignatoryFormEvent, defaultValues } = useAssignSignatory()

  const { watch } = useFormContext<{ signatoryAssignmentMode: string }>()

  const signatoryAssignmentMode = watch('signatoryAssignmentMode')

  return (
    <>
      {signatoryAssignmentMode === SignatoryAssignmentMode.createSignatory ? (
        <CreateSignatory
          companyId={companyId}
          signatoryId={signatoryId}
          onEvent={onSignatoryFormEvent}
          defaultValues={defaultValues?.create}
        />
      ) : (
        <InviteSignatory
          companyId={companyId}
          onEvent={onSignatoryFormEvent}
          defaultValues={defaultValues?.invite}
        />
      )}
    </>
  )
}
