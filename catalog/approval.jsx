import {useState} from 'react'
import {Button, Card, CardHeader, Text} from '@berry/ui'

export default function Approval() {
  const [approved, setApproved] = useState(false)
  return <Card><CardHeader title="Invoice INV-42" />
    <Text>Northline Supply · 12 monitors · $2,400</Text>
    <Text>The quantity and total match purchase order PO-183.</Text>
    <Text accessibilityLiveRegion="polite">{approved ? 'Approved' : 'Awaiting approval'}</Text>
    <Button label="Approve invoice" primary disabled={approved} onPress={() => setApproved(true)} />
  </Card>
}
