import { useTranslation } from 'react-i18next'
import { useEmployeesGetSuspense } from '@gusto/embedded-api/react-query/employeesGet'
import { GetV1EmployeesQueryParamInclude } from '@gusto/embedded-api/models/operations/getv1employees'
import DOMPurify from 'dompurify'
import { useMemo } from 'react'
import { BaseComponent, useBase, type BaseComponentInterface } from '@/components/Base'
import { Flex, ActionsLayout } from '@/components/Common'
import { useComponentContext } from '@/contexts/ComponentAdapter/useComponentContext'
import { useI18n } from '@/i18n'
import { componentEvents } from '@/shared/constants'
import { useComponentDictionary } from '@/i18n/I18n'
import ArrowRightIcon from '@/assets/icons/icon-arrow-right.svg?react'

/**
 * Props for the {@link Landing} component.
 *
 * @public
 */
export interface LandingProps extends BaseComponentInterface<'Employee.Landing'> {
  /** UUID of the employee entering the self-onboarding flow. */
  employeeId: string
  /**
   * @deprecated
   * UUID of the company the employee belongs to.
   */
  companyId?: string
}

/**
 * Landing page for the employee self-onboarding flow. Displays a welcome
 * message and the list of onboarding steps the employee needs to complete.
 *
 * @public
 */
export function Landing(props: LandingProps) {
  return (
    <BaseComponent {...props}>
      <Root {...props}>{props.children}</Root>
    </BaseComponent>
  )
}

const Root = ({ employeeId, className, dictionary }: LandingProps) => {
  useI18n('Employee.Landing')
  useComponentDictionary('Employee.Landing', dictionary)
  const { onEvent } = useBase()
  const Components = useComponentContext()

  const {
    data: { employeeShow: employee },
  } = useEmployeesGetSuspense({
    employeeId,
    include: [GetV1EmployeesQueryParamInclude.CompanyName],
  })
  const sanitizedFirstName = useMemo(
    () => DOMPurify.sanitize(employee?.firstName ?? ''),
    [employee],
  )
  const sanitizedCompanyName = useMemo(
    () => DOMPurify.sanitize(employee?.companyName ?? ''),
    [employee],
  )

  const { t } = useTranslation('Employee.Landing')

  return (
    <section className={className}>
      <Components.Box
        footer={
          <ActionsLayout>
            <Components.Button
              variant="secondary"
              onClick={() => {
                onEvent(componentEvents.EMPLOYEE_SELF_ONBOARDING_START)
              }}
            >
              {t('getStartedCta')}
              <ArrowRightIcon aria-hidden />
            </Components.Button>
          </ActionsLayout>
        }
      >
        <Flex alignItems="center" flexDirection="column" gap={32}>
          <Flex flexDirection="column" gap={4}>
            <Components.Heading as="h2">
              {t('landingSubtitle', {
                firstName: sanitizedFirstName,
                companyName: sanitizedCompanyName,
                interpolation: { escapeValue: false },
              })}
            </Components.Heading>
            <Components.Text variant="supporting">{t('landingDescription')}</Components.Text>
          </Flex>
          <Flex flexDirection="column" gap={8}>
            <Components.Heading as="h3">{t('stepsSubtitle')}</Components.Heading>
            <Components.UnorderedList
              items={[t('steps.personalInfo'), t('steps.taxInfo'), t('steps.bankInfo')]}
            />
          </Flex>
        </Flex>
      </Components.Box>
    </section>
  )
}
