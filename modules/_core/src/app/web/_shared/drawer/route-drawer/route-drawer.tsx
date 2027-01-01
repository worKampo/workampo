import { useMatches, useNavigate, useRouter } from '@tanstack/react-router'
import type { TitleTools } from '@workampo/ui/layout'
import { Drawer } from '@workampo/ui/overlays'
import { type ReactNode, useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { useCopy } from '../../copy/copy.hook'
import { HELP_PUBLISHED } from '../../help/_shared/help-switch'
import { drawerHelpKeyOf, helpHref } from '../../help/help-key/help-key'
import { RECORD_TAB } from '../../tabs/record-tab/record-tab.hook'

// A drawer whose open state lives in the URL: `?<param>=<value>`. Opening pushes a history entry, so Back
// closes it and Forward reopens it; closing removes its param and the record's tab, and keeps the rest.
export function useRouteDrawer(param: string): {
  value: string | undefined
  // `tab`: the tab of the record it opens on, when it is not the first.
  open: (value: string | number, tab?: string) => void
  // To another record with the drawer open: Back closes it, not goes over the ones seen.
  move: (value: string | number) => void
  close: () => void
  // Its address, for a link opened in another tab: what `open` does, with the rest of the search kept. The same function
  // while the rest is the same, so a list does not draw again as its records are walked.
  hrefOf: (value: string) => string
} {
  const router = useRouter()
  const last = useMatches().at(-1)
  const navigate = useNavigate()
  const asked = (last?.search as Record<string, unknown> | undefined)?.[param]
  const value = asked === undefined || asked === null ? undefined : String(asked)
  // The router writes a string as JSON, so a number-like value goes as a number to keep `?item=7` plain.
  const plain = (next: string | number) =>
    typeof next === 'string' && next !== '' && String(Number(next)) === next ? Number(next) : next
  const rest = router.options.stringifySearch({ ...last?.search, [param]: undefined })
  const hrefOf = useCallback(
    (next: string) => `${rest}${rest ? '&' : '?'}${param}=${encodeURIComponent(next)}`,
    [rest, param],
  )
  const go = (
    next: string | number | undefined,
    { replace = false, tab }: { replace?: boolean; tab?: string | undefined } = {},
  ) =>
    void navigate({
      to: '.',
      replace,
      resetScroll: false,
      // The page's own search is not known here, so the reducer is typed loosely.
      search: ((previous: Record<string, unknown>) => ({
        ...previous,
        [param]: next,
        ...((next === undefined || tab !== undefined) && { [RECORD_TAB]: tab }),
      })) as never,
    })

  return {
    value,
    open: (next, tab) => go(plain(next), { tab }),
    move: (next) => go(plain(next), { replace: true }),
    close: () => go(undefined),
    hrefOf,
  }
}

export function RouteDrawer({
  param,
  type,
  readOnly,
  saveBar,
  title,
  titleCopy,
  avatar,
  meta,
  dirty,
  discardText,
  steps,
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
    disabled?: boolean
    // The texts of the bar when they are not the default ones, such as a create form's own save text.
    labels?: Partial<Record<'text' | 'cancel' | 'save' | 'saving', string>>
  }
  title: string
  // The title is itself a datum to copy: the email of who has no name.
  titleCopy?: TitleTools['datum']
  avatar?: ReactNode
  meta?: ReactNode
  dirty?: boolean
  // What is lost by closing, when the general text does not say it well.
  discardText?: string
  // The records before and after this one in its list, for a drawer that is only read.
  steps?: { previous: string | undefined; next: string | undefined }
  footer?: ReactNode
  children: ReactNode
}) {
  const { t, i18n } = useTranslation('common')
  const { copyLink } = useCopy()
  const { value, close, move } = useRouteDrawer(param)
  const last = useMatches().at(-1)
  const declaration = last?.staticData.drawers?.find((drawer) => drawer.param === param)
  const published = last?.context.helpPublished ?? HELP_PUBLISHED
  const target =
    published && last && declaration
      ? drawerHelpKeyOf(last, declaration, last.search as Record<string, unknown>)
      : null
  const tools: TitleTools = {
    ...(titleCopy && { datum: titleCopy }),
    ...(target && {
      help: {
        href: helpHref({ ...target, language: i18n.language }),
        label: t('drawer.help_new_tab'),
        tooltip: t('drawer.help'),
      },
    }),
    ...(declaration?.link !== false && {
      copy: { label: t('title_tools.copy_link'), onCopy: () => void copyLink() },
    }),
  }

  const step = (label: string, to: string | undefined) => ({
    label,
    ...(to !== undefined && { onStep: () => move(to) }),
  })

  return (
    // Another record is another drawer: a question asked about the last one does not close this one. One that walks its
    // list has nothing to ask, and stays open from one record to the next.
    <Drawer
      key={steps ? param : value}
      steps={
        steps && {
          at: value ?? '',
          previous: step(t('drawer.previous'), steps.previous),
          next: step(t('drawer.next'), steps.next),
        }
      }
      open={value !== undefined}
      {...(type !== undefined && { type })}
      {...(readOnly !== undefined && { readOnly })}
      {...(saveBar && {
        saveBar: {
          ...(saveBar.onSave && { onSave: saveBar.onSave }),
          ...(saveBar.form && { form: saveBar.form }),
          busy: saveBar.busy ?? false,
          disabled: saveBar.disabled ?? false,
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
          description: discardText ?? t('drawer.discard.text'),
          keep: t('drawer.discard.keep'),
          confirm: t('drawer.discard.confirm'),
        },
      }}
    >
      {children}
    </Drawer>
  )
}
