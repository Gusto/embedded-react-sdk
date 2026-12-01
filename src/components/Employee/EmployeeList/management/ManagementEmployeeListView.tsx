import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { OnboardingStatus } from '@gusto/embedded-api/models/operations/putv1employeesemployeeidonboardingstatus'
import type { UseEmployeeListResult, EmployeeWithActions } from '../shared/useEmployeeList'
import { DataView, EmptyData, useDataView, VisuallyHidden } from '@/components/Common'
import { Flex } from '@/components/Common/Flex/Flex'
import { useComponentContext } from '@/contexts/ComponentAdapter/useComponentContext'
import { HamburgerMenu } from '@/components/Common/HamburgerMenu'
import { EmployeeOnboardingStatusBadge } from '@/components/Common/OnboardingStatusBadge'
import PencilSvg from '@/assets/icons/pencil.svg?react'
import TrashCanSvg from '@/assets/icons/trashcan.svg?react'
import EyeSvg from '@/assets/icons/eye.svg?react'
import XCircleSvg from '@/assets/icons/x-circle.svg?react'
import { firstLastName } from '@/helpers/formattedStrings'
import { formatDateLong, formatDateLongWithYear } from '@/helpers/dateFormatting'
import { EmployeeOnboardingStatus } from '@/shared/constants'
import PlusCircleIcon from '@/assets/icons/plus-circle.svg?react'

type EmployeeTab = 'active' | 'onboarding' | 'dismissed'

/** @internal */
export interface ManagementEmployeeListViewProps extends Pick<
  Extract<UseEmployeeListResult, { isLoading: false }>,
  'pagination' | 'status'
> {
  employees: EmployeeWithActions[]
  isFetching: boolean
  selectedTab: EmployeeTab
  onTabChange: (tab: EmployeeTab) => void
  onEdit: (employeeId: string) => void
  onContinueOnboarding: (employeeId: string, onboardingStatus?: OnboardingStatus) => void
  onReview: (employeeId: string) => Promise<void>
  onCancelSelfOnboarding: (employeeId: string) => Promise<void>
  onDismiss: (employeeId: string) => void
  onDelete: (employeeId: string) => Promise<void>
  onAddEmployee: () => void
  /** CSS class name applied to the root element. */
  className?: string
}

