// A style is the whole design of the client: a palette for each color theme
// it supports, its typefaces and weights, sizes, corners, shadows and the
// shapes its controls take. The color theme only picks a palette inside the
// style; it never changes the design. Names follow the canon: MCP Apps call
// light or dark the host's `theme`, shadcn calls a whole design a style, and
// `scaling` and `radius` are Radix Themes' factors over every size and corner.
// These shared style tokens can be imported before a page exists.

export type Theme = 'light' | 'dark'
export type ThemeMode = Theme | 'system'

// One neutral viewing backdrop across desktop dialogs and native modals.
export const viewerBackdrop = 'rgba(12, 14, 18, 0.96)'

export type Palette = Readonly<{
  accent: string; onAccent: string; accentSoft: string
  ink: string; secondary: string; muted: string
  surface: string; panel: string; ground: string; fill: string; border: string
  added: string; addedSoft: string; removed: string; removedSoft: string
  danger: string; onDanger: string; notice: string; noticeInk: string; shadow: string
  bubbleIn: string; bubbleInInk: string; bubbleOut: string; bubbleOutInk: string
  codeComment: string; codeKeyword: string; codeString: string; codeNumber: string
  avatar: readonly string[]; onAvatar: string
  scrim: string; selectionShade: string; selectionIdle: string; selectionEdge: string
  terminal: TerminalPalette
}>

// The 16 ANSI colors a terminal shows programs in, by xterm.js's names. A
// terminal shows a program's own colors, so they follow the color theme, not
// the style: VS Code's defaults (terminalColorRegistry.ts) for light and dark.
export type TerminalPalette = Readonly<Record<'black' | 'red' | 'green' | 'yellow' | 'blue' | 'magenta' | 'cyan' | 'white' | 'brightBlack' | 'brightRed'
  | 'brightGreen' | 'brightYellow' | 'brightBlue' | 'brightMagenta' | 'brightCyan' | 'brightWhite', string>>
const terminal: Readonly<Record<Theme, TerminalPalette>> = {
  light: {black: '#000000', red: '#cd3131', green: '#107c10', yellow: '#949800', blue: '#0451a5', magenta: '#bc05bc', cyan: '#0598bc', white: '#555555',
    brightBlack: '#666666', brightRed: '#f14c4c', brightGreen: '#14ce14', brightYellow: '#b5ba00', brightBlue: '#3b8eea', brightMagenta: '#d670d6', brightCyan: '#29b8db', brightWhite: '#a5a5a5'},
  dark: {black: '#000000', red: '#cd3131', green: '#0dbc79', yellow: '#e5e510', blue: '#2472c8', magenta: '#bc3fbc', cyan: '#11a8cd', white: '#e5e5e5',
    brightBlack: '#666666', brightRed: '#f14c4c', brightGreen: '#23d18b', brightYellow: '#f5f543', brightBlue: '#3b8eea', brightMagenta: '#d670d6', brightCyan: '#29b8db', brightWhite: '#e5e5e5'},
}

// The type scale by Material 3's roles: display, headline, title, body and
// label, each large, medium and small (Flutter's TextTheme, api.flutter.dev).
// A role is a size with the line height and tracking it is set in, made to be
// used together, as each step of Radix Themes' scale is. Components name a
// role, or their own entry, never a size.
export const typeRoles = ['displayLarge', 'displayMedium', 'displaySmall', 'headlineLarge', 'headlineMedium', 'headlineSmall',
  'titleLarge', 'titleMedium', 'titleSmall', 'bodyLarge', 'bodyMedium', 'bodySmall', 'labelLarge', 'labelMedium', 'labelSmall'] as const
