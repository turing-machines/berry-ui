import type {McpUiStyles} from '@modelcontextprotocol/ext-apps/app-bridge'
import {radiusSizes, resolveStyle, shadowSizes, type Palette, type StyleId, type TypeRole} from '../ui/styles.ts'

type Role = (palette: Palette) => string
// The roles MCP Apps name, each drawn from one Berry palette role.
const colorRoles: Readonly<Record<'background' | 'text' | 'border' | 'ring', Readonly<Record<string, Role>>>> = {
  background: {primary: p => p.surface, secondary: p => p.panel, tertiary: p => p.ground, inverse: p => p.ink, ghost: p => p.fill,
    info: p => p.accentSoft, danger: p => p.notice, success: p => p.addedSoft, warning: p => p.notice, disabled: p => p.fill},
  text: {primary: p => p.ink, secondary: p => p.secondary, tertiary: p => p.muted, inverse: p => p.surface, ghost: p => p.muted,
    info: p => p.accent, danger: p => p.danger, success: p => p.added, warning: p => p.noticeInk, disabled: p => p.muted},
  border: {primary: p => p.border, secondary: p => p.border, tertiary: p => p.fill, inverse: p => p.ink, ghost: p => p.fill,
    info: p => p.accent, danger: p => p.danger, success: p => p.added, warning: p => p.noticeInk, disabled: p => p.border},
  ring: {primary: p => p.accent, secondary: p => p.secondary, inverse: p => p.surface, info: p => p.accent,
    danger: p => p.danger, success: p => p.added, warning: p => p.noticeInk},
}
// The sizes MCP Apps name for text and headings, each a role of the style's type scale.
const typeScale: Readonly<Record<'text' | 'heading', Readonly<Record<string, TypeRole>>>> = {
  text: {xs: 'labelSmall', sm: 'bodySmall', md: 'bodyLarge', lg: 'titleSmall'},
  heading: {xs: 'titleSmall', sm: 'titleMedium', md: 'titleLarge', lg: 'headlineSmall', xl: 'headlineMedium', '2xl': 'headlineLarge', '3xl': 'displaySmall'},
}

// MCP Apps host styles: every standardized variable, since a partial set lets a
// view's own defaults clash with the host's. Colors are light-dark() pairs, as
// the specification asks, so a view follows the theme without another message.
export function mcpHostStyles(id: StyleId): McpUiStyles {
  const light = resolveStyle(id, 'light', 'web'), dark = resolveStyle(id, 'dark', 'web')
  const pair = (role: Role) => `light-dark(${role(light.color)}, ${role(dark.color)})`
  const px = (value: number) => `${light.scaled(value)}px`
  const shadow = (offset: number, blur: number) => light.shadow(offset, blur) === undefined ? 'none' : `0 ${px(offset)} ${px(blur)} ${pair(p => p.shadow)}`
  return Object.fromEntries([
    ...Object.entries(colorRoles).flatMap(([group, roles]) => Object.entries(roles).map(([role, value]) => [`--color-${group}-${role}`, pair(value)])),
    ['--font-sans', light.font.sans ?? 'system-ui'], ['--font-mono', light.font.mono ?? 'monospace'],
    ...Object.entries(light.font.weight).map(([weight, value]) => [`--font-weight-${weight}`, value]),
    ...Object.entries(typeScale).flatMap(([kind, sizes]) => Object.entries(sizes).flatMap(([size, role]) =>
      [[`--font-${kind}-${size}-size`, `${light.type[role].fontSize}px`], [`--font-${kind}-${size}-line-height`, `${light.type[role].lineHeight}px`]])),
    ...Object.entries(radiusSizes).map(([size, value]) => [`--border-radius-${size}`, `${light.radius(value)}px`]),
    ['--border-radius-full', '9999px'], ['--border-width-regular', light.stroke() + 'px'], ['--shadow-hairline', `0 0 0 ${light.stroke()}px ${pair(p => p.border)}`],
    ...Object.entries(shadowSizes).map(([size, [offset, blur]]) => ['--shadow-' + size, shadow(offset, blur)]),
  ]) as McpUiStyles
}
