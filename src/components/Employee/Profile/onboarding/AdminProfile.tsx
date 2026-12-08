import { useState, useMemo, useEffect } from 'react'
import { FormProvider, useForm, useWatch } from 'react-hook-form'
import { Trans, useTranslation } from 'react-i18next'
import classNames from 'classnames'
import { type Employee } from '@gusto/embedded-api/models/components/employee'
import { useEmployeeDetailsForm } from '../shared/useEmployeeDetailsForm'
import type { EmployeeDetailsOptionalFieldsToRequire } from '../shared/useEmployeeDetailsForm'
import { useCurrentHomeAddressForm } from '../shared/useHomeAddressForm'
import { useCurrentWorkAddressForm } from '../shared/useWorkAddressForm'
import type { UseEmployeeDetailsFormReady } from '../shared/useEmployeeDetailsForm'
import type { UseHomeAddressFormReady } from '../shared/useHomeAddressForm'
import type { UseWorkAddressFormReady } from '../shared/useWorkAddressForm'
import styles from './AdminProfile.module.scss'
import type { ProfileProps } from './Profile'
import { SDKFormProvider } from '@/partner-hook-utils/form/SDKFormProvider'
import { composeSubmitHandler } from '@/partner-hook-utils/form/composeSubmitHandler'
import { composeErrorHandler } from '@/partner-hook-utils/composeErrorHandler'
import { Grid } from '@/components/Common/Grid/Grid'
import { ActionsLayout, DatePickerField, Flex } from '@/components/Common'
import { Form } from '@/components/Common/Form'
import { BaseLayout } from '@/components/Base'
import { useI18n } from '@/i18n'
import { componentEvents, EmployeeOnboardingStatus, type EventType } from '@/shared/constants'
import { useComponentContext } from '@/contexts/ComponentAdapter/useComponentContext'
import { useComponentDictionary } from '@/i18n/I18n'
import type { LoaderComponentType } from '@/components/Base'
import { useFeature } from '@/contexts/FeaturesProvider/useFeature'

const checkHasCompletedSelfOnboarding = (employee?: Employee) => {
  return (
    employee?.onboarded === true ||
    employee?.onboardingStatus === EmployeeOnboardingStatus.ONBOARDING_COMPLETED ||
    employee?.onboardingStatus === EmployeeOnboardingStatus.SELF_ONBOARDING_AWAITING_ADMIN_REVIEW ||
    employee?.onboardingStatus === EmployeeOnboardingStatus.SELF_ONBOARDING_COMPLETED_BY_EMPLOYEE
  )
}

function computeOptionalFieldsToRequire(
  selfOnboardingActive: boolean,
): EmployeeDetailsOptionalFieldsToRequire {
  if (selfOnboardingActive) {
    return {
      create: ['email'],
      update: ['firstName', 'lastName', 'email'],
    }
  }
  return {
    create: ['email', 'dateOfBirth', 'ssn'],
    update: ['firstName', 'lastName', 'email', 'dateOfBirth', 'ssn'],
  }
}

