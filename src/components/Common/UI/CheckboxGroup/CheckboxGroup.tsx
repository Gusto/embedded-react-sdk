import { useContext, useId, useRef } from 'react'
import type { Ref } from 'react'
import classNames from 'classnames'
import {
  CheckboxGroup as AriaCheckboxGroup,
  CheckboxGroupStateContext,
  type CheckboxGroupRenderProps,
} from 'react-aria-components'
import { useCheckboxGroupItem } from 'react-aria'
import type { AriaCheckboxProps } from 'react-aria'
import type React from 'react'
import { Checkbox } from '../Checkbox'
import styles from './CheckboxGroup.module.scss'
import type { CheckboxGroupProps } from './CheckboxGroupTypes'
import { CheckboxGroupDefaults } from './CheckboxGroupTypes'
import { applyMissingDefaults } from '@/helpers/applyMissingDefaults'
import { Fieldset } from '@/components/Common/Fieldset'
import { useForkRef } from '@/hooks/useForkRef/useForkRef'

// Checkbox implementation specific to React Aria to get our checkbox to connect
// to their CheckboxGroup component
interface ReactAriaCheckboxProps extends Omit<AriaCheckboxProps, 'value'> {
  label: React.ReactNode
  description?: React.ReactNode
  value: string
  groupState: CheckboxGroupRenderProps['state']
  inputRef?: Ref<HTMLInputElement>
}

function ReactAriaCheckbox({
  label,
  description,
  value,
  groupState,
  inputRef: inputRefFromProps,
  ...props
}: ReactAriaCheckboxProps) {
  const internalInputRef = useRef<HTMLInputElement>(null)
  const handleInputRef = useForkRef(inputRefFromProps, internalInputRef)

  const { inputProps, isSelected, isDisabled, isInvalid } = useCheckboxGroupItem(
    {
      ...props,
      value,
      // Hack to suppress aria-label warning from React Aria. We don't actually
      // use children for the mapping of our checkbox to React Aria and we already
      // configure a label for our checkboxes.
      children: ' ',
      isRequired: false,
    },
    groupState,
    internalInputRef,
  )

  const handleChange = (checked: boolean) => {
    if (checked) {
      groupState.addValue(value)
    } else {
      groupState.removeValue(value)
    }
  }

  return (
    <Checkbox
      label={label}
      inputRef={handleInputRef}
      isDisabled={isDisabled}
      isInvalid={isInvalid}
      description={description}
      onChange={handleChange}
      value={isSelected}
      name={inputProps.name}
    />
  )
}

function ReactAriaCheckboxWrapper(props: Omit<ReactAriaCheckboxProps, 'groupState'>) {
  const groupState = useContext(CheckboxGroupStateContext)
  // We can't render hooks conditionally so we have to use useCheckboxGroupItem above but
  // groupState is only defined if the component is rendered within a CheckboxGroup
  // This wrapper component gets around that by checking if groupState is defined which
  // should always be the case for us since this component is only used within a CheckboxGroup
  return groupState ? <ReactAriaCheckbox groupState={groupState} {...props} /> : null
}

/**
 * Renders a group of related checkboxes that share a single label, description, and error state.
 *
 * @param rawProps - The {@link CheckboxGroupProps} controlling the group's label, options, and selected values.
 * @returns The rendered checkbox group as a fieldset.
 * @internal
 */
export function CheckboxGroup(rawProps: CheckboxGroupProps) {
  const resolvedProps = applyMissingDefaults(rawProps, CheckboxGroupDefaults)
  const {
    label,
    description,
    errorMessage,
    isRequired,
    isInvalid,
    isDisabled,
    options,
    shouldVisuallyHideLabel,
    value,
    onChange,
    className,
    inputRef,
    ...otherProps
  } = resolvedProps
  const legendId = useId()
  return (
    <Fieldset
      legend={label}
      legendId={legendId}
      description={description}
      errorMessage={errorMessage}
      isRequired={isRequired}
      shouldVisuallyHideLegend={shouldVisuallyHideLabel}
      className={classNames(styles.root, className)}
      {...otherProps}
    >
      <AriaCheckboxGroup
        isInvalid={isInvalid}
        isRequired={isRequired}
        validationBehavior="aria"
        value={value}
        onChange={onChange}
        isDisabled={isDisabled}
        aria-labelledby={legendId}
      >
        {options.map(({ value, label, isDisabled, description }, index) => (
          <ReactAriaCheckboxWrapper
            isDisabled={isDisabled}
            key={value}
            value={value}
            description={description}
            label={label}
            inputRef={index === 0 ? inputRef : undefined}
          />
        ))}
      </AriaCheckboxGroup>
    </Fieldset>
  )
}
