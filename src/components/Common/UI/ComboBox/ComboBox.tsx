import type { Key } from 'react-aria-components'
import {
  ComboBox as AriaComboBox,
  Button,
  Input,
  ListBox,
  ListBoxItem,
  ListLayout,
  Popover,
  Virtualizer,
} from 'react-aria-components'
import { useTranslation } from 'react-i18next'
import { useMemo } from 'react'
import classNames from 'classnames'
import { OverlayPortalProvider } from '../hooks/OverlayPortalProvider'
import { useFieldIds } from '../hooks/useFieldIds'
import styles from './ComboBox.module.scss'
import type { ComboBoxProps } from './ComboBoxTypes'
import { FieldLayout } from '@/components/Common/FieldLayout'
import AlertCircle from '@/assets/icons/alert-circle.svg?react'
import CaretDown from '@/assets/icons/caret-down.svg?react'

/**
 * Combines a text input with a selectable dropdown list, supporting type-ahead filtering and optional free-form entry.
 *
 * @param props - The {@link ComboBoxProps} controlling the field's label, options, and selected value.
 * @returns The rendered combo box field.
 * @internal
 */
export const ComboBox = ({
  allowsCustomValue,
  className,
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
  inputRef,
  shouldVisuallyHideLabel,
  name,
  portalContainer,
  ...props
}: ComboBoxProps) => {
  const { t } = useTranslation()
  const { inputId, errorMessageId, descriptionId, ariaDescribedBy } = useFieldIds({
    inputId: id,
    errorMessage,
    description,
  })
  const items = useMemo(() => {
    return options.map(option => ({ name: option.label, id: option.value }))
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
        className={classNames(styles.root, className)}
        withErrorIcon={false}
      >
        <AriaComboBox
          aria-label={label}
          aria-describedby={ariaDescribedBy}
          className={'react-aria-ComboBox-root'}
          isDisabled={isDisabled}
          isInvalid={isInvalid}
          menuTrigger="focus"
          allowsCustomValue={allowsCustomValue}
          {...(allowsCustomValue
            ? {
                inputValue: value ?? '',
                onInputChange: (inputVal: string) => onChange?.(inputVal),
              }
            : {
                value: value ? (value as Key) : null,
                onChange: (key: Key | null) => {
                  if (key) onChange?.(key.toString())
                },
              })}
          id={inputId}
          name={name}
        >
          <Input ref={inputRef} placeholder={placeholder} onBlur={onBlur} {...props} />
          <Button>
            <div aria-hidden="true" className={styles.icons}>
              {isInvalid && <AlertCircle fontSize={16} />}
              <CaretDown title={t('icons.selectArrow')} />
            </div>
          </Button>

          <Popover className={classNames(styles.popover, 'react-aria-Popover')} maxHeight={320}>
            <Virtualizer layout={ListLayout}>
              <ListBox items={items}>
                {item => <ListBoxItem key={item.id}>{item.name}</ListBoxItem>}
              </ListBox>
            </Virtualizer>
          </Popover>
        </AriaComboBox>
      </FieldLayout>
    </OverlayPortalProvider>
  )
}