/** @internal */
export function AdminProfile({
  companyId,
  employeeId,
  defaultValues,
  className = '',
  dictionary,
  onEvent,
  LoaderComponent,
}: ProfileProps) {
  useI18n('Employee.Profile')
  useI18n('Employee.HomeAddress')
  useComponentDictionary('Employee.Profile', dictionary)
  const isSelfOnboardingEnabled = useFeature('employeeSelfOnboarding')

  const [resolvedEmployeeId, setResolvedEmployeeId] = useState(employeeId)
  const isCreateMode = !resolvedEmployeeId

  const createModeSelfOnboarding =
    isCreateMode && isSelfOnboardingEnabled && (defaultValues?.inviteEmployeeDefault ?? false)

  const [selfOnboardingActive, setSelfOnboardingActive] = useState(createModeSelfOnboarding)

  const optionalFieldsToRequire = useMemo(
    () => computeOptionalFieldsToRequire(selfOnboardingActive),
    [selfOnboardingActive],
  )

  const employeeDetailsDefaults = useMemo(
    () => ({
      ...defaultValues?.employee,
      ...(isCreateMode && { selfOnboarding: createModeSelfOnboarding }),
    }),
    [defaultValues, isCreateMode, createModeSelfOnboarding],
  )

  const employeeDetails = useEmployeeDetailsForm({
    companyId,
    employeeId: resolvedEmployeeId,
    withSelfOnboardingField: isSelfOnboardingEnabled,
    optionalFieldsToRequire,
    defaultValues: employeeDetailsDefaults,
    shouldFocusError: false,
  })

  const homeAddress = useCurrentHomeAddressForm({
    employeeId: resolvedEmployeeId ?? '',
    withEffectiveDateField: false,
    defaultValues: {
      street1: defaultValues?.homeAddress?.street1,
      street2: defaultValues?.homeAddress?.street2,
      city: defaultValues?.homeAddress?.city,
      state: defaultValues?.homeAddress?.state,
      zip: defaultValues?.homeAddress?.zip,
    },
    shouldFocusError: false,
  })

  const workAddress = useCurrentWorkAddressForm({
    companyId,
    employeeId: resolvedEmployeeId ?? '',
    withEffectiveDateField: false,
    shouldFocusError: false,
  })

  if (employeeDetails.isLoading || homeAddress.isLoading || workAddress.isLoading) {
    const loadingErrorHandling = composeErrorHandler([employeeDetails, homeAddress, workAddress])
    return (
      <BaseLayout isLoading error={loadingErrorHandling.errors} LoaderComponent={LoaderComponent} />
    )
  }

  return (
    <AdminProfileReady
      employeeDetails={employeeDetails}
      homeAddress={homeAddress}
      workAddress={workAddress}
      isCreateMode={isCreateMode}
      employeeId={employeeId}
      setResolvedEmployeeId={setResolvedEmployeeId}
      setSelfOnboardingActive={setSelfOnboardingActive}
      onEvent={onEvent}
      className={className}
      LoaderComponent={LoaderComponent}
    />
  )
}

interface AdminProfileReadyProps {
  employeeDetails: UseEmployeeDetailsFormReady
  homeAddress: UseHomeAddressFormReady
  workAddress: UseWorkAddressFormReady
  isCreateMode: boolean
  employeeId?: string
  setResolvedEmployeeId: (id: string) => void
  setSelfOnboardingActive: (active: boolean) => void
  onEvent: (event: EventType, data?: unknown) => void
  className: string
  LoaderComponent?: LoaderComponentType
}