export type TypeRole = typeof typeRoles[number]
type TypeSpec = Readonly<{size: number; line: number; tracking?: number}>
// How each component is drawn, as Material 3's component tokens and a MUI
// theme's components describe it: its text in roles of the scale, and which
// of its parts show. A component reads its entry and keeps no design of its
// own; a style may set any entry apart, as Radix Themes gives headings and
// code font tokens of their own. Code is set in the monospace family.
type Components<Text> = Readonly<{
  control: Readonly<Record<ControlDensity | 'touch', number>>
  card: Readonly<{title: Text; description: Text; headerHeight: number; variants: Readonly<Record<CardVariant, CardMetrics>>}>
  // Text that names no role of its own, as Flutter's Material DefaultTextStyle
  // reads bodyMedium.
  text: Text
  prose: Readonly<{text: Text}>
  code: Readonly<{text: Text}>
  input: Readonly<{text: Text; compact: Text; widths: Readonly<Record<'short' | 'standard' | 'wide', number>>}>
  // A step of work and a note beneath it, such as what it spent.
  activity: Readonly<{line: Text; note: Text}>
  // A reference to work, such as a thread the conversation handed work to:
  // its name and what it is about, its agent's icon, when it last changed, a
  // frame around it and a fill behind it.
  referenceChip: Readonly<{title: Text; detail: Text; icon: boolean; time: boolean; border: boolean; fill: boolean}>
  progress: Readonly<{appearance: 'ring' | 'pulse'; small: number; medium: number; large: number; stroke: number; duration: number}>
  scrollbar: Readonly<{width: number; inset: number; radius: number}>
  transition: Readonly<{duration: number}>
  icon: Readonly<{size: number; scaling: number}>
  agentTile: Readonly<{corner: number; lettering: number}>
  signIn: Readonly<{background: string; ink: string; border: string}>
}>

type Weight = '400' | '500' | '600' | '700'
export type CardVariant = 'standard' | 'compact' | 'feed'
export type ControlDensity = 'comfortable' | 'compact' | 'toolbar'
type CardMetrics = Readonly<{radius: number; padding: number; gap: number; elevated: boolean}>
// A web font stack and the family native platforms name; an absent native
// family is the platform's own interface font.
type Family = Readonly<{web: string; native?: string}>

export type Style = Readonly<{
  name: string
  description: string
  palettes: Readonly<Record<Theme, Palette>>
  // The families every text is set in unless its component names another.
  font: Readonly<{sans: Family; mono: Family; weight: Readonly<{normal: Weight; medium: Weight; semibold: Weight; bold: Weight}>}>
  type: Readonly<Record<TypeRole, TypeSpec>>
  components: Components<TypeRole>
  scaling: number
  radius: number
  border: number
  focus: Readonly<{width: number; offset: number}>
  opacity: Readonly<{disabled: number; pressed: number}>
  shadows: boolean
  // A selected control shows on a filled background, or by its ink alone.
  selection: 'fill' | 'ink'
  // The window bar fades into the content under it, or has no band at all: its
  // controls float over content that reaches the window's top edge.
  windowBar: 'gradient' | 'floating'
}>

const systemSans = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif'
const mono: Family = {web: 'ui-monospace, SFMono-Regular, Consolas, monospace', native: 'monospace'}

