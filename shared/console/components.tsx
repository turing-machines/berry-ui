import {ActionRow} from '../ui/action-row.tsx'
import {Fragment, type ReactNode} from 'react'
import {ScrollView, View} from 'react-native'
import {Text} from '../ui/text.tsx'
import {Button} from '../ui/button.tsx'
import {Icon} from '../ui/icon.tsx'
import type {IconName} from '../ui/glyphs.ts'
import {useStyle} from '../ui/style.tsx'
import {useContainerLayout} from '../platform/layout'
import {CopyButton} from '../ui/copy-button.tsx'
import {Code as SourceCode} from '../platform/code'
import {Card, CardHeader} from '../ui/card.tsx'
import {Controls} from '../ui/control-density.tsx'
import {ActionMenu} from '../platform/action-menu'
import type {MenuAction} from '../ui/action.ts'
import {CollectionEmpty, StatusLabel, Tag} from '../ui/collection.tsx'
import type {Status as StatusView} from '../ui/status.ts'
export type BreadcrumbItem<Route> = Readonly<{label: string; route?: Route; scope?: 'workspace'}>

export function Breadcrumbs<Route>({items, open, workspaceActions}: {items: readonly BreadcrumbItem<Route>[]; open(route: Route): void; workspaceActions?: readonly MenuAction[] | undefined}) {
  const {color, scaled, type} = useStyle()
  return <View role="navigation" aria-label="Breadcrumb" style={{flex: 1, minWidth: 0, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: scaled(4)}}>
    {items.map((item, index) => <View key={index} style={{minWidth: 0, maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: scaled(4)}}>
      {index > 0 && <Icon name="chevron-right" size={12} color={color.muted} />}
      {item.scope === 'workspace' && workspaceActions?.length ? <ActionMenu label="Switch workspace" title="Workspaces" groups={[workspaceActions]}
        trigger={<Text numberOfLines={1} style={{...type.labelLarge, flexShrink: 1}}>{item.label}</Text>} />
        : item.route ? <Button quiet label={item.label} accessibilityLabel={'Go to ' + item.label} onPress={() => open(item.route!)} />
        : <Text numberOfLines={1} aria-current={index === items.length - 1 ? 'page' : undefined} style={{...type.labelMedium, flexShrink: 1, padding: scaled(8)}}>{item.label}</Text>}
    </View>)}
  </View>
}

export function ConsolePage({title, description, actions, metadata, back, children}: {title: string; description?: string | undefined; actions?: ReactNode; metadata?: ReactNode; back?: ReactNode; children: ReactNode}) {
  const {color, scaled, type, font} = useStyle(), [{width}, layout] = useContainerLayout<ScrollView>()
  return <ScrollView {...layout} testID="console-page" style={{flex: 1, minWidth: 0}} keyboardShouldPersistTaps="handled"
    contentContainerStyle={{width: '100%', maxWidth: scaled(960), alignSelf: 'center',
      padding: scaled(width < 640 ? 20 : 32), gap: scaled(20), paddingBottom: scaled(56)}}>
    {back && <ActionRow>{back}</ActionRow>}
    <View style={{gap: scaled(12)}}>
      <View style={{flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: scaled(16)}}>
        <View style={{gap: scaled(6), flex: 1, minWidth: scaled(200)}}>
          <Text role="heading" style={{...type.headlineMedium, fontWeight: font.weight.bold}}>{title}</Text>
          {description && <Text style={{color: color.secondary, ...type.bodyMedium}}>{description}</Text>}
        </View>
        {actions && <ActionRow>{actions}</ActionRow>}
      </View>
      {metadata}
    </View>
    {children}
  </ScrollView>
}

type PanelProps = {title?: string | undefined; description?: string | undefined; actions?: ReactNode; children?: ReactNode}

export function Panel({title, description, actions, children, flush = false}: PanelProps & {flush?: boolean}) {
  const {color, scaled, stroke, type} = useStyle()
  return <Card padding={0} gap={0} style={{overflow: 'hidden'}}>
    {(title || actions) && <CardHeader title={title ?? ''} actions={actions}
      subtitle={description && <Text style={{color: color.secondary, ...type.bodySmall}}>{description}</Text>}
      style={{padding: scaled(16), borderBottomWidth: children ? stroke() : 0, borderBottomColor: color.border}} />}
    {children && (flush ? children : <View style={{padding: scaled(16), gap: scaled(12)}}>{children}</View>)}
  </Card>
}