/** @internal */
export function ManagementEmployeeListView({
  selectedTab,
  onTabChange,
  employees,
  isFetching,
  status,
  onEdit,
  onContinueOnboarding,
  onReview,
  onCancelSelfOnboarding,
  onDismiss,
  onDelete,
  onAddEmployee,
  pagination,
  className,
}: ManagementEmployeeListViewProps) {
  const { t } = useTranslation('Employee.ManagementEmployeeList')
  const Components = useComponentContext()
  const [employeeToDelete, setEmployeeToDelete] = useState<string | null>(null)
  const [employeeToCancelSelfOnboarding, setEmployeeToCancelSelfOnboarding] =
    useState<EmployeeWithActions | null>(null)

  const {
    handleNextPage,
    handleFirstPage,
    handleLastPage,
    handlePreviousPage,
    handleItemsPerPageChange,
    currentPage,
    totalPages,
    totalCount,
    itemsPerPage,
  } = pagination

  const tabs = [
    {
      id: 'active',
      label: t('tabs.active'),
      content: null,
    },
    {
      id: 'onboarding',
      label: t('tabs.onboarding'),
      content: null,
    },
    {
      id: 'dismissed',
      label: t('tabs.dismissed'),
      content: null,
    },
  ]

  const getColumns = () => {
    const nameColumn = {
      key: 'name',
      title: t('nameLabel'),
      render: (employee: EmployeeWithActions) => {
        return firstLastName({
          first_name: employee.firstName,
          last_name: employee.lastName,
        })
      },
    }

    const jobTitleColumn = {
      key: 'jobTitle',
      title: t('jobTitleLabel'),
      render: (employee: EmployeeWithActions) => {
        return employee.primaryJob?.title ?? '-'
      },
    }

    if (selectedTab === 'active') {
      const pendingDismissalColumn = {
        key: 'pendingDismissal',
        title: <VisuallyHidden>{t('pendingDismissalLabel')}</VisuallyHidden>,
        render: (employee: EmployeeWithActions) => {
          if (!employee.pendingDismissalDate) return null

          return (
            <Components.Badge status="info">
              {t('pendingDismissalBadge', { date: formatDateLong(employee.pendingDismissalDate) })}
            </Components.Badge>
          )
        },
      }

      return [nameColumn, jobTitleColumn, pendingDismissalColumn]
    }

    if (selectedTab === 'onboarding') {
      return [
        nameColumn,
        {
          key: 'startDate',
          title: t('startDateLabel'),
          render: (employee: EmployeeWithActions) => {
            const formattedDate = formatDateLongWithYear(employee.primaryJob?.hireDate)
            return formattedDate || '-'
          },
        },
        jobTitleColumn,
        {
          key: 'status',
          title: t('statusLabel'),
          render: (employee: EmployeeWithActions) => (
            <EmployeeOnboardingStatusBadge
              onboarded={employee.onboarded}
              onboardingStatus={employee.onboardingStatus}
            />
          ),
        },
      ]
    }

    return [
      nameColumn,
      jobTitleColumn,
      {
        key: 'lastDay',
        title: t('lastDayLabel'),
        render: (employee: EmployeeWithActions) => {
          const termination = employee.terminations?.[0]
          const formattedDate = formatDateLongWithYear(termination?.effectiveDate)
          return formattedDate || '-'
        },
      },
    ]
  }

  const { ...dataViewProps } = useDataView({
    data: employees,
    columns: getColumns(),
    itemMenu: employee => {
      const menuItems = []

      if (employee.allowedActions.includes('manage')) {
        menuItems.push({
          label: t('editCta'),
          onClick: () => {
            onEdit(employee.uuid)
          },
          icon: <PencilSvg aria-hidden />,
        })
      } else {
        if (employee.allowedActions.includes('edit')) {
          const isAwaitingAdminReview =
            employee.onboardingStatus ===
            EmployeeOnboardingStatus.SELF_ONBOARDING_AWAITING_ADMIN_REVIEW

          menuItems.push({
            label: isAwaitingAdminReview ? t('reviewCta') : t('continueOnboardingCta'),
            onClick: () => {
              onContinueOnboarding(employee.uuid, employee.onboardingStatus ?? undefined)
            },
            icon: isAwaitingAdminReview ? <EyeSvg aria-hidden /> : <PencilSvg aria-hidden />,
          })
        }

        if (employee.allowedActions.includes('review')) {
          menuItems.push({
            label: t('reviewCta'),
            onClick: () => {
              void onReview(employee.uuid)
            },
            isDisabled: status.isPending,
            icon: <EyeSvg aria-hidden />,
          })
        }

        if (employee.allowedActions.includes('cancel_self_onboarding')) {
          menuItems.push({
            label: t('cancelSelfOnboardingCta'),
            onClick: () => {
              setEmployeeToCancelSelfOnboarding(employee)
            },
            icon: <XCircleSvg aria-hidden />,
          })
        }

        if (employee.allowedActions.includes('delete')) {
          menuItems.push({
            label: t('cancelCta'),
            onClick: () => {
              setEmployeeToDelete(employee.uuid)
            },
            icon: <TrashCanSvg aria-hidden />,
          })
        }
      }

      if (employee.allowedActions.includes('dismiss')) {
        menuItems.push({
          label: t('dismissCta'),
          onClick: () => {
            onDismiss(employee.uuid)
          },
          icon: <TrashCanSvg aria-hidden />,
        })
      }

      if (menuItems.length === 0) {
        return null
      }

      return (
        <HamburgerMenu
          items={menuItems}
          triggerLabel={t('hamburgerTitle', {
            name: firstLastName({ first_name: employee.firstName, last_name: employee.lastName }),
            interpolation: { escapeValue: false },
          })}
        />
      )
    },
    isFetching,
    pagination: {
      handleNextPage,
      handleFirstPage,
      handleLastPage,
      handlePreviousPage,
      handleItemsPerPageChange,
      currentPage,
      totalPages,
      totalCount,
      itemsPerPage,
    },
    emptyState: () => {
      let title = ''
      let description = ''

      if (selectedTab === 'active') {
        title = t('emptyState.active.title')
        description = t('emptyState.active.description')
      } else if (selectedTab === 'onboarding') {
        title = t('emptyState.onboarding.title')
        description = t('emptyState.onboarding.description')
      } else {
        title = t('emptyState.dismissed.title')
        description = t('emptyState.dismissed.description')
      }

      return <EmptyData title={title} description={description} />
    },
  })

  return (
    <>
      <Flex className={className} flexDirection="column" gap={32}>
        <Flex justifyContent="space-between" alignItems="center">
          <Components.Heading as="h2">{t('title')}</Components.Heading>
          <Components.Button variant="secondary" onClick={onAddEmployee} icon={<PlusCircleIcon />}>
            {t('addEmployeeCta')}
          </Components.Button>
        </Flex>

        <Flex flexDirection="column" gap={0}>
          <Components.Tabs
            tabs={tabs}
            selectedId={selectedTab}
            onSelectionChange={id => {
              onTabChange(id as EmployeeTab)
            }}
            aria-label={t('tabsLabel')}
          />

          <DataView label={t('employeeListLabel')} {...dataViewProps} />
        </Flex>
      </Flex>

      <Components.Dialog
        isOpen={!!employeeToDelete}
        onClose={() => {
          setEmployeeToDelete(null)
        }}
        onPrimaryActionClick={async () => {
          if (employeeToDelete) {
            try {
              await onDelete(employeeToDelete)
              setEmployeeToDelete(null)
            } catch {
              // Keep dialog open on error
            }
          }
        }}
        isPrimaryActionLoading={status.isPending}
        isDestructive
        title={t('deleteDialog.title')}
        primaryActionLabel={t('deleteDialog.confirmCta')}
        closeActionLabel={t('deleteDialog.cancelCta')}
      >
        {t('deleteDialog.description')}
      </Components.Dialog>

      <Components.Dialog
        isOpen={!!employeeToCancelSelfOnboarding}
        onClose={() => {
          setEmployeeToCancelSelfOnboarding(null)
        }}
        onPrimaryActionClick={async () => {
          if (employeeToCancelSelfOnboarding) {
            await onCancelSelfOnboarding(employeeToCancelSelfOnboarding.uuid)
            setEmployeeToCancelSelfOnboarding(null)
          }
        }}
        isPrimaryActionLoading={status.isPending}
        isDestructive
        title={t('cancelSelfOnboardingDialog.title')}
        primaryActionLabel={t('cancelSelfOnboardingDialog.confirmCta')}
        closeActionLabel={t('cancelSelfOnboardingDialog.cancelCta')}
      >
        {t('cancelSelfOnboardingDialog.description', {
          name: firstLastName({
            first_name: employeeToCancelSelfOnboarding?.firstName,
            last_name: employeeToCancelSelfOnboarding?.lastName,
          }),
        })}
      </Components.Dialog>
    </>
  )
}
