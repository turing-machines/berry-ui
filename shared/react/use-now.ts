import {useEffect, useState} from 'react'
import {useScreenActive} from '../ui/screen-activity.ts'

// View clocks stop with their screen; independently running work is unaffected.
export function useNow(running: boolean) {
  const [now, setNow] = useState(Date.now), active = useScreenActive() && running
  useEffect(() => {
    if (!active) return
    setNow(Date.now())
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [active])
  return now
}