// Berry's scale. Conversation prose reads at bodyLarge and the interface at
// bodyMedium; a caption or a note beneath a line is bodySmall; controls are
// labels; screens and settings are titled by headlines.
const scale: Style['type'] = {
  displayLarge: {size: 68, line: 74, tracking: -1.4}, displayMedium: {size: 44, line: 49, tracking: -0.9}, displaySmall: {size: 40, line: 44, tracking: -0.8},
  headlineLarge: {size: 28, line: 34, tracking: -0.6}, headlineMedium: {size: 24, line: 32, tracking: -0.5}, headlineSmall: {size: 22, line: 30},
  titleLarge: {size: 20, line: 26}, titleMedium: {size: 18, line: 24}, titleSmall: {size: 16, line: 22},
  bodyLarge: {size: 15, line: 23}, bodyMedium: {size: 13, line: 20}, bodySmall: {size: 12, line: 18},
  labelLarge: {size: 14, line: 20}, labelMedium: {size: 12, line: 16}, labelSmall: {size: 11, line: 16},
}
// How Berry's components are drawn. A reference to work reads as a line of
// the conversation: no frame, no fill and no time of its own.
const components: Style['components'] = {
  control: {comfortable: 44, compact: 34, toolbar: 28, touch: 48},
  card: {title: 'titleSmall', description: 'bodyMedium', headerHeight: 48, variants: {
    standard: {radius: 16, padding: 20, gap: 12, elevated: true},
    compact: {radius: 16, padding: 14, gap: 10, elevated: true},
    feed: {radius: 12, padding: 18, gap: 16, elevated: false},
  }},
  text: 'bodyMedium', prose: {text: 'bodyLarge'}, code: {text: 'bodyMedium'}, input: {text: 'bodyLarge', compact: 'bodyMedium', widths: {short: 120, standard: 400, wide: 640}},
  activity: {line: 'bodyMedium', note: 'bodySmall'},
  referenceChip: {title: 'labelLarge', detail: 'bodySmall', icon: true, time: false, border: false, fill: false},
  progress: {appearance: 'ring', small: 8, medium: 12, large: 20, stroke: 1.5, duration: 900},
  scrollbar: {width: 8, inset: 2, radius: 8},
  transition: {duration: 160},
  icon: {size: 16, scaling: 1}, agentTile: {corner: 0.3, lettering: 0.4},
  // Sign-in methods are one white family in every theme: Apple's white
  // artwork and Google's light button weigh the same, as both require, and
  // email takes Google's colors (https://developers.google.com/identity/branding-guidelines).
  signIn: {background: '#ffffff', ink: '#1f1f1f', border: '#747775'},
}

const berry: Style = {
  name: 'Berry',
  description: 'Soft surfaces, rounded controls and a colored accent.',
  palettes: {
    light: {
      accent: '#1763d8', onAccent: '#ffffff', accentSoft: '#e8f0fe',
      ink: '#1c1f26', secondary: '#5b6270', muted: '#666d79',
      surface: '#ffffff', panel: '#f7f8fa', ground: '#f2f4f7', fill: '#eef1f5', border: '#e3e7ee',
      added: '#216b45', addedSoft: '#eaf5ed', removed: '#a13a2c', removedSoft: '#fbeae7',
      danger: '#b33e30', onDanger: '#ffffff', notice: '#fbeae7', noticeInk: '#a13a2c', shadow: 'rgba(169,177,191,0.33)',
      bubbleIn: '#ffffff', bubbleInInk: '#1c1f26', bubbleOut: '#1d6ef2', bubbleOutInk: '#ffffff',
      codeComment: '#606975', codeKeyword: '#8b246f', codeString: '#22622c', codeNumber: '#215ea2',
      terminal: terminal.light,
      avatar: ['#315dcc', '#6844ce', '#b14c20', '#b52c52', '#16734f', '#14728c'], onAvatar: '#ffffff',
      scrim: 'rgba(0,0,0,0.35)', selectionShade: 'rgba(0,0,0,0.28)', selectionIdle: 'rgba(0,0,0,0.12)', selectionEdge: 'rgba(255,255,255,0.8)',
    },
    dark: {
      accent: '#ef9bb5', onAccent: '#1c191b', accentSoft: '#44303a',
      ink: '#eee8ec', secondary: '#b1a5ad', muted: '#a0959d',
      surface: '#292428', panel: '#241f23', ground: '#1c191b', fill: '#302a2e', border: '#50464e',
      added: '#8ad4a5', addedSoft: '#1d3529', removed: '#ffa294', removedSoft: '#39201b',
      danger: '#eb6d5b', onDanger: '#1c191b', notice: '#39201b', noticeInk: '#ffa294', shadow: 'rgba(0,0,0,0.34)',
      bubbleIn: '#2b272c', bubbleInInk: '#eee8ec', bubbleOut: '#2b5278', bubbleOutInk: '#ffffff',
      codeComment: '#a4aab6', codeKeyword: '#e8a5de', codeString: '#a9dbaa', codeNumber: '#aac9f6',
      terminal: terminal.dark,
      avatar: ['#315dcc', '#6844ce', '#b14c20', '#b52c52', '#16734f', '#14728c'], onAvatar: '#ffffff',
      scrim: 'rgba(0,0,0,0.55)', selectionShade: 'rgba(0,0,0,0.4)', selectionIdle: 'rgba(0,0,0,0.2)', selectionEdge: 'rgba(255,255,255,0.8)',
    },
  },
  font: {sans: {web: systemSans}, mono, weight: {normal: '400', medium: '500', semibold: '600', bold: '700'}},
  type: scale, components,
  scaling: 1, radius: 1, border: 1, focus: {width: 2, offset: 3}, opacity: {disabled: 0.45, pressed: 0.75},
  shadows: true, selection: 'fill', windowBar: 'gradient',
}

