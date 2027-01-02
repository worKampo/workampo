import { useMatch } from '@tanstack/react-router'
import { SkeletonList, SkeletonPage } from '@workampo/ui/feedback'
import { Page, usePageWidth } from '@workampo/ui/layout'
import { useTranslation } from 'react-i18next'

// What the content area shows while a page inside a layout arrives (docs/design/patterns.md, "Loading in detail"):
// the skeleton of the page that is coming, from what its route says in `staticData.loading`. The layout stays.
export function PageLoading() {
  const { t, i18n } = useTranslation(['companies', 'common'])
  const { staticData, status } = useMatch({ strict: false })
  const { loading } = staticData
  // A table's page is wider: asked for from now, so that nothing moves when it arrives.
  usePageWidth(loading?.list === 'table' ? 0 : null)
  const label = t('states.loading', { ns: 'common' })
  // The router waited its 300 ms with the page before still on screen. A page already open that waits for something
  // else (`status` is no longer pending) has not waited yet.
  const delayed = status !== 'pending'

  if (!loading) return <SkeletonPage label={label} delayed={delayed} />

  // Not among the texts asked for above: the app would wait for those of the backoffice, which it never has.
  const titleOf = i18n.getFixedT(null, ['companies', 'backoffice'])

  return (
    <Page title={titleOf(loading.title)}>
      <SkeletonList shape={loading.list} label={label} delayed={delayed} />
    </Page>
  )
}
