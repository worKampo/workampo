import { getRouteApi } from '@tanstack/react-router'
import { Button } from '@workampo/ui/actions'
import { Text } from '@workampo/ui/content'
import { Banner, EmptyState, SkeletonList } from '@workampo/ui/feedback'
import { Page } from '@workampo/ui/layout'
import { useCallback, useEffect, useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { ApiError } from '#app/use-cases/_shared/api-error'
import { useUnits } from '#app/use-cases/companies/units/list-units/list-units.hook'
import { useDocumentTitle } from '../../../_shared/document-title/document-title'
import { useRouteDrawer } from '../../../_shared/drawer/route-drawer'
import { Stack } from '../../../_shared/layout/stack'
import { Reference } from '../../../_shared/system-pages/reference'
import { useToast } from '../../../_shared/toast/toast'
import { UnitCreateDrawer } from './drawer/unit-create-drawer'
import { UnitDrawer } from './drawer/unit-drawer'
import { UnitsList } from './list/units-list'
import { MoveDialog } from './move/move-dialog'
import { StructureIcons } from './structure-icons'

const companyRoute = getRouteApi('/c/$slug')

// Empresa › Estructura: the company's tree of units. Everyone who belongs to the company can open it; what a role
// cannot change it only reads (the list, the record and the notices say so).
export function StructurePage() {
  const { t } = useTranslation('structure')
  const { slug } = companyRoute.useParams()
  useDocumentTitle(t('page.title'))
  const units = useUnits(slug)
  const record = useRouteDrawer('unit')
  const creating = useRouteDrawer('new')
  const [moving, setMoving] = useState<string | null>(null)
  const [moved, setMoved] = useState<string | null>(null)
  const toast = useToast()
  // After the dialog is gone: a toast mounted inside a modal that closes at once would be lost with it.
  useEffect(() => {
    if (moved === null) return
    toast({ tone: 'success', text: moved })
    setMoved(null)
  }, [moved, toast])
  const { open: openRecord } = record
  const { open: openCreate } = creating
  const onOpen = useCallback((id: string) => openRecord(id), [openRecord])
  const onAddInside = useCallback((id: string) => openCreate(id), [openCreate])
  const onMove = useCallback((id: string) => setMoving(id), [])

  const title = t('page.title')
  if (units.isError) {
    const reference = units.error instanceof ApiError ? units.error.reference : undefined
    return (
      <Page title={title}>
        <Banner
          variant="negative"
          action={
            <Button variant="secondary" size="small" onClick={() => void units.refetch()}>
              {t('page.retry')}
            </Button>
          }
        >
          <Stack>
            <span>
              <strong>{t('page.load_error')}</strong> {t('page.load_error_detail')}
            </span>
            {reference && <Reference reference={reference} />}
          </Stack>
        </Banner>
      </Page>
    )
  }
  if (!units.data) {
    return (
      <Page title={title}>
        <SkeletonList label={t('states.loading', { ns: 'common' })} />
      </Page>
    )
  }

  const data = units.data
  const root = data.items.find((row) => row.isRoot)
  const canCreate = data.scope.manageAnywhere || data.scope.branch !== null
  const empty = data.items.every((row) => row.isRoot)
  const create = canCreate ? (
    <Button aria-label={t('page.new_label')} onClick={() => openCreate(root?.id ?? '')}>
      {StructureIcons.plus}
      {t('page.new')}
    </Button>
  ) : null
  // Read-only notices are part of the page's text, after the list (docs/design/patterns.md, "Notices": a standing
  // explanation is not a banner).
  const notices = (
    <>
      {!canCreate && (
        <Text size="xs" tone="muted">
          {t('page.read_only')}
        </Text>
      )}
      {data.scope.branch && !data.scope.manageAnywhere && (
        <Text size="xs" tone="muted">
          <Trans
            t={t}
            i18nKey="page.branch"
            values={{ unit: data.scope.branch.name }}
            components={{ name: <bdi /> }}
          />
        </Text>
      )}
    </>
  )

  return (
    <>
      {empty ? (
        <Page title={title} actionsStay actions={create}>
          <EmptyState
            fills
            icon={StructureIcons.tree}
            title={t('empty.title')}
            action={
              canCreate ? (
                <Button onClick={() => openCreate(root?.id ?? '')}>{t('empty.create')}</Button>
              ) : undefined
            }
          >
            {t('empty.text')}
          </EmptyState>
          {notices}
        </Page>
      ) : (
        <UnitsList
          title={title}
          units={data}
          actions={create}
          onOpen={onOpen}
          onAddInside={onAddInside}
          onMove={onMove}
        >
          {notices}
        </UnitsList>
      )}
      {record.value !== undefined && (
        <UnitDrawer key={record.value} slug={slug} units={data} id={record.value} onMove={onMove} />
      )}
      {creating.value !== undefined && (
        <UnitCreateDrawer
          key={creating.value}
          slug={slug}
          units={data}
          initialParent={creating.value}
        />
      )}
      {moving && (
        <MoveDialog
          slug={slug}
          units={data}
          id={moving}
          onClose={() => setMoving(null)}
          onMoved={(text) => {
            setMoving(null)
            setMoved(text)
          }}
        />
      )}
    </>
  )
}