// Neutral greys with an ink accent, flat surfaces, small corners and lighter
// type: a selected control is told apart by its stronger ink, never a fill,
// and the window has no header band, only its controls floating over content.
const minimalism: Style = {
  name: 'Minimalism',
  description: 'Neutral and flat: no header, fills, gradients or shadows.',
  palettes: {
    light: {
      accent: '#18181b', onAccent: '#fafafa', accentSoft: '#f4f4f5',
      ink: '#18181b', secondary: '#52525b', muted: '#71717a',
      surface: '#ffffff', panel: '#ffffff', ground: '#fafafa', fill: '#f4f4f5', border: '#e4e4e7',
      added: '#15803d', addedSoft: '#f0fdf4', removed: '#b91c1c', removedSoft: '#fef2f2',
      danger: '#dc2626', onDanger: '#ffffff', notice: '#fef2f2', noticeInk: '#b91c1c', shadow: 'rgba(24,24,27,0.08)',
      bubbleIn: '#ffffff', bubbleInInk: '#18181b', bubbleOut: '#f4f4f5', bubbleOutInk: '#18181b',
      codeComment: '#71717a', codeKeyword: '#a21caf', codeString: '#15803d', codeNumber: '#1d4ed8',
      terminal: terminal.light,
      avatar: ['#3f3f46'], onAvatar: '#fafafa',
      scrim: 'rgba(0,0,0,0.35)', selectionShade: 'rgba(0,0,0,0.28)', selectionIdle: 'rgba(0,0,0,0.12)', selectionEdge: 'rgba(255,255,255,0.8)',
    },
    dark: {
      accent: '#fafafa', onAccent: '#18181b', accentSoft: '#27272a',
      ink: '#fafafa', secondary: '#a1a1aa', muted: '#8e8e96',
      surface: '#18181b', panel: '#18181b', ground: '#09090b', fill: '#27272a', border: '#2e2e33',
      added: '#4ade80', addedSoft: '#052e16', removed: '#f87171', removedSoft: '#2b0f0f',
      danger: '#f87171', onDanger: '#18181b', notice: '#2b0f0f', noticeInk: '#fca5a5', shadow: 'rgba(0,0,0,0.5)',
      bubbleIn: '#18181b', bubbleInInk: '#fafafa', bubbleOut: '#27272a', bubbleOutInk: '#fafafa',
      codeComment: '#a1a1aa', codeKeyword: '#e879f9', codeString: '#86efac', codeNumber: '#93c5fd',
      terminal: terminal.dark,
      avatar: ['#d4d4d8'], onAvatar: '#18181b',
      scrim: 'rgba(0,0,0,0.55)', selectionShade: 'rgba(0,0,0,0.4)', selectionIdle: 'rgba(0,0,0,0.2)', selectionEdge: 'rgba(255,255,255,0.8)',
    },
  },
  font: {sans: {web: 'Inter, "Segoe UI Variable Text", system-ui, ' + systemSans}, mono,
    weight: {normal: '400', medium: '500', semibold: '500', bold: '600'}},
  type: scale, components: {...components, progress: {...components.progress, appearance: 'pulse', duration: 1400}},
  scaling: 1, radius: 0.5, border: 1, focus: {width: 2, offset: 3}, opacity: {disabled: 0.45, pressed: 0.75},
  shadows: false, selection: 'ink', windowBar: 'floating',
}