export function Identity({name, description, badge}: {name: string; description?: string | undefined; badge?: string | undefined}) {
  const {color, scaled, type, font} = useStyle()
  const secondary = description?.trim()
  return <View style={{minWidth: 0, maxWidth: '100%', gap: scaled(3)}}>
    <View style={{flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: scaled(8)}}>
      <Text numberOfLines={1} style={{flexShrink: 1, fontWeight: font.weight.semibold}}>{name.trim() || secondary}</Text>
      {badge && <Tag>{badge}</Tag>}
    </View>
    {!!name.trim() && !!secondary && name.trim().toLowerCase() !== secondary.toLowerCase()
      && <Text style={{...type.bodySmall, color: color.secondary}}>{secondary}</Text>}
  </View>
}

export function Status({value}: {value: string | StatusView}) {
  if (typeof value !== 'string') return <StatusLabel attention={value.problem === true} label={value.label} />
  const bad = ['failed', 'unavailable', 'error'].includes(value.toLowerCase())
  return <StatusLabel attention={bad} label={value.charAt(0).toUpperCase() + value.slice(1).replaceAll('-', ' ')} />
}

export function Timestamp({value, inline = false}: {value: string | number; inline?: boolean}) {
  const {color, type, scaled} = useStyle(), date = new Date(value)
  const day = date.toLocaleDateString(undefined, {dateStyle: 'medium'}), time = date.toLocaleTimeString(undefined, {hour: '2-digit', minute: '2-digit'})
  if (inline) return <Text style={{...type.bodySmall, color: color.secondary}}>{day + ' · ' + time}</Text>
  return <View style={{gap: scaled(2)}}>
    <Text style={type.bodySmall}>{day}</Text>
    <Text style={{...type.bodySmall, color: color.secondary}}>{time}</Text>
  </View>
}

export function Metric({label, value, description}: {label: string; value: string; description: string}) {
  const {type, font} = useStyle()
  return <Panel title={label} description={description}>
    <Text style={{...type.headlineMedium, fontWeight: font.weight.semibold, fontVariant: ['tabular-nums']}}>{value}</Text>
  </Panel>
}

// Exact values accompany bars. The zero baseline and units never depend on color.
export function BarChart({label, values, format}: {label: string; values: readonly {label: string; value: number}[]; format(value: number): string}) {
  const {color, scaled, type} = useStyle(), max = Math.max(0, ...values.map(item => item.value))
  return <View accessibilityLabel={label} style={{gap: scaled(12)}}>
    {values.map(item => <View key={item.label} style={{gap: scaled(4)}}>
      <View style={{flexDirection: 'row', justifyContent: 'space-between', gap: scaled(12)}}>
        <Text style={type.bodySmall}>{item.label}</Text><Text style={{...type.bodySmall, fontVariant: ['tabular-nums']}}>{format(item.value)}</Text>
      </View>
      <View aria-hidden style={{height: scaled(8), backgroundColor: color.fill}}>
        <View style={{height: '100%', width: `${max ? item.value / max * 100 : 0}%`, backgroundColor: color.accent}} />
      </View>
    </View>)}
  </View>
}

function TableCell({header = false, children}: {header?: boolean; children: ReactNode}) {
  const {scaled} = useStyle()
  const Cell = header ? 'th' : 'td'
  return <Cell scope={header ? 'col' : undefined} style={{padding: `${scaled(8)}px ${scaled(12)}px`, textAlign: 'left', verticalAlign: 'middle'}}>
    <View style={{alignItems: 'flex-start', gap: scaled(4)}}>{children}</View>
  </Cell>
}

function TableRow({header = false, children}: {header?: boolean; children: ReactNode}) {
  const {color, stroke} = useStyle()
  return <tr style={{borderTop: header ? undefined : `${stroke()}px solid ${color.border}`,
    backgroundColor: header ? color.ground : 'transparent'}}>{children}</tr>
}

