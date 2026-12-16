import {useState} from 'react'
import {Button, Card, CardHeader, ProgressIndicator, Text} from '@berry/ui'

const stages = ['Collect source documents', 'Verify citations', 'Prepare findings']

export default function Work() {
  const [completed, setCompleted] = useState(0)
  return <Card><CardHeader title="Research review" />
    <ProgressIndicator label="Review progress" value={completed / stages.length} />
    <Text accessibilityLiveRegion="polite">{completed} of {stages.length} steps complete</Text>
    {completed < stages.length && <Button label={stages[completed]} onPress={() => setCompleted(count => count + 1)} />}
  </Card>
}
