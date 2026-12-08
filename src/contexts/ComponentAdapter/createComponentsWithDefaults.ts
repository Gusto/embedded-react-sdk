import type { FunctionComponent } from 'react'
import type { ComponentsContextType } from './useComponentContext'
import { defaultComponents } from './adapters/defaultComponentAdapter'
import { applyMissingDefaults } from '@/helpers/applyMissingDefaults'
// Import prop types and their defaults
import type { AlertProps } from '@/components/Common/UI/Alert/AlertTypes'
import { AlertDefaults } from '@/components/Common/UI/Alert/AlertTypes'
import type { BadgeProps } from '@/components/Common/UI/Badge/BadgeTypes'
import { BadgeDefaults } from '@/components/Common/UI/Badge/BadgeTypes'
import type { BannerProps } from '@/components/Common/UI/Banner/BannerTypes'
import { BannerDefaults } from '@/components/Common/UI/Banner/BannerTypes'
import type { ButtonProps, ButtonIconProps } from '@/components/Common/UI/Button/ButtonTypes'
import { ButtonDefaults, ButtonIconDefaults } from '@/components/Common/UI/Button/ButtonTypes'
import type { CheckboxProps } from '@/components/Common/UI/Checkbox/CheckboxTypes'
import { CheckboxDefaults } from '@/components/Common/UI/Checkbox/CheckboxTypes'
import type { CheckboxGroupProps } from '@/components/Common/UI/CheckboxGroup/CheckboxGroupTypes'
import { CheckboxGroupDefaults } from '@/components/Common/UI/CheckboxGroup/CheckboxGroupTypes'
import type { MenuProps } from '@/components/Common/UI/Menu/MenuTypes'
import { MenuDefaults } from '@/components/Common/UI/Menu/MenuTypes'
import type { RadioProps } from '@/components/Common/UI/Radio/RadioTypes'
import { RadioDefaults } from '@/components/Common/UI/Radio/RadioTypes'
import type { RadioGroupProps } from '@/components/Common/UI/RadioGroup/RadioGroupTypes'
import { RadioGroupDefaults } from '@/components/Common/UI/RadioGroup/RadioGroupTypes'
import type { SwitchProps } from '@/components/Common/UI/Switch/SwitchTypes'
import { SwitchDefaults } from '@/components/Common/UI/Switch/SwitchTypes'
import type { TableProps } from '@/components/Common/UI/Table/TableTypes'
import { TableDefaults } from '@/components/Common/UI/Table/TableTypes'
import type { TextProps } from '@/components/Common/UI/Text/TextTypes'
import { TextDefaults } from '@/components/Common/UI/Text/TextTypes'
import type { TextInputProps } from '@/components/Common/UI/TextInput/TextInputTypes'
import { TextInputDefaults } from '@/components/Common/UI/TextInput/TextInputTypes'
import type { DialogProps } from '@/components/Common/UI/Dialog/DialogTypes'
import { DialogDefaults } from '@/components/Common/UI/Dialog/DialogTypes'
import type { LoadingSpinnerProps } from '@/components/Common/UI/LoadingSpinner/LoadingSpinnerTypes'
import { LoadingSpinnerDefaults } from '@/components/Common/UI/LoadingSpinner/LoadingSpinnerTypes'
import type { FileInputProps } from '@/components/Common/UI/FileInput/FileInputTypes'
import { FileInputDefaults } from '@/components/Common/UI/FileInput/FileInputTypes'
import type { BoxHeaderProps } from '@/components/Common/UI/BoxHeader/BoxHeaderTypes'
import { BoxHeaderDefaults } from '@/components/Common/UI/BoxHeader/BoxHeaderTypes'
import type { FormBoxHeaderProps } from '@/components/Common/UI/FormBoxHeader/FormBoxHeaderTypes'
import { FormBoxHeaderDefaults } from '@/components/Common/UI/FormBoxHeader/FormBoxHeaderTypes'
import type { DescriptionListProps } from '@/components/Common/UI/DescriptionList/DescriptionListTypes'
import { DescriptionListDefaults } from '@/components/Common/UI/DescriptionList/DescriptionListTypes'

/** @internal */
function composeWithDefaults<TProps extends object>(
  defaults: Partial<TProps>,
  componentName: string,
) {
  return (customComponent: FunctionComponent<TProps>) => {
    const wrappedComponent = (props: TProps) => {
      const propsWithDefaults = applyMissingDefaults(props, defaults)
      return customComponent(propsWithDefaults)
    }
    wrappedComponent.displayName = `withAutoDefault(${componentName})`
    return wrappedComponent
  }
}

/** @internal */
export const componentCreators = {
  Alert: composeWithDefaults<AlertProps>(AlertDefaults, 'Alert'),
  Badge: composeWithDefaults<BadgeProps>(BadgeDefaults, 'Badge'),
  Banner: composeWithDefaults<BannerProps>(BannerDefaults, 'Banner'),
  Button: composeWithDefaults<ButtonProps>(ButtonDefaults, 'Button'),
  ButtonIcon: composeWithDefaults<ButtonIconProps>(ButtonIconDefaults, 'ButtonIcon'),
  Checkbox: composeWithDefaults<CheckboxProps>(CheckboxDefaults, 'Checkbox'),
  CheckboxGroup: composeWithDefaults<CheckboxGroupProps>(CheckboxGroupDefaults, 'CheckboxGroup'),
  Menu: composeWithDefaults<MenuProps>(MenuDefaults, 'Menu'),
  Radio: composeWithDefaults<RadioProps>(RadioDefaults, 'Radio'),
  RadioGroup: composeWithDefaults<RadioGroupProps>(RadioGroupDefaults, 'RadioGroup'),
  Switch: composeWithDefaults<SwitchProps>(SwitchDefaults, 'Switch'),
  Table: composeWithDefaults<TableProps>(TableDefaults, 'Table'),
  Text: composeWithDefaults<TextProps>(TextDefaults, 'Text'),
  TextInput: composeWithDefaults<TextInputProps>(TextInputDefaults, 'TextInput'),
  Dialog: composeWithDefaults<DialogProps>(DialogDefaults, 'Dialog'),
  LoadingSpinner: composeWithDefaults<LoadingSpinnerProps>(
    LoadingSpinnerDefaults,
    'LoadingSpinner',
  ),
  FileInput: composeWithDefaults<FileInputProps>(FileInputDefaults, 'FileInput'),
  BoxHeader: composeWithDefaults<BoxHeaderProps>(BoxHeaderDefaults, 'BoxHeader'),
  FormBoxHeader: composeWithDefaults<FormBoxHeaderProps>(FormBoxHeaderDefaults, 'FormBoxHeader'),
  DescriptionList: composeWithDefaults<DescriptionListProps>(
    DescriptionListDefaults,
    'DescriptionList',
  ),
} as const

/**
 * Creates components with automatic default prop handling.
 * Supports both partial (GustoProvider) and full (GustoProviderCustomUIAdapter) component sets.
 *
 * @internal
 */
export function createComponents(
  providedComponents: Partial<ComponentsContextType> = {},
): ComponentsContextType {
  const components = { ...defaultComponents }

  for (const [componentName, providedComponent] of Object.entries(providedComponents)) {
    const typedComponentName = componentName as keyof ComponentsContextType

    if (componentName in componentCreators) {
      const creatorKey = componentName as keyof typeof componentCreators
      const creator = componentCreators[creatorKey]
      // eslint-disable-next-line @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-argument
      components[typedComponentName] = creator(providedComponent as any) as any
    } else {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-assignment
      components[typedComponentName] = providedComponent as any
    }
  }

  return components
}
