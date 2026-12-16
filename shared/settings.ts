import {hasKeys, isObject} from '../../utils/object.ts'

export type SettingField = Readonly<{label: string; description: string; save?: string; maxLength?: number; normalize?: 'trim' | 'lowercase';
  options?: readonly Readonly<{value: string; label: string}>[]}>
export type SettingValue = SettingField & Readonly<{id: string; target: string; value: string | null; revision: string;
  disabled: boolean; feedback?: Readonly<{severity: 'error' | 'warning' | 'info'; text: string}> | null;
  actions: readonly Readonly<{id: string; label: string; disabled?: boolean}>[]}>
export type SettingAction = Readonly<{action: string; value?: string; revision?: string}>
export type SettingControls = Readonly<{
  describe(id: string, target: string): SettingValue
  act(id: string, target: string, command: SettingAction): Promise<void>
}>

export function settingInput(field: SettingField, value: string): string {
  return field.normalize === 'lowercase' ? value.trim().toLowerCase() : field.normalize === 'trim' ? value.trim() : value
}

export function readSettingAction(value: unknown): SettingAction {
  if (!isObject(value) || !hasKeys(value, ['action'], ['value', 'revision']) || typeof value.action !== 'string'
    || value.value !== undefined && typeof value.value !== 'string' || value.revision !== undefined && typeof value.revision !== 'string')
    throw new Error('Select an available setting action')
  return value as SettingAction
}