const explorer: Style = {
  ...minimalism,
  name: 'Resource explorer',
  description: 'Dense resource tables, cool surfaces and a blue accent for managing agent runtimes.',
  radius: 0.25, selection: 'fill',
  font: {...minimalism.font, weight: berry.font.weight},
  components: {...minimalism.components, control: {...minimalism.components.control, compact: 30, toolbar: 26}},
  palettes: {
    light: {
      ...minimalism.palettes.light,
      accent: '#005ea8', onAccent: '#ffffff', accentSoft: '#e1f1ff',
      ink: '#172b3a', secondary: '#455666', muted: '#5e6d7a',
      surface: '#ffffff', panel: '#f4f7fa', ground: '#eaf0f5', fill: '#e0eaf2', border: '#bdcbd6',
      bubbleIn: '#ffffff', bubbleInInk: '#172b3a', bubbleOut: '#e1f1ff', bubbleOutInk: '#172b3a',
      avatar: ['#005ea8'], onAvatar: '#ffffff',
    },
    dark: {
      ...minimalism.palettes.dark,
      accent: '#89c9ff', onAccent: '#0c253a', accentSoft: '#173e5b',
      ink: '#eef5fc', secondary: '#b3c4d4', muted: '#9cabb9',
      surface: '#152535', panel: '#1d3043', ground: '#0b1724', fill: '#294055', border: '#40596f',
      bubbleIn: '#152535', bubbleInInk: '#eef5fc', bubbleOut: '#173e5b', bubbleOutInk: '#eef5fc',
      avatar: ['#89c9ff'], onAvatar: '#0c253a',
    },
  },
}

const operations: Style = {
  ...minimalism,
  name: 'Operations',
  description: 'Compact controls, graphite surfaces and an orange accent for operating agent runtimes.',
  radius: 0.15, selection: 'fill',
  font: {...minimalism.font, weight: berry.font.weight},
  components: {...minimalism.components, control: {...minimalism.components.control, compact: 30, toolbar: 26}},
  palettes: {
    light: {
      ...minimalism.palettes.light,
      accent: '#a2460b', onAccent: '#ffffff', accentSoft: '#ffead4',
      ink: '#24272c', secondary: '#515860', muted: '#646b74',
      surface: '#ffffff', panel: '#f5f6f7', ground: '#eceff2', fill: '#e1e5e9', border: '#c5ccd3',
      bubbleIn: '#ffffff', bubbleInInk: '#24272c', bubbleOut: '#ffead4', bubbleOutInk: '#24272c',
      avatar: ['#a2460b'], onAvatar: '#ffffff',
    },
    dark: {
      ...minimalism.palettes.dark,
      accent: '#ffb36b', onAccent: '#2a1a0b', accentSoft: '#50321a',
      ink: '#e9edf2', secondary: '#b6bfc9', muted: '#99a5b3',
      surface: '#181c24', panel: '#202631', ground: '#101217', fill: '#2b3340', border: '#414b59',
      bubbleIn: '#181c24', bubbleInInk: '#e9edf2', bubbleOut: '#50321a', bubbleOutInk: '#e9edf2',
      avatar: ['#ffb36b'], onAvatar: '#2a1a0b',
    },
  },
}

// The one mapping of a style to the scrollbars every surface draws: the
// client's own scroll areas, its documents, diagrams and terminals. Documents
// receive it through the shared CSS variable projection.
export type ScrollbarStyle = Readonly<{thumb: string; track: string; hover: string; radius: number; width: number; inset: number}>
export const scrollbarStyle = ({color, components}: Pick<ResolvedStyle, 'color' | 'components'>): ScrollbarStyle =>
  ({thumb: color.muted, track: color.ground, hover: color.secondary, ...components.scrollbar})
