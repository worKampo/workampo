import { Text } from '@workampo/ui/content'
import { RecordName } from './record-name'

// Where an access is, «Sede Norte › **Almacén Norte**»: the unit stands out over the way to it. A long one wraps.
export function PlaceName({ above, name }: { above: readonly string[]; name: string }) {
  return (
    <Text tone="muted">
      {above.length > 0 && <bdi>{above.join(' › ')} › </bdi>}
      <RecordName>
        <strong>{name}</strong>
      </RecordName>
    </Text>
  )
}
