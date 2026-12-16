import {connectorStatus, type ConnectorAction, type ConnectorPresentation} from '../connectors.ts'
import {CollectionCard, CollectionIcon, StatusLabel} from '../ui/collection.tsx'
import {Text} from '../ui/text.tsx'
import {Button} from '../ui/button.tsx'
import {Notice} from '../ui/notice.tsx'
import {useState} from 'react'
import {noticeText} from '../../../adapters/http/problem.ts'
import {View} from 'react-native'
import {ActionRow} from '../ui/action-row.tsx'
import {ActionMenu} from '../platform/action-menu'
import {useStyle} from '../ui/style.tsx'

// Static catalogs and generated chat cards share the platform's card anatomy.
// Account actions stay beside their account, including in generated chat UI.
export function ConnectorCard({value, disabled = false, error, preview = false, act, testID}: {
  value: ConnectorPresentation | null; disabled?: boolean; preview?: boolean
  error?: string | undefined; testID?: string
  act(action: ConnectorAction, accountId?: string): Promise<void>
}) {
  const [actionError, setActionError] = useState(''), [working, setWorking] = useState(false)
  const {scaled} = useStyle()
  const perform = (action: ConnectorAction, accountId?: string) => {
    if (disabled || preview || working && action !== 'cancel') return
    setActionError(''); setWorking(true)
    void act(action, accountId).catch(error => setActionError(noticeText(error))).finally(() => setWorking(false))
  }
  const app = value?.application
  disabled ||= preview || working
  const accountActions = value?.connections.length ? [
    ...(value.available ? [{label: 'Add account', icon: 'add' as const, disabled: disabled || value.disabled, onPress: () => perform('connect')}] : []),
    ...(value.connections.filter(item => item.disconnect).length > 1 ? [{label: 'Disconnect all accounts', icon: 'close' as const, disabled: disabled || value.disabled, onPress: () => perform('disconnect-all')}] : []),
  ] : []
  return <CollectionCard testID={testID} accessibilityLabel={app?.name ?? 'Connector'} title={app?.name ?? 'Connector'}
    icon={<CollectionIcon icon="integration" image={app?.icon ?? null} />} description={app?.description}
    menu={accountActions.length > 0 && <ActionMenu label="Account actions" title={app?.name ?? 'Accounts'} trigger="" groups={[accountActions]} />}
    actions={!value?.connections.length && value?.available && !value.authorizing && <Button label="Connect" primary
      disabled={disabled || value.disabled} onPress={() => perform('connect')} />}>
    {!app && <Text>{preview ? 'App connection' : value ? 'This app is not available.' : 'Loading app…'}</Text>}
    {value?.authorizing && <><Text>Finish signing in in your browser.</Text><ActionRow><Button label="Cancel" disabled={preview} onPress={() => {
      void act('cancel').catch(error => setActionError(noticeText(error)))
    }} /></ActionRow></>}
    {value?.connections.map(connection => {
      return <View key={connection.id} testID={'connected-account-' + connection.id} style={{gap: scaled(6)}}>
        <Text>{connection.name}</Text><StatusLabel {...connectorStatus(connection)} />
        <ActionRow>
          {connection.reconnect && <Button label="Reconnect" primary disabled={disabled || value.disabled} onPress={() => perform('connect', connection.id)} />}
          {!connection.status.attention && connection.allowed !== null && <Button label={connection.allowed ? 'Revoke runtime access' : 'Allow on this runtime'}
            disabled={disabled || value.disabled} onPress={() => perform(connection.allowed ? 'disable' : 'enable', connection.id)} />}
          {connection.disconnect && <Button label="Disconnect" disabled={disabled || value.disabled} onPress={() => perform('disconnect', connection.id)} />}
        </ActionRow>
      </View>
    })}
    {!!(error || actionError || value?.error) && <Notice>{error || actionError || value?.error}</Notice>}
  </CollectionCard>
}
