export type ConnectorStatus = Readonly<{label: string; attention?: boolean}>
export const connectorActions = ['read', 'connect', 'enable', 'disable', 'disconnect', 'disconnect-all', 'cancel'] as const
export type ConnectorAction = typeof connectorActions[number]
export type ConnectorConnection = Readonly<{id: string; name: string; status: ConnectorStatus;
  allowed: boolean | null; reconnect: boolean; disconnect: boolean}>
export type ConnectorPresentation = Readonly<{application: Readonly<{id: string; name: string; description: string; icon: string | null}> | null;
  available: boolean; disabled: boolean; connections: readonly ConnectorConnection[]; error: string; authorizing?: boolean}>

// Consent belongs to the account. Tool access is granted separately for the selected runtime.
export function connectorStatus(connection: ConnectorConnection): ConnectorStatus {
  if (connection.status.attention) return connection.status
  if (connection.allowed === null) return {label: 'Runtime access unavailable'}
  return {label: connection.allowed ? 'Allowed on this runtime' : 'No runtime access'}
}