export const scrollbarVariables = (style: ScrollbarStyle): Readonly<Record<string, string>> =>
  Object.fromEntries(Object.entries(style).map(([key, value]) => ['--berry-scrollbar-' + key, typeof value === 'number' ? value + 'px' : value]))

export const styles = Object.freeze({berry, minimalism, explorer, operations})
export type StyleId = keyof typeof styles
export const styleIds = Object.keys(styles) as [StyleId, ...StyleId[]]
export const defaultStyle = styleIds[0]
export const isStyleId = (value: unknown): value is StyleId => typeof value === 'string' && Object.hasOwn(styles, value)

// The reading measure is a line of prose, never the width of what it shows:
// diagrams, tables and code may take the whole conversation width.
const base = Object.freeze({contentWidth: 760, textMeasure: 560})

// A role as text is set: for a native view, and the same for an HTML element,
// whose unitless line height would be a multiple of the size.
export type TypeValue = Readonly<{fontSize: number; lineHeight: number; letterSpacing?: number; fontFamily?: string}>
export const cssType = ({lineHeight, ...value}: TypeValue): Readonly<{fontSize: number; lineHeight: string; letterSpacing?: number}> =>
  ({...value, lineHeight: `${lineHeight}px`})

export type ResolvedStyle = Readonly<{
  id: StyleId; name: string; theme: Theme; color: Palette
  font: Readonly<{sans: string | undefined; mono: string | undefined; weight: Style['font']['weight']}>
  // Each role of the type scale, and what each component sets its text in.
  type: Readonly<Record<TypeRole, TypeValue>>
  components: Components<TypeValue>
  // A size of the Berry design, scaled by the style.
  scaled(value: number): number
  // A corner of the Berry design, rounded as the style rounds.
  radius(value: number): number
  stroke(value?: number): number
  focus: Style['focus']
  opacity: Style['opacity']
  // A drop shadow, or none in a flat style.
  shadow(offset: number, blur: number): string | undefined
  selection: Style['selection']; windowBar: Style['windowBar']
  // The style's factors, for documents that apply them as CSS.
  factors: Readonly<{scaling: number; radius: number}>
  measure: Readonly<{contentWidth: number; textMeasure: number}>
}>

export function resolveStyle(id: StyleId, theme: Theme, platform: 'web' | 'native', style: Style = styles[id]): ResolvedStyle {
  const color = style.palettes[theme]
  const family = (value: Family) => platform === 'web' ? value.web : value.native
  const scaled = (value: number) => style.scaling === 1 ? value : Math.round(value * style.scaling * 2) / 2
  const set = ({size, line, tracking}: TypeSpec): TypeValue => ({fontSize: scaled(size), lineHeight: scaled(line), ...tracking === undefined ? {} : {letterSpacing: scaled(tracking)}})
  const type = Object.fromEntries(typeRoles.map(role => [role, set(style.type[role])])) as Record<TypeRole, TypeValue>
  const mono = family(style.font.mono), {card, text, prose, code, input, activity, referenceChip, progress, scrollbar, transition, icon, agentTile, signIn} = style.components
  return {id, name: style.name, theme, color,
    font: {sans: family(style.font.sans), mono, weight: style.font.weight}, type,
    components: {control: Object.fromEntries(Object.entries(style.components.control).map(([name, value]) =>
      [name, Math.max(platform === 'native' ? 48 : name === 'touch' ? 44 : 24, scaled(value))])) as Components<TypeValue>['control'],
      card: {...card, title: type[card.title], description: type[card.description], headerHeight: scaled(card.headerHeight),
      variants: Object.fromEntries(Object.entries(card.variants).map(([name, value]) => [name, {...value,
        padding: scaled(value.padding), gap: scaled(value.gap), radius: Math.round(value.radius * style.radius * style.scaling)}])) as Record<CardVariant, CardMetrics>},
      text: type[text], prose: {text: type[prose.text]}, code: {text: {...type[code.text], ...mono ? {fontFamily: mono} : {}}},
      input: {text: type[input.text], compact: type[input.compact], widths: {short: scaled(input.widths.short), standard: scaled(input.widths.standard), wide: scaled(input.widths.wide)}}, activity: {line: type[activity.line], note: type[activity.note]},
      referenceChip: {...referenceChip, title: type[referenceChip.title], detail: type[referenceChip.detail]},
      progress: {...progress, small: scaled(progress.small), medium: scaled(progress.medium), large: scaled(progress.large), stroke: scaled(progress.stroke)},
      scrollbar: {width: scaled(scrollbar.width), inset: scaled(scrollbar.inset), radius: Math.round(scrollbar.radius * style.radius * style.scaling)},
      transition, icon, agentTile: {...agentTile, corner: agentTile.corner * style.radius}, signIn},
    scaled, radius: value => style.radius === 1 && style.scaling === 1 ? value : Math.round(value * style.radius * style.scaling),
    stroke: (value = 1) => scaled(value * style.border), focus: {width: scaled(style.focus.width), offset: scaled(style.focus.offset)}, opacity: style.opacity,
    shadow: (offset, blur) => style.shadows ? `0 ${scaled(offset)}px ${scaled(blur)}px ${color.shadow}` : undefined,
    selection: style.selection, windowBar: style.windowBar, factors: {scaling: style.scaling, radius: style.radius},
    measure: {contentWidth: scaled(base.contentWidth), textMeasure: scaled(base.textMeasure)}}
}

