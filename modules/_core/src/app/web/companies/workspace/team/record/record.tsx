import { CopyLine } from '@workampo/ui/actions'
import { Tabs } from '@workampo/ui/layout'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useMe } from '#app/use-cases/access/me.hook'
import type { MemberRow } from '#app/use-cases/companies/members/list-members/list-members.hook'
import {
  type Member,
  useMember,
} from '#app/use-cases/companies/members/person-summary/person-summary.record.hook'
import { useCompanyContext } from '#app/use-cases/companies/workspace/read-context/read-context.hook'
import { useCopy } from '../../../../_shared/copy/copy.hook'
import { RouteDrawer } from '../../../../_shared/drawer/route-drawer/route-drawer'
import { firstName } from '../../../../_shared/first-name/first-name'
import { Stack } from '../../../../_shared/layout/_shared/stack'
import { LoadError } from '../../../../_shared/load-error'
import { DrawerAccess } from '../../../../_shared/no-access/drawer-access/drawer-access'
import { RecordSkeleton } from '../../../../_shared/record/_shared/record-skeleton'
import { useRetry } from '../../../../_shared/retry.hook'
import { useRecordTab } from '../../../../_shared/tabs/record-tab/record-tab.hook'
import { useToast } from '../../../../_shared/toast/toast'
import { LatestChanges } from '../../_shared/latest-changes/latest-changes'
import { PersonAvatar } from '../../_shared/person-avatar'
import { RemoveDialog } from '../remove-dialog/remove-dialog'
import type { RecordTask } from '../team.people.hook'
import { useGiving } from './give-access/give-access.hook'
import type { RowChange } from './record.access-changes.hook'
import { RecordFacts } from './record.facts'
import { type AccessReader, MemberAccesses } from './record.member-accesses'
import { RecordRemoval } from './record.removal'

// The owner's own record says where the ownership is passed on, as anyone's record of them does.
function readerOf({
  me,
  member,
}: {
  me: string | undefined
  member: Member | undefined
}): AccessReader {
  if (!me || !member) return 'unknown'
  if (member.roles.some(({ roleKey }) => roleKey === 'owner')) return 'owner'

  return member.userId === me ? 'own' : 'manager'
}

// The record of a person of the company, in tabs: when they joined, who invited them and, at its end, removing them;
// their accesses, the only thing that changes here; and, for who may read it, their latest changes. `row` is what the
// list knows of them, which shows at once.
export function MemberRecord({
  slug,
  userId,
  row,
  task,
  startChange,
  onRemoved,
  onLost,
}: {
  slug: string
  userId: string
  row: MemberRow | undefined
  // What it is opened for: the block to give an access, or the question before removing them, is open already.
  task: RecordTask | undefined
  startChange: () => RowChange
  // The page says it once the record is gone.
  onRemoved: (text: string) => void
  onLost: () => void
}) {
  const { t } = useTranslation('team')
  const company = useCompanyContext(slug)
  const me = useMe()
  const { copyText } = useCopy()
  const member = useMember({ slug, userId, onLost })
  const content = useRef<HTMLDivElement>(null)
  const retry = useRetry(member, () =>
    content.current?.querySelector('[role="tab"][aria-selected="true"]'),
  )
  // The history is of the whole company: only who administers it all reads it.
  const role = company.data?.role
  const place = company.data?.name ?? ''
  const seesHistory = role === 'owner' || role === 'admin'
  const [tab, setTab] = useRecordTab(['general', 'access', ...(seesHistory ? ['history'] : [])])
  const giving = useGiving({ startsOpen: task === 'give' })
  const [isAsking, setIsAsking] = useState(task === 'remove')
  const toast = useToast()
  const { data } = member
  const known = member.isMissing ? undefined : (data ?? row)
  const name = known && (known.name || known.email)
  // The email goes under the name or, without one, is the title: its copy goes with it.
  const copy = known && {
    label: t('record.copy_email'),
    onCopy: () => void copyText(known.email, t('record.email_copied')),
  }
  const reader = readerOf({ me: me.data?.id, member: data })
  const tabs = [
    { id: 'general', label: t('record.general') },
    {
      id: 'access',
      label: data ? t('record.access_count', { count: data.roles.length }) : t('record.accesses'),
    },
    ...(seesHistory ? [{ id: 'history', label: t('record.history') }] : []),
  ]

  return (
    <>
      <RouteDrawer
        param="member"
        type="record"
        readOnly={reader !== 'manager'}
        dirty={giving.isDirty}
        title={name ?? t('record.title')}
        avatar={
          name !== undefined && (
            <PersonAvatar person={{ userId, name, state: 'member' }} size="lg" />
          )
        }
        meta={known?.name && copy && <CopyLine {...copy}>{known.email}</CopyLine>}
        titleCopy={known?.name ? undefined : copy}
      >
        {member.isMissing ? (
          <DrawerAccess kind="not_found" place={place} />
        ) : (
          <Stack ref={content} gap="lg">
            {retry.failure && (
              <LoadError
                title={t('record.load_error')}
                detail={t('page.load_error_detail')}
                error={retry.failure.error}
                {...retry.notice}
              />
            )}
            {(data || !retry.failure) && (
              <Tabs
                items={tabs}
                value={tab}
                onChange={setTab}
                label={t('record.tabs')}
                idPrefix="member"
              >
                {tab === 'history' ? (
                  <LatestChanges
                    slug={slug}
                    of={{ about: userId }}
                    lead={t('record.history_lead')}
                    allLabel={t('record.history_all_label')}
                  />
                ) : (
                  !data && <RecordSkeleton label={t('record.loading')} />
                )}
                {tab === 'general' && data && (
                  <Stack gap="lg">
                    <RecordFacts slug={slug} member={data} />
                    {reader === 'manager' && (
                      <RecordRemoval member={data} onAsk={() => setIsAsking(true)} />
                    )}
                  </Stack>
                )}
                {tab === 'access' && data && (
                  <MemberAccesses
                    slug={slug}
                    member={data}
                    reader={reader}
                    giving={giving}
                    startChange={startChange}
                  />
                )}
              </Tabs>
            )}
          </Stack>
        )}
      </RouteDrawer>
      {isAsking && data && reader === 'manager' && !data.hasAccessOutside && (
        <RemoveDialog
          slug={slug}
          company={place}
          member={data}
          onClose={() => setIsAsking(false)}
          onDone={() => {
            setIsAsking(false)
            onRemoved(t('removal.done', { name, company: place }))
          }}
          onGone={() => {
            setIsAsking(false)
            toast({ tone: 'error', text: t('removal.gone', { name: firstName(data) }) })
          }}
        />
      )}
    </>
  )
}