export function Table({columns, title, description, actions, children}: PanelProps & {columns: readonly string[]}) {
  const {color, type} = useStyle()
  return <Panel title={title} description={description} actions={actions} flush>
    <div style={{overflowX: 'auto'}}>
      <table aria-label={title} style={{borderCollapse: 'collapse', tableLayout: 'auto', width: '100%'}}>
        <thead><TableRow header>
          {columns.map(name => <TableCell header key={name}>
            <Text style={{...type.labelSmall, color: color.secondary}}>{name}</Text>
          </TableCell>)}
        </TableRow></thead><tbody><Controls density="compact">{children}</Controls></tbody>
      </table>
    </div>
  </Panel>
}

export function DataRow({cells}: {cells: readonly ReactNode[]}) {
  return <TableRow>
    {cells.map((cell, i) => <TableCell key={i}>{cell}</TableCell>)}
  </TableRow>
}

export function Empty({icon, title, description, children}: {icon: IconName; title: string; description: string; children?: ReactNode}) {
  return <Card padding={0}><CollectionEmpty icon={icon} title={title} description={description}>
    {children && <ActionRow>{children}</ActionRow>}
  </CollectionEmpty></Card>
}

export function Code({value, title}: {value: unknown; title: string}) {
  const {color, scaled, type} = useStyle()
  const content = typeof value === 'string' ? value : JSON.stringify(value, null, 2) ?? '—'
  return <Card padding={0} gap={0} style={{overflow: 'hidden'}}>
    <View style={{paddingHorizontal: scaled(14), paddingVertical: scaled(8), flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: color.ground}}>
      <Text style={{...type.labelSmall, color: color.secondary}}>{title}</Text><CopyButton text={content} label={'Copy ' + title.toLowerCase()} iconOnly />
    </View>
    <View style={{maxHeight: scaled(400)}}><SourceCode text={content} language={typeof value === 'string' ? '' : 'json'} caption={false} fill fit /></View>
  </Card>
}

export function Facts({items}: {items: readonly (readonly [string, ReactNode])[]}) {
  const {color, scaled, type} = useStyle()
  return <ScrollView horizontal><dl style={{display: 'grid', gridTemplateColumns: 'max-content max-content',
    gap: `${scaled(6)}px ${scaled(16)}px`, margin: 0}}>{items.map(([label, value]) => <Fragment key={label}>
    <dt><Text style={{...type.bodySmall, color: color.secondary}}>{label}</Text></dt>
    <dd style={{margin: 0}}>{typeof value === 'string' || value == null ? <Text selectable style={type.bodySmall}>{value || '—'}</Text> : value}</dd>
  </Fragment>)}</dl></ScrollView>
}

export const buildId = (root: string) => root.slice('sha256:'.length, 'sha256:'.length + 12)
export const shortId = (value: string) => value.length > 24 ? value.slice(0, 12) + '…' + value.slice(-6) : value

export function Brand() {
  const {color, scaled, font, type, radius} = useStyle()
  return <View style={{flexDirection: 'row', alignItems: 'center', gap: scaled(10)}}>
    <View style={{backgroundColor: color.ink, padding: scaled(7), borderRadius: radius(12)}}><Icon name="code" size={18} color={color.surface} /></View>
    <Text style={{...type.titleMedium, fontWeight: font.weight.bold}}>Berry <Text style={{color: color.secondary, fontWeight: font.weight.normal}}>Console</Text></Text>
  </View>
}

export function AccountScreen({icon, children}: {icon: IconName; children: ReactNode}) {
  const {color, scaled, radius} = useStyle()
  return <ScrollView style={{backgroundColor: color.surface}} keyboardShouldPersistTaps="handled" contentContainerStyle={{flexGrow: 1, padding: scaled(24)}}>
    <Brand />
    <View style={{flexGrow: 1, justifyContent: 'center', paddingVertical: scaled(40)}}>
      <View style={{alignSelf: 'center', width: '100%', maxWidth: scaled(384), gap: scaled(24)}}>
        <View style={{alignSelf: 'flex-start', backgroundColor: color.fill, padding: scaled(14), borderRadius: radius(16)}}>
          <Icon name={icon} size={28} color={color.ink} />
        </View>
        <Controls density="comfortable">{children}</Controls>
      </View>
    </View>
  </ScrollView>
}