// App cards and publication frames use one surface recipe. DOM catalogs receive
// that same resolved recipe through styleVariables.
export function cardSurface(style: ResolvedStyle, variant: CardVariant = 'standard', selected = false) {
  const metrics = style.components.card.variants[variant]
  return {borderRadius: metrics.radius, borderWidth: style.stroke(), borderColor: selected ? style.color.accent : style.color.border,
    backgroundColor: style.color.surface, boxShadow: metrics.elevated ? style.shadow(1, 3) : undefined}
}

// Readable and editable fields occupy the same rows, including in hosted HTML.
export function cardFieldLayout(style: ResolvedStyle) {
  return {labelWidth: style.scaled(48), gap: style.scaled(12), padding: style.scaled(8),
    height: style.type.bodyMedium.lineHeight + style.scaled(16), text: style.type.bodyMedium}
}

// CSS is a transport of resolved values, never a second design or palette.
export const radiusSizes = {xs: 4, sm: 6, md: 8, lg: 12, xl: 16} as const
export const shadowSizes = {sm: [1, 3], md: [4, 12], lg: [10, 30]} as const
export const selectedBackground = (style: Pick<ResolvedStyle, 'color' | 'selection'>): string =>
  style.selection === 'ink' ? 'transparent' : style.color.accentSoft
