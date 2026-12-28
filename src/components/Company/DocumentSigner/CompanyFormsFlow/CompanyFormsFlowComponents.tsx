import { DocumentList } from '../DocumentList'
import type { DocumentSignerContextInterface } from '../shared/useDocumentSigner'
import { useFlow } from '@/components/Flow/useFlow'
import type { BaseComponentInterface } from '@/components/Base'
import { ensureRequired } from '@/helpers/ensureRequired'
import type { GlobalResourceDictionary } from '@/types/Helpers'

/**
 * Props for {@link CompanyFormsFlow}.
 *
 * @public
 */
export interface CompanyFormsFlowProps extends Pick<
  BaseComponentInterface<'Company.DocumentList'>,
  'onEvent' | 'LoaderComponent' | 'FallbackComponent'
> {
  /** The associated company identifier. */
  companyId: string
  /**
   * Identifier of the signatory using this flow. Set it and each outstanding form offers a Sign
   * action; leave it unset and the flow is review-only.
   *
   * Signing stays bound to this value: changing the signatory from the document list never
   * grants the viewer signing rights, because inferring the viewer would let anyone who opens the
   * flow sign the company's federal tax forms.
   */
  viewerSignatoryId?: string
  /**
   * Overrides for the text in this flow, keyed by language and then namespace. Takes the same
   * shape as the `GustoProvider` `dictionary`, so it can reach any screen the flow renders. Every
   * language key is optional; a language left out keeps the SDK's default text.
   */
  dictionary?: Partial<GlobalResourceDictionary>
}

/**
 * The document list as a resting screen.
 *
 * @remarks
 * Drops the Continue button the onboarding list carries: a management surface has no next step
 * to continue to, so the surface hosting the flow supplies the way out. Signing is unaffected:
 * each row's Sign action is gated on the viewer being the signatory.
 *
 * @internal
 */
export function CompanyFormsFlowListContextual() {
  const { companyId, signatoryId, onEvent } = useFlow<DocumentSignerContextInterface>()
  return (
    <DocumentList
      companyId={ensureRequired(companyId)}
      signatoryId={signatoryId}
      onEvent={onEvent}
      showContinueButton={false}
    />
  )
}
