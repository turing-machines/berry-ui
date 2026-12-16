import type {ImageStyle, TextStyle, ViewStyle} from 'react-native'
import type {ResolvedStyle} from '../ui/styles.ts'

export const fill = {flex: 1}
export const surface = (color: string) => ({flex: 1, backgroundColor: color})
export const swatchColor = (color: string) => ({backgroundColor: color})

export function pressFeedback(disabled: boolean, pressed: boolean, opacity: ResolvedStyle['opacity']) {
  return {opacity: disabled ? opacity.disabled : pressed ? 0.8 : 1}
}

export function designBookStyles({scaled, type, font, stroke, color}: ResolvedStyle) {
  return {
    page: {width: '100%', maxWidth: scaled(1320), alignSelf: 'center', padding: scaled(20), gap: scaled(18), paddingBottom: scaled(48)},
    header: {flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: scaled(16)},
    heading: {flex: 1, minWidth: 220, gap: scaled(4)},
    title: {...type.titleLarge, fontWeight: font.weight.bold},
    controls: {flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: scaled(12)},
    directionSelect: {width: scaled(250), maxWidth: '100%'},
    chapterSelect: {width: scaled(260), maxWidth: '100%'},
    caption: {gap: scaled(4)},
    captionTitle: {...type.titleSmall, fontWeight: font.weight.semibold},
    chapter: {width: '100%', maxWidth: scaled(960), alignSelf: 'center', gap: scaled(24)},
    headline: {...type.headlineMedium, fontWeight: font.weight.bold},
    swatchLabel: {gap: scaled(6), width: scaled(80)},
    swatch: {height: scaled(32), borderWidth: stroke(), borderColor: color.border},
  } satisfies Record<string, ViewStyle | TextStyle | ImageStyle>
}

export function billingStyles({type, scaled, color, stroke}: ResolvedStyle) {
  return {
    balance: {...type.displaySmall, fontVariant: ['tabular-nums']},
    purchase: {gap: scaled(4)},
    form: {gap: scaled(20), paddingTop: scaled(4)},
    amount: {gap: scaled(10)},
    currency: {...type.labelMedium, color: color.muted, paddingRight: scaled(14)},
    amountInput: {...type.headlineLarge, paddingVertical: scaled(16), fontVariant: ['tabular-nums']},
    presets: {flexDirection: 'row', gap: scaled(8)},
    receipt: {gap: scaled(6), paddingTop: scaled(16), borderTopWidth: stroke(), borderTopColor: color.border},
    total: {flexDirection: 'row', justifyContent: 'space-between', gap: scaled(12)},
    payment: {flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: scaled(6)},
  } satisfies Record<string, ViewStyle | TextStyle | ImageStyle>
}

export function usageStyles({scaled, type}: ResolvedStyle) {
  return {
    overview: {flexDirection: 'row', flexWrap: 'wrap', gap: scaled(32)},
    summary: {gap: scaled(6), flexBasis: scaled(180), flexGrow: 1},
    total: {...type.headlineLarge, fontVariant: ['tabular-nums']},
    chart: {flexBasis: scaled(280), flexGrow: 2},
  } satisfies Record<string, ViewStyle | TextStyle | ImageStyle>
}

export function signInStyles({scaled, type, font, components: {signIn}, stroke}: ResolvedStyle) {
  return {
    heading: {gap: scaled(8)},
    title: {...type.headlineLarge, fontWeight: font.weight.bold},
    method: {height: scaled(44), borderRadius: scaled(22), borderWidth: stroke(1), borderColor: signIn.border, backgroundColor: signIn.background,
      flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: scaled(10)},
    label: {...type.labelLarge, fontWeight: font.weight.medium, color: signIn.ink},
    choices: {gap: scaled(12)},
    providerButton: {height: scaled(44)},
    providerArtwork: {width: '100%', height: scaled(44)},
    providerIcon: {width: scaled(18), height: scaled(18)},
    code: {...type.headlineSmall, textAlign: 'center', letterSpacing: scaled(8), fontVariant: ['tabular-nums']},
  } satisfies Record<string, ViewStyle | TextStyle | ImageStyle>
}

export function connectionStyles({type, color, scaled, radius, stroke}: ResolvedStyle) {
  return {
    account: {flexDirection: 'row', alignItems: 'center',
      gap: scaled(12), padding: scaled(16),
      borderWidth: stroke(), borderColor: color.border, borderRadius: radius(12)},
    email: {flex: 1, ...type.labelLarge},
    actions: {gap: scaled(4)},
  } satisfies Record<string, ViewStyle | TextStyle>
}

export function shellStyles({scaled, type, color, stroke}: ResolvedStyle, width: number) {
  const compact = width > 0 && width < scaled(880)
  return {
    compact,
    sidebar: {flex: 1, padding: scaled(16), gap: scaled(16), backgroundColor: color.ground},
    brand: {paddingVertical: scaled(8)},
    sections: {gap: scaled(16)},
    links: {gap: scaled(2)},
    sectionTitle: {...type.labelMedium, color: color.secondary, padding: scaled(8)},
    divider: {gap: scaled(2), paddingTop: scaled(8), borderTopWidth: stroke(), borderTopColor: color.border},
    runtimeList: {maxHeight: scaled(280)},
    hint: {...type.bodySmall, color: color.muted, padding: scaled(8)},
    account: {paddingTop: scaled(10), borderTopWidth: stroke(), borderTopColor: color.border},
    identity: {flex: 1, minWidth: 0, flexDirection: 'row', gap: scaled(8), alignItems: 'center', paddingVertical: scaled(6)},
    identityLabel: {flex: 1, minWidth: 0, ...type.bodySmall, color: color.secondary},
    layout: {flex: 1, flexDirection: 'row'},
    rail: {width: scaled(256), borderRightWidth: stroke(), borderRightColor: color.border},
    main: {flex: 1, minWidth: 0, backgroundColor: color.surface},
    header: {minHeight: scaled(64), flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
      gap: scaled(12), paddingHorizontal: scaled(compact ? 20 : 32), borderBottomWidth: stroke(), borderBottomColor: color.border},
    navigation: {flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: scaled(12)},
    notice: {padding: scaled(16)},
  } satisfies Record<string, boolean | ViewStyle | TextStyle>
}
