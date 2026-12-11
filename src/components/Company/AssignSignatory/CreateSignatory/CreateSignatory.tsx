import { FormProvider, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import classNames from 'classnames'
import { RFCDate } from '@gusto/embedded-api/types/rfcdate'
import { useSignatoriesListSuspense } from '@gusto/embedded-api/react-query/signatoriesList'
import { useSignatoriesCreateMutation } from '@gusto/embedded-api/react-query/signatoriesCreate'
import { useSignatoriesUpdateMutation } from '@gusto/embedded-api/react-query/signatoriesUpdate'
import { useSignatoriesDeleteMutation } from '@gusto/embedded-api/react-query/signatoriesDelete'
import { normalizeSignatoryTitle } from '../shared/signatoryTitle'
import { type CreateSignatoryInputs } from './CreateSignatoryForm'
import { CreateSignatoryForm } from './CreateSignatoryForm'
import { Actions } from './Actions'
import styles from './CreateSignatory.module.scss'
import type { CreateSignatoryDefaultValues } from './useCreateSignatory'
import { CreateSignatoryProvider } from './useCreateSignatory'
import { generateCreateSignatorySchema } from './Schema'
import { Form } from '@/components/Common/Form'
import { useI18n } from '@/i18n'
import { useBase, BaseComponent, type BaseComponentInterface } from '@/components/Base'
import { Flex } from '@/components/Common'
import { companyEvents } from '@/shared/constants'
import { formatDateToStringDate, normalizeToDate } from '@/helpers/dateFormatting'
import { commonMasks, useMaskedTransform } from '@/helpers/mask'
import { ensureRequired } from '@/helpers/ensureRequired'

/**
 * Props for {@link CreateSignatory}.
 *
 * @public
 */
export interface CreateSignatoryProps extends BaseComponentInterface<'Company.AssignSignatory'> {
  /** Identifier of the company the signatory belongs to. */
  companyId: string
  /** Identifier of an existing signatory. When provided and matching an existing signatory on the company, the form pre-populates with their information for editing. */
  signatoryId?: string
  /** Initial values for the form fields. Ignored for fields where a value is already available from the signatory record. */
  defaultValues?: CreateSignatoryDefaultValues
}

/**
 * Standalone form for creating or editing a company signatory, including name, contact details, SSN, date of birth, and home address.
 *
 * @events
 * | Event | Description | Data |
 * | ----- | ----------- | ---- |
 * | `company/signatory/created` | A new signatory was created successfully | The created signatory record |
 * | `company/signatory/updated` | An existing signatory was updated successfully | The updated signatory record |
 * | `company/signatory/createSignatory/done` | The create-signatory flow completed | — |
 *
 * @param props - See {@link CreateSignatoryProps}.
 * @returns The create signatory form.
 * @public
 */
export function CreateSignatory(props: CreateSignatoryProps) {
  return (
    <BaseComponent {...props}>
      <Root {...props}>{props.children}</Root>
    </BaseComponent>
  )
}

function Root({
  companyId,
  signatoryId,
  defaultValues,
  className,
  children,
}: CreateSignatoryProps) {
  useI18n('Company.AssignSignatory')
  const { onEvent, baseSubmitHandler } = useBase()
  const transformPhone = useMaskedTransform(commonMasks.phoneMask)

  const {
    data: { signatories: signatoryList },
  } = useSignatoriesListSuspense({
    companyUuid: companyId,
  })
  const signatories = ensureRequired(signatoryList)

  const currentSignatory = signatories.find(signatory => signatory.uuid === signatoryId)

  const createSignatoryMutation = useSignatoriesCreateMutation()
  const updateSignatoryMutation = useSignatoriesUpdateMutation()
  const deleteSignatoryMutation = useSignatoriesDeleteMutation()

  const defaultBirthday = normalizeToDate(currentSignatory?.birthday ?? defaultValues?.birthday)

  const createSignatoryDefaultValues = {
    firstName: currentSignatory?.firstName ?? defaultValues?.firstName ?? '',
    lastName: currentSignatory?.lastName ?? defaultValues?.lastName ?? '',
    email: currentSignatory?.email ?? defaultValues?.email ?? '',
    title: normalizeSignatoryTitle(currentSignatory?.title ?? defaultValues?.title ?? ''),
    phone: transformPhone(currentSignatory?.phone ?? defaultValues?.phone ?? ''),
    ssn: currentSignatory?.hasSsn ? '' : defaultValues?.ssn,
    street1: currentSignatory?.homeAddress?.street1 ?? defaultValues?.street1,
    street2: currentSignatory?.homeAddress?.street2 ?? defaultValues?.street2,
    city: currentSignatory?.homeAddress?.city ?? defaultValues?.city,
    state: currentSignatory?.homeAddress?.state ?? defaultValues?.state,
    zip: currentSignatory?.homeAddress?.zip ?? defaultValues?.zip,
    ...(defaultBirthday ? { birthday: defaultBirthday } : {}),
  }

  const formMethods = useForm<CreateSignatoryInputs>({
    resolver: zodResolver(generateCreateSignatorySchema(currentSignatory?.hasSsn)),
    defaultValues: createSignatoryDefaultValues,
  })

  const onSubmit = async (data: CreateSignatoryInputs) => {
    await baseSubmitHandler(data, async payload => {
      const { street1, street2, city, state, zip, birthday, email, ssn, ...signatoryData } = payload

      const birthdayString = formatDateToStringDate(birthday) || ''
      const commonData = {
        ...signatoryData,
        birthday: new RFCDate(birthdayString),
        homeAddress: {
          street1,
          street2,
          city,
          state,
          zip,
        },
      }

      if (currentSignatory) {
        const updateSignatoryResponse = await updateSignatoryMutation.mutateAsync({
          request: {
            companyUuid: companyId,
            signatoryUuid: currentSignatory.uuid,
            signatoryUpdateRequest: {
              version: ensureRequired(currentSignatory.version),
              ...(ssn ? { ssn } : {}),
              ...commonData,
            },
          },
        })

        onEvent(companyEvents.COMPANY_SIGNATORY_UPDATED, updateSignatoryResponse.signatory)
      } else {
        if (signatories[0]?.uuid) {
          await deleteSignatoryMutation.mutateAsync({
            request: {
              companyUuid: companyId,
              signatoryUuid: signatories[0].uuid,
            },
          })
        }
        const createSignatoryResponse = await createSignatoryMutation.mutateAsync({
          request: {
            companyUuid: companyId,
            signatoryCreateRequest: {
              email,
              ssn: ssn || '',
              ...commonData,
            },
          },
        })
        onEvent(companyEvents.COMPANY_SIGNATORY_CREATED, createSignatoryResponse.signatory)
      }
      onEvent(companyEvents.COMPANY_CREATE_SIGNATORY_DONE)
    })
  }

  return (
    <section className={classNames(styles.container, className)}>
      <CreateSignatoryProvider
        value={{
          isPending:
            createSignatoryMutation.isPending ||
            deleteSignatoryMutation.isPending ||
            updateSignatoryMutation.isPending,
          currentSignatory,
        }}
      >
        <FormProvider {...formMethods}>
          <Form onSubmit={formMethods.handleSubmit(onSubmit)}>
            <Flex flexDirection="column" gap={32}>
              {children ? (
                children
              ) : (
                <>
                  <CreateSignatoryForm />
                  <Actions />
                </>
              )}
            </Flex>
          </Form>
        </FormProvider>
      </CreateSignatoryProvider>
    </section>
  )
}
