import {useStyle} from './style.tsx'
import {ProgressIndicatorView, type ProgressIndicatorProps} from './progress-indicator-view.tsx'
import {useScreenActive} from './screen-activity.ts'

export function ProgressIndicator(props: ProgressIndicatorProps) {
  return <ProgressIndicatorView {...props} active={useScreenActive()} look={useStyle()} />
}
