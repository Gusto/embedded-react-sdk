import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { FormProvider, useForm } from 'react-hook-form'
import type { TaxRequirement } from '@gusto/embedded-api/models/components/taxrequirement'
import type { TaxRequirementMetadata } from '@gusto/embedded-api/models/components/taxrequirementmetadata'
import { QuestionInput } from './TaxInputs'
import { GustoTestProvider } from '@/test/GustoTestApiProvider'

function TestForm({
  requirement,
  isRequired,
}: {
  requirement: TaxRequirement
  isRequired?: boolean
}) {
  const methods = useForm({ defaultValues: { [requirement.key as string]: requirement.value } })
  return (
    <GustoTestProvider>
      <FormProvider {...methods}>
        <QuestionInput
          requirement={requirement}
          questionType={requirement.metadata?.type ?? 'text'}
          isRequired={isRequired}
        />
      </FormProvider>
    </GustoTestProvider>
  )
}

describe('TaxInputs', () => {
  describe('account_number question type', () => {
    it('renders metadata.prefix as a start adornment ahead of the masked value', () => {
      render(
        <TestForm
          requirement={{
            key: 'ein',
            label: 'EIN suffix',
            value: null,
            metadata: { type: 'account_number', mask: '##', prefix: 'XXXXX1234' },
          }}
        />,
      )

      expect(screen.getByText('XXXXX1234')).toBeInTheDocument()
      expect(screen.getByLabelText('EIN suffix')).toHaveAttribute('placeholder', '##')
    })

    it('renders normally, without a start adornment, when metadata.prefix is null', () => {
      render(
        <TestForm
          requirement={{
            key: 'ubi',
            label: 'UBI number',
            value: null,
            metadata: { type: 'account_number', mask: '### ### ###', prefix: null },
          }}
        />,
      )

      expect(screen.getByLabelText('UBI number')).toHaveAttribute('placeholder', '### ### ###')
    })
  })

  describe('company requirements', () => {
    const requirementTypes: Array<{ name: string; metadata: TaxRequirementMetadata }> = [
      { name: 'text', metadata: { type: 'text' } },
      { name: 'account_number', metadata: { type: 'account_number', mask: '###' } },
      { name: 'currency', metadata: { type: 'currency' } },
      { name: 'percent', metadata: { type: 'percent' } },
      { name: 'select', metadata: { type: 'select', options: [{ label: 'One', value: '1' }] } },
      {
        name: 'radio',
        metadata: {
          type: 'radio',
          options: [
            { label: 'Yes', value: true },
            { label: 'No', value: false },
          ],
        },
      },
      {
        name: 'tax_rate chosen from a list of rates',
        metadata: { type: 'tax_rate', validation: { type: 'one_of', rates: ['0.01', '0.02'] } },
      },
      {
        name: 'tax_rate within a range',
        metadata: { type: 'tax_rate', validation: { type: 'min_max', min: '0.01', max: '0.05' } },
      },
      {
        name: 'workers_compensation_rate',
        metadata: {
          type: 'workers_compensation_rate',
          rateType: 'percent',
          riskClassCode: '0101',
          riskClassDescription: 'Clerical',
        },
      },
    ]

    function isMarkedRequired() {
      const label = screen.getByText('Requirement')
      const control = screen.getByLabelText('Requirement')
      return (
        label.hasAttribute('data-required') ||
        control.hasAttribute('required') ||
        control.getAttribute('aria-required') === 'true'
      )
    }

    it.each(requirementTypes)('does not mark a $name requirement as required', ({ metadata }) => {
      render(
        <TestForm
          requirement={{ key: 'requirement', label: 'Requirement', value: null, metadata }}
        />,
      )

      expect(isMarkedRequired()).toBe(false)
    })

    it.each(requirementTypes)(
      'marks a $name requirement as required when asked',
      ({ metadata }) => {
        render(
          <TestForm
            requirement={{ key: 'requirement', label: 'Requirement', value: null, metadata }}
            isRequired
          />,
        )

        expect(isMarkedRequired()).toBe(true)
      },
    )
  })
})
