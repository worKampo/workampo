import { getRouteApi } from '@tanstack/react-router'
import { Button } from '@workampo/ui/actions'
import { Text } from '@workampo/ui/content'
import { SkeletonList } from '@workampo/ui/feedback'
import { Page } from '@workampo/ui/layout'
import { useCallback, useEffect, useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { useUnits } from '#app/use-cases/companies/units/list-units/list-units.hook'
import { useDocumentTitle } from '../../../_shared/document-title/document-title'
import { useRouteDrawer } from '../../../_shared/drawer/route-drawer/route-drawer'
import { LoadError } from '../../../_shared/load-error'
import { useToast } from '../../../_shared/toast/toast'
import { WorkspaceIcons } from '../_shared/workspace-icons'
import { DeactivateDialog } from './deactivate/_shared/deactivate-dialog'
import { useReactivate } from './deactivate/_shared/use-reactivate'
import { UnitDrawer } from './drawer/_shared/unit-drawer'
import { UnitCreateDrawer } from './drawer/unit-create-drawer/unit-create-drawer'
import { UnitsList } from './list/_shared/units-list'
import { EmptyTree } from './structure.empty-tree'
import { MoveDialog } from './structure.move-dialog'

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
  const [deactivating, setDeactivating] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const toast = useToast()
  // After the dialog is gone: a toast mounted inside a modal that closes at once would be lost with it.
  useEffect(() => {
    if (notice === null) return
    toast({ tone: 'success', text: notice })
    setNotice(null)
  }, [notice, toast])
  const reactivate = useReactivate(slug, units.data)
  const { open: openRecord } = record
  const { open: openCreate } = creating
  const onOpen = useCallback((id: string) => openRecord(id), [openRecord])
  const onAddInside = useCallback((id: string) => openCreate(id), [openCreate])
  const onMove = useCallback((id: string) => setMoving(id), [])
  const onDeactivate = useCallback((id: string) => setDeactivating(id), [])

  const title = t('page.title')
  const loadError = (
    <LoadError
      title={t('page.load_error')}
      detail={t('page.load_error_detail')}
      error={units.error}
      onRetry={() => void units.refetch()}
    />
  )
  // A failed refetch with the data in hand keeps the page (an open drawer keeps what was typed): the notice goes
  // with the notices; only a load with nothing to show is the whole error.
  if (!units.data && units.isError) {
    return <Page title={title}>{loadError}</Page>
  }
  if (!units.data) {
    return (
      <Page title={title}>
        <SkeletonList shape="tree" label={t('states.loading', { ns: 'common' })} />
      </Page>
    )
  }

  const data = units.data
  const root = data.items.find((row) => row.isRoot)
  const canCreate = data.scope.manageAnywhere || data.scope.branch !== null
  const empty = data.items.every((row) => row.isRoot)
  const create = canCreate ? (
    <Button aria-label={t('page.new_label')} onClick={() => openCreate(root?.id ?? '')}>
      {WorkspaceIcons.plus}
      {t('page.new')}
    </Button>
  ) : null
  // Read-only notices are part of the page's text, after the list (docs/design/patterns.md, "Notices": a standing
  // explanation is not a banner).
  const notices = (
    <>
      {units.isError && loadError}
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
          {root && (
            <EmptyTree root={root} onCreate={canCreate ? () => openCreate(root.id) : undefined} />
          )}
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
          onDeactivate={onDeactivate}
          onReactivate={reactivate}
        >
          {notices}
        </UnitsList>
      )}
      {record.value !== undefined && (
        <UnitDrawer
          key={record.value}
          slug={slug}
          units={data}
          id={record.value}
          onMove={onMove}
          onDeactivate={onDeactivate}
        />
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
            setNotice(text)
          }}
        />
      )}
      {deactivating && (
        <DeactivateDialog
          slug={slug}
          units={data}
          id={deactivating}
          onClose={() => setDeactivating(null)}
          onDone={(text) => {
            // The unit's record, if open, goes with it: a deactivated unit is no longer there to edit.
            setDeactivating(null)
            if (record.value === deactivating) record.close()
            setNotice(text)
          }}
        />
      )}
    </>
  )
}
