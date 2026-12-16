import type {DialogProps} from './contracts.ts'
import {ScrollView, View} from 'react-native'
import {Text} from './text.tsx'
import {useStyle} from './style.tsx'
import {Modal} from '../platform/modal'
import {CloseButton} from './close-button.tsx'
import {Controls} from './control-density.tsx'
import {ActionRow} from './action-row.tsx'


export function Dialog(props: DialogProps) {
  const {title, close, children, actions, footer} = props
  const {color, scaled, font, type, components} = useStyle()
  const width = !props.wide && props.maxWidth === undefined ? {maxWidth: components.input.widths.standard + scaled(40)} : {}
  return <Modal {...props} {...width}>
    <View style={{flexShrink: 1, minHeight: 0, padding: scaled(16), gap: scaled(12)}}>
      <View style={{flexDirection: 'row', flexShrink: 0, alignItems: 'center', gap: scaled(12), paddingHorizontal: scaled(4)}}>
        <Text accessibilityRole="header" style={{flex: 1, ...type.titleLarge, fontWeight: font.weight.semibold, color: color.ink}}>{title}</Text>
        <Controls density="toolbar">{actions}
          <CloseButton label={`Close ${title.toLowerCase()}`} onPress={close} />
        </Controls>
      </View>
      <ScrollView testID="dialog-content" style={{flexShrink: 1, minHeight: 0}} contentContainerStyle={{gap: scaled(8), padding: scaled(4)}} keyboardShouldPersistTaps="handled">{children}</ScrollView>
      {!!footer && <View style={{paddingHorizontal: scaled(4)}}><ActionRow align="end">{footer}</ActionRow></View>}
    </View>
  </Modal>
}
