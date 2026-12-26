import { Row } from '../../../../_shared/layout/_shared/row'
import { RecordLink } from '../../../../_shared/record/_shared/record-link'
import { RecordName } from '../../../../_shared/record/_shared/record-name'
import { PersonAvatar } from '../../_shared/person-avatar'

// Who invited someone: their avatar opens their card and their name their record, over the same list.
export function Inviter({
  slug,
  inviter: { userId, name },
}: {
  slug: string
  inviter: { userId: string; name: string | null }
}) {
  return (
    <Row>
      <PersonAvatar person={{ userId, name, state: 'member' }} size="sm" />
      <RecordLink
        to="/c/$slug/team"
        params={{ slug }}
        search={
          ((previous: Record<string, unknown>) => ({
            ...previous,
            invitation: undefined,
            member: userId,
          })) as never
        }
      >
        <RecordName>{name}</RecordName>
      </RecordLink>
    </Row>
  )
}
