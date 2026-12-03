import { AssignSignatory } from '../../onboarding'
import { translateEvents } from '@/components/Company/shared/translateEvents'
import { useUnstableFeature } from '@/contexts/UnstableFeaturesProvider/useUnstableFeature'
import { componentEvents } from '@/shared/constants'
import type { BaseComponentInterface } from '@/components/Base'

/**
 * Props for {@link SignatoryEditForm}.
 *
 * @alpha
 */
export interface SignatoryEditFormProps extends Omit<
  BaseComponentInterface<'Company.AssignSignatory'>,
  'children' | 'defaultValues'
> {
  /** The associated company identifier. */
  companyId: string
  /**
   * The signatory being amended. Leave unset to assign someone new. Without it, saving the
   * create form deletes the existing signatory before creating a replacement.
   */
  signatoryId?: string
}

/**
 * The company signatory form for a management surface.
 *
 * @remarks
 * Renders the assign-signatory screens, where a user either enters the signatory's details or
 * invites someone else to become the signatory. The screens are submit-only, so the surface
 * hosting them supplies the way back. `CompanyManagement.DashboardFlow` does this with its
 * "Back to company settings" header.
 *
 * Pair it with {@link SignatoryCard}, which raises `company/management/signatory/editRequested`
 * with the current `signatoryId` to ask for it.
 *
 * The management event is raised here rather than inside `CreateSignatory` and `InviteSignatory`
 * so that a save on this surface is not mistaken for someone else's. `DocumentSigner`'s own
 * assign-signatory step also raises `company/signatory/assignSignatory/done`, but it does not go
 * through this component, so it raises no management event.
 *
 * Requires the `companySettingsDashboard` unstable feature flag; mounting it without the flag
 * throws.
 *
 * @events
 * | Event | Description | Data |
 * | ----- | ----------- | ---- |
 * | `company/signatory/assignSignatory/modeUpdated` | The user switched between entering details and inviting | The selected mode string (`'createSignatory'` or `'inviteSignatory'`) |
 * | `company/signatory/created` | A signatory was created | Response from the create signatory API request |
 * | `company/signatory/updated` | The existing signatory was updated | Response from the update signatory API request |
 * | `company/signatory/invited` | A signatory invitation was sent | Response from the invite signatory API request |
 * | `company/signatory/assignSignatory/done` | The assignment finished, raised by the form itself | — |
 * | `company/management/signatory/updated` | The assignment finished, raised alongside the event above | — |
 *
 * @param props - See {@link SignatoryEditFormProps}.
 * @returns The rendered signatory edit form.
 * @alpha
 *
 * @example
 * ```tsx
 * import { CompanyManagement } from '@gusto/embedded-react-sdk'
 *
 * function MyComponent() {
 *   return (
 *     <CompanyManagement.SignatoryEditForm
 *       companyId="a007e1ab-3595-43c2-ab4b-af7a5af2e365"
 *       signatoryId="b6a1d5c0-3d6b-4e0e-9a43-0c1c8f1d2c11"
 *       onEvent={() => {}}
 *     />
 *   )
 * }
 * ```
 */
export function SignatoryEditForm({ onEvent, ...props }: SignatoryEditFormProps) {
  useUnstableFeature('companySettingsDashboard', { throwIfDisabled: true })

  return (
    <AssignSignatory
      {...props}
      onEvent={translateEvents(onEvent, {
        [componentEvents.COMPANY_ASSIGN_SIGNATORY_DONE]:
          componentEvents.COMPANY_MANAGEMENT_SIGNATORY_UPDATED,
      })}
    />
  )
}
