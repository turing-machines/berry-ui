import type {ScreenViewProps} from '../ui/contracts.ts'

// Selection changes paint and input together. Hidden screens retain their
// viewport and rendering frames: a document opened behind another tab must
// finish preparing. Paint, input and accessibility follow the same selection
// without suspending a hidden document's decoder.
export function ScreenView({active, children, element}: ScreenViewProps) {
  return <div ref={element} data-screen data-active={active} inert={!active} aria-hidden={!active}>{children}</div>
}
