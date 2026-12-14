import type { Key } from 'react-aria-components'
import {
  Select as AriaSelect,
  Button,
  ListBox,
  ListBoxItem,
  Popover,
  SelectValue,
} from 'react-aria-components'
import { useTranslation } from 'react-i18next'
import { useMemo } from 'react'
import classNames from 'classnames'
import { OverlayPortalProvider } from '../hooks/OverlayPortalProvider'
import { useFieldIds } from '../hooks/useFieldIds'
import styles from './Select.module.scss'
import type { SelectProps } from './SelectTypes'
import { FieldLayout } from '@/components/Common/FieldLayout'
import CaretDown from '@/assets/icons/caret-down.svg?react'
import AlertCircle from '@/assets/icons/alert-circle.svg?react'

/**
 * Renders a dropdown select with label, description, and error message support.
 *
 * @param props - The {@link SelectProps} controlling the select's label, options, and selected value.
 * @returns The rendered select field with its associated popover listbox.
 * @internal
 */
export const Select = ({
  description,
  errorMessage,
  id,
  isDisabled,
  isInvalid,
  isRequired,
  label,
  onChange,
  onBlur,
  options,
  placeholder,
  value,
  shouldVisuallyHideLabel,
  name,
  className,
  inputRef,
  portalContainer,
  ...props
}: SelectProps) => {
  const { t } = useTranslation()
  const { inputId, errorMessageId, descriptionId, ariaDescribedBy } = useFieldIds({
    inputId: id,
    errorMessage,
    description,
  })

  const items = useMemo(() => {
    return options.map(o => ({ name: o.label, id: o.value }))
  }, [options])

  return (
    <OverlayPortalProvider portalContainer={portalContainer}>
      <FieldLayout
        label={label}
        htmlFor={inputId}
        errorMessage={errorMessage}
        errorMessageId={errorMessageId}
        descriptionId={descriptionId}
        isRequired={isRequired}
        description={description}
        shouldVisuallyHideLabel={shouldVisuallyHideLabel}
        className={classNames(styles.root, 'react-aria-CustomSelect', className)}
        withErrorIcon={false}
        {...props}
      >
        <AriaSelect
          aria-label={label}
          isDisabled={isDisabled}
          isInvalid={isInvalid}
          onChange={key => {
            if (key) {
              onChange?.(key.toString())
            }
          }}
          onBlur={onBlur}
          id={inputId}
          value={value ? (value as Key) : null}
          aria-describedby={ariaDescribedBy}
          name={name}
        >
          <Button ref={inputRef}>
            <SelectValue>
              {({ defaultChildren, isPlaceholder }) => {
                return isPlaceholder ? placeholder : defaultChildren
              }}
            </SelectValue>
            <div className={styles.icons} aria-hidden="true">
              {isInvalid && <AlertCircle fontSize={16} />}
              <CaretDown title={t('icons.selectArrow')} />
            </div>
          </Button>
          <Popover className={classNames(styles.popover, 'react-aria-Popover')} maxHeight={320}>
            <ListBox items={items}>
              {item => <ListBoxItem key={item.id}>{item.name}</ListBoxItem>}
            </ListBox>
          </Popover>
        </AriaSelect>
      </FieldLayout>
    </OverlayPortalProvider>
  )
}