export function styleVariables(style: ResolvedStyle, inline = false): Readonly<Record<string, string>> {
  const {color, font, type, stroke, focus, opacity, components} = style
  const colors = {background: color.surface, ground: color.ground, foreground: color.ink, card: inline ? color.bubbleIn : color.surface,
    primary: color.accent, 'primary-foreground': color.onAccent, 'primary-container': color.accentSoft, 'surface-container': color.panel,
    muted: color.fill, 'muted-foreground': color.secondary, border: color.border, destructive: color.danger, 'destructive-foreground': color.onDanger, 'avatar-foreground': color.onAvatar,
    scrim: color.scrim, added: color.added, 'added-soft': color.addedSoft, removed: color.removed, 'removed-soft': color.removedSoft,
    notice: color.notice, 'notice-ink': color.noticeInk,
    'selected-background': selectedBackground(style), shadow: style.shadow(1, 3) ? color.shadow : 'transparent'}
  const bars = scrollbarStyle(style)
  const field = cardFieldLayout(style)
  return Object.fromEntries([
    ...(['labelWidth', 'gap', 'padding', 'height'] as const).map(name => ['--berry-card-field-' + name, field[name] + 'px']),
    ...(['title', 'description'] as const).flatMap(role => [
      ['--berry-card-' + role + '-size', components.card[role].fontSize + 'px'],
      ['--berry-card-' + role + '-line', components.card[role].lineHeight + 'px'],
    ]),
    ...Object.entries(components.card.variants).flatMap(([name, metrics]) => {
      const surface = cardSurface(style, name as CardVariant)
      return [['--berry-card-' + name + '-radius', surface.borderRadius + 'px'], ['--berry-card-' + name + '-padding', metrics.padding + 'px'],
        ['--berry-card-' + name + '-gap', metrics.gap + 'px'], ['--berry-card-' + name + '-shadow', surface.boxShadow ?? 'none']]
    }),
    ...Object.entries(colors).map(([key, value]) => ['--berry-' + key, value]),
    ['--berry-primary-rgb', [1, 3, 5].map(offset => parseInt(color.accent.slice(offset, offset + 2), 16)).join(', ')],
    ...Object.entries(color.terminal).map(([key, value]) => ['--berry-terminal-' + key, value]),
    ...Object.entries(scrollbarVariables(bars)),
    ['--berry-radius', String(style.factors.radius * style.factors.scaling)], ['--berry-scaling', String(style.factors.scaling)],
    ['--berry-spacing', style.scaled(4) + 'px'], ['--berry-border-width', stroke() + 'px'],
    ['--berry-focus-width', focus.width + 'px'], ['--berry-focus-offset', focus.offset + 'px'],
    ['--berry-opacity-disabled', String(opacity.disabled)], ['--berry-opacity-pressed', String(opacity.pressed)],
    ['--berry-font-sans', font.sans ?? 'system-ui'], ['--berry-font-mono', font.mono ?? 'monospace'],
    ...Object.entries(font.weight).map(([key, value]) => ['--berry-font-weight-' + key, value]),
    ...Object.entries(type).flatMap(([key, value]) => [['--berry-type-' + key + '-size', value.fontSize + 'px'],
      ['--berry-type-' + key + '-line', value.lineHeight + 'px'], ['--berry-type-' + key + '-tracking', (value.letterSpacing ?? 0) + 'px']]),
    ...Object.entries(radiusSizes).map(([key, value]) => ['--berry-radius-' + key, style.radius(value) + 'px']),
    ...Object.entries(shadowSizes).map(([key, [offset, blur]]) => ['--berry-shadow-' + key, style.shadow(offset, blur) ?? 'none']),
    ...Object.entries(components.control).map(([name, value]) => ['--berry-control-' + name, value + 'px']),
    ['--berry-icon-size', style.scaled(components.icon.size * components.icon.scaling) + 'px'],
    ['--berry-progress-size', components.progress.medium + 'px'], ['--berry-progress-duration', components.progress.duration + 'ms'],
    ['--berry-transition-duration', components.transition.duration + 'ms'],
  ])
}

// Static documents (documentation, website) embed one generated custom-property
// sheet per style instead of redefining palette or typography tokens.
export function styleSheet(id: StyleId, themes: readonly Theme[] = ['light', 'dark']): string {
  return themes.map(theme => {
    const declarations = Object.entries(styleVariables(resolveStyle(id, theme, 'web')))
      .map(([name, value]) => `  ${name}: ${value};`)
    return `${theme === 'light' ? ':root' : '.dark'} {\n${declarations.join('\n')}\n}\n`
  }).join('\n')
}

// Shiki TextMate theme derived from the style palette for code and YAML frontmatter.
export function shikiTheme(id: StyleId, theme: Theme) {
  const color = styles[id].palettes[theme]
  return {
    name: id + '-' + theme,
    type: theme,
    settings: [
      {settings: {foreground: color.ink, background: color.surface}},
      {scope: ['comment', 'punctuation.definition.comment'], settings: {foreground: color.codeComment}},
      {scope: ['keyword', 'storage', 'constant.language'], settings: {foreground: color.codeKeyword}},
      {scope: ['string', 'constant.other.symbol'], settings: {foreground: color.codeString}},
      {scope: ['constant.numeric', 'entity.name'], settings: {foreground: color.codeNumber}},
    ],
  }
}
