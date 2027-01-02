import { Text } from '@workampo/ui/content'
import { CardRow } from '../../../../_shared/layout/_shared/card-row'
import { Stack } from '../../../../_shared/layout/_shared/stack'

// A datum of Mi cuenta that is only read there, with why under it.
export function AccountFact({ label, value, why }: { label: string; value: string; why: string }) {
  return (
    <CardRow>
      <Stack gap="xs">
        <Text size="xs" tone="muted">
          {label}
        </Text>
        <Text weight="medium" dir="auto">
          {value}
        </Text>
        <Text size="xs" tone="muted">
          {why}
        </Text>
      </Stack>
    </CardRow>
  )
}