function AdminProfileReady({
  employeeDetails,
  homeAddress,
  workAddress,
  isCreateMode,
  employeeId,
  setResolvedEmployeeId,
  setSelfOnboardingActive,
  onEvent,
  className,
  LoaderComponent,
}: AdminProfileReadyProps) {
  const { t } = useTranslation('Employee.Profile')
  const { t: tHome } = useTranslation('Employee.HomeAddress')
  const { t: tCommon } = useTranslation('common')
  const Components = useComponentContext()

  const employee = employeeDetails.data.employee ?? undefined
  const completedSelfOnboarding = checkHasCompletedSelfOnboarding(employee)

  const startDateForm = useForm<{ startDate: string }>({
    defaultValues: { startDate: employee?.jobs?.[0]?.hireDate ?? '' },
    mode: 'onSubmit',
    shouldFocusError: false,
  })

  const EmployeeFields = employeeDetails.form.Fields
  const HomeAddressFields = homeAddress.form.Fields
  const WorkAddressFields = workAddress.form.Fields

  const watchedSelfOnboarding = useWatch({
    control: employeeDetails.form.hookFormInternals.formMethods.control,
    name: 'selfOnboarding',
  })

  useEffect(() => {
    setSelfOnboardingActive(watchedSelfOnboarding)
  }, [watchedSelfOnboarding, setSelfOnboardingActive])

  const shouldShowHomeAddress = !watchedSelfOnboarding || completedSelfOnboarding
  const shouldShowSsnDob = !watchedSelfOnboarding || completedSelfOnboarding

  const activeForms = [
    employeeDetails,
    ...(shouldShowHomeAddress ? [homeAddress] : []),
    workAddress,
    startDateForm,
  ]

  const { handleSubmit, errorHandling } = composeSubmitHandler(activeForms, async () => {
    const employeeResult = await employeeDetails.actions.onSubmit({
      onEmployeeCreated: emp => {
        onEvent(componentEvents.EMPLOYEE_CREATED, emp)
      },
      onEmployeeUpdated: emp => {
        onEvent(componentEvents.EMPLOYEE_UPDATED, emp)
      },
      onOnboardingStatusUpdated: status => {
        onEvent(componentEvents.EMPLOYEE_ONBOARDING_STATUS_UPDATED, status)
      },
    })
    if (!employeeResult) return

    const newEmployeeId = employeeResult.data.uuid
    const enteredStartDate = startDateForm.getValues('startDate')

    if (shouldShowHomeAddress) {
      const homeResult = await homeAddress.actions.onSubmit({
        employeeId: newEmployeeId,
      })
      if (!homeResult) {
        if (!employeeId) setResolvedEmployeeId(newEmployeeId)
        return
      }
      if (homeResult.mode === 'create') {
        onEvent(componentEvents.EMPLOYEE_HOME_ADDRESS_CREATED, homeResult.data)
      } else {
        onEvent(componentEvents.EMPLOYEE_HOME_ADDRESS_UPDATED, homeResult.data)
      }
    }

    const workResult = await workAddress.actions.onSubmit(
      {
        onWorkAddressCreated: wa => {
          onEvent(componentEvents.EMPLOYEE_WORK_ADDRESS_CREATED, wa)
        },
        onWorkAddressUpdated: wa => {
          onEvent(componentEvents.EMPLOYEE_WORK_ADDRESS_UPDATED, wa)
        },
      },
      {
        employeeId: newEmployeeId,
        effectiveDate: isCreateMode ? enteredStartDate || undefined : undefined,
      },
    )
    if (!workResult) {
      if (!employeeId) setResolvedEmployeeId(newEmployeeId)
      return
    }

    onEvent(componentEvents.EMPLOYEE_PROFILE_DONE, {
      ...employeeResult.data,
      startDate: enteredStartDate,
    })
  })

  const isPending =
    employeeDetails.status.isPending || homeAddress.status.isPending || workAddress.status.isPending

  const watchedCourtesyWithholding =
    homeAddress.form.hookFormInternals.formMethods.watch('courtesyWithholding')

  return (
    <section className={classNames(styles.container, className)}>
      <BaseLayout error={errorHandling.errors} LoaderComponent={LoaderComponent}>
        <Form onSubmit={handleSubmit}>
          <Grid gridTemplateColumns="1fr" gap={24}>
            <Flex flexDirection="column" gap={4}>
              <Components.Heading as="h2">{t('title')}</Components.Heading>
              <Components.Text variant="supporting">{t('description')}</Components.Text>
            </Flex>

            {EmployeeFields.SelfOnboarding && (
              <Components.Box>
                <EmployeeFields.SelfOnboarding
                  label={t('selfOnboardingLabel')}
                  description={t('selfOnboardingDescription')}
                  formHookResult={employeeDetails}
                />
              </Components.Box>
            )}
            <Grid
              gap={{
                base: 20,
                // eslint-disable-next-line @typescript-eslint/no-deprecated
                small: 8,
              }}
              gridTemplateColumns={{
                base: '1fr',
                // eslint-disable-next-line @typescript-eslint/no-deprecated
                small: ['1fr', 200],
              }}
            >
              <EmployeeFields.FirstName
                label={t('firstName')}
                formHookResult={employeeDetails}
                validationMessages={{
                  REQUIRED: t('validations.firstName'),
                  INVALID_NAME: t('validations.firstName'),
                }}
              />
              <EmployeeFields.MiddleInitial
                label={t('middleInitial')}
                formHookResult={employeeDetails}
              />
            </Grid>
            <EmployeeFields.LastName
              label={t('lastName')}
              formHookResult={employeeDetails}
              validationMessages={{
                REQUIRED: t('validations.lastName'),
                INVALID_NAME: t('validations.lastName'),
              }}
            />

            <SDKFormProvider formHookResult={workAddress}>
              <WorkAddressFields.Location
                label={t('workAddress')}
                description={t('workAddressDescription')}
                placeholder={t('workAddressPlaceholder')}
                validationMessages={{ REQUIRED: t('validations.location', { ns: 'common' }) }}
              />
            </SDKFormProvider>

            <FormProvider {...startDateForm}>
              <DatePickerField
                name="startDate"
                label={t('startDateLabel')}
                description={t('startDateDescription')}
                isRequired
                errorMessage={t('validations.startDate')}
              />
            </FormProvider>

            <EmployeeFields.Email
              label={t('email')}
              description={t('emailDescription')}
              formHookResult={employeeDetails}
              validationMessages={{
                REQUIRED: t('validations.email'),
                INVALID_EMAIL: t('validations.email'),
              }}
            />

            {shouldShowSsnDob && (
              <>
                <EmployeeFields.Ssn
                  label={t('ssnLabel')}
                  formHookResult={employeeDetails}
                  validationMessages={{
                    INVALID_SSN: t('validations.ssn', { ns: 'common' }),
                    REQUIRED: t('validations.ssnRequired', { ns: 'common' }),
                  }}
                />
                <EmployeeFields.DateOfBirth
                  label={t('dobLabel')}
                  formHookResult={employeeDetails}
                  validationMessages={{ REQUIRED: t('validations.dob', { ns: 'common' }) }}
                />
              </>
            )}

            {shouldShowHomeAddress && (
              <SDKFormProvider formHookResult={homeAddress}>
                <Flex flexDirection="column" gap={4}>
                  <Components.Heading as="h2">{tHome('formTitle')}</Components.Heading>
                  <Components.Text variant="supporting">{tHome('desc')}</Components.Text>
                </Flex>

                <Grid
                  gridTemplateColumns={{
                    base: '1fr',
                    // eslint-disable-next-line @typescript-eslint/no-deprecated
                    small: ['1fr', '1fr'],
                  }}
                  gap={20}
                >
                  <HomeAddressFields.Street1
                    label={tHome('street1')}
                    validationMessages={{ REQUIRED: tHome('validations.street1') }}
                  />
                  <HomeAddressFields.Street2 label={tHome('street2')} />
                  <HomeAddressFields.City
                    label={tHome('city')}
                    validationMessages={{ REQUIRED: tHome('validations.city') }}
                  />
                  <HomeAddressFields.State
                    label={tHome('state')}
                    placeholder={tHome('statePlaceholder')}
                    validationMessages={{ REQUIRED: tHome('validations.state') }}
                    getOptionLabel={(abbr: string) =>
                      tCommon(`statesHash.${abbr}`, { defaultValue: abbr })
                    }
                  />
                  <HomeAddressFields.Zip
                    label={tHome('zip')}
                    validationMessages={{
                      REQUIRED: tHome('validations.zip'),
                      INVALID_ZIP: tHome('validations.zip'),
                    }}
                  />
                </Grid>
                <HomeAddressFields.CourtesyWithholding
                  label={tHome('courtesyWithholdingLabel')}
                  description={
                    <>
                      {tHome('courtesyWithholdingDescription')}
                      <Trans
                        t={tHome}
                        i18nKey="learnMoreCta"
                        components={{
                          LearnMoreLink: <Components.Link />,
                        }}
                      />
                    </>
                  }
                />
                {watchedCourtesyWithholding && (
                  <Components.Alert label={tHome('withholdingTitle')} status="warning">
                    <Trans t={tHome} i18nKey="withholdingNote" />
                  </Components.Alert>
                )}
              </SDKFormProvider>
            )}
          </Grid>
          <ActionsLayout>
            <Components.Button type="submit" isLoading={isPending}>
              {t('submitCta')}
            </Components.Button>
          </ActionsLayout>
        </Form>
      </BaseLayout>
    </section>
  )
}
