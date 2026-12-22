import { useMatches, useNavigate } from '@tanstack/react-router'
import type { TitleTools } from '@workampo/ui/layout'
import { Drawer } from '@workampo/ui/overlays'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useCopy } from '../../copy/copy.hook'
import { HELP_PUBLISHED } from '../../help/_shared/help-switch'
import { drawerHelpKeyOf, helpHref } from '../../help/help-key/help-key'
import { RECORD_TAB } from '../../tabs/record-tab/record-tab.hook'

// A drawer whose open state lives in the URL: `?<param>=<value>`. Opening pushes a history entry, so Back
// closes it and Forward reopens it; closing removes its param and the record's tab, and keeps the rest.
export function useRouteDrawer(param: string): {
  value: string | undefined
  open: (value: string | number) => void
  close: () => void
} {
  const last = useMatches().at(-1)
  const navigate = useNavigate()
  const asked = (last?.search as Record<string, unknown> | undefined)?.[param]
  const value = asked === undefined || asked === null ? undefined : String(asked)
  // The router writes a string as JSON, so a number-like value goes as a number to keep `?item=7` plain.
  const plain = (next: string | number) =>
    typeof next === 'string' && next !== '' && String(Number(next)) === next ? Number(next) : next
  const go = (next: string | number | undefined) =>
    void navigate({
      to: '.',
      // The page's own search is not known here, so the reducer is typed loosely.
      search: ((previous: Record<string, unknown>) => ({
        ...previous,
        [param]: next,
        ...(next === undefined && { [RECORD_TAB]: undefined }),
      })) as never,
    })

  return { value, open: (next) => go(plain(next)), close: () => go(undefined) }
}

export function RouteDrawer({
  param,
  type,
  readOnly,
  saveBar,
  title,
  avatar,
  meta,
  dirty,
  footer,
  children,
}: {
  param: string
  type?: 'record' | 'form'
  readOnly?: boolean
  saveBar?: {
    onSave?: () => void
    form?: string
    busy?: boolean
    // The texts of the bar when they are not the default ones, such as a create form's own save text.
    labels?: Partial<Record<'text' | 'cancel' | 'save' | 'saving', string>>
  }
  title: string
  avatar?: ReactNode
  meta?: ReactNode
  dirty?: boolean
  footer?: ReactNode
  children: ReactNode
}) {
  const { t } = useTranslation('common')
  const { copyLink } = useCopy()
  const { value, close } = useRouteDrawer(param)
  const last = useMatches().at(-1)
  const declaration = last?.staticData.drawers?.find((drawer) => drawer.param === param)
  const published = last?.context.helpPublished ?? HELP_PUBLISHED
  const target =
    published && last && declaration
      ? drawerHelpKeyOf(last, declaration, last.search as Record<string, unknown>)
      : null
  const tools: TitleTools = {
    ...(target && {
      help: {
        href: helpHref(target),
        label: t('drawer.help_new_tab'),
        tooltip: t('drawer.help'),
      },
    }),
    ...(declaration?.link !== false && {
      copy: { label: t('title_tools.copy_link'), onCopy: () => void copyLink() },
    }),
  }

  return (
    // Another record is another drawer: a question asked about the last one does not close this one.
    <Drawer
      key={value}
      open={value !== undefined}
      {...(type !== undefined && { type })}
      {...(readOnly !== undefined && { readOnly })}
      {...(saveBar && {
        saveBar: {
          ...(saveBar.onSave && { onSave: saveBar.onSave }),
          ...(saveBar.form && { form: saveBar.form }),
          busy: saveBar.busy ?? false,
          labels: {
            text: t('drawer.save_bar.text'),
            cancel: t('drawer.save_bar.cancel'),
            save: t('drawer.save_bar.save'),
            saving: t('drawer.save_bar.saving'),
            ...saveBar.labels,
          },
        },
      })}
      title={title}
      avatar={avatar}
      meta={meta}
      dirty={dirty ?? false}
      onClose={close}
      tools={tools}
      footer={footer}
      labels={{
        close: t('drawer.close'),
        discard: {
          title: t('drawer.discard.title'),
          description: t('drawer.discard.text'),
          keep: t('drawer.discard.keep'),
          confirm: t('drawer.discard.confirm'),
        },
      }}
    >
      {children}
    </Drawer>
  )
}
