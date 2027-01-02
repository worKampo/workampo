import { type FormEvent, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { errorKeyOf } from '#app/use-cases/_shared/error-key/error-key'
import { useExistingException } from '#app/use-cases/companies/backoffice/platform-settings/create-exception/create-exception.existing.hook'
import { useCreateException } from '#app/use-cases/companies/backoffice/platform-settings/create-exception/create-exception.hook'
import { useSettingRecord } from '#app/use-cases/companies/backoffice/platform-settings/setting-record/setting-record.hook'
import type { SettingScope } from '#domain/_shared/platform-setting/platform-setting'
import {
  type PlatformSettingKey,
  SETTING_KEYS,
} from '#domain/companies/platform-settings/platform-settings'
import { coreLimits } from '#module'
import { useToast } from '../../../../../web/_shared/toast/toast'
import { changeIn, EMPTY_DRAFT } from '../../../../_shared/limits/_shared/setting-draft'
import type { Picked } from './_shared/pick-field'

const [FIRST_KEY] = SETTING_KEYS

// The form of a new exception. One Idempotency-Key per attempt: a retry of the same one (after a lost answer) gets the
// same exception; anything changed is another attempt.
export function useCreateForm(onCreated: () => void) {
  const { t } = useTranslation('backoffice')
  const { t: te } = useTranslation(['companies', 'access', 'api', 'common'])
  const toast = useToast()
  const create = useCreateException()
  const attempt = useRef<{ signature: string; key: string } | null>(null)
  const [key, setKey] = useState(FIRST_KEY as PlatformSettingKey)
  const [asked, setScope] = useState<SettingScope | null>(null)
  const [company, setCompany] = useState<Picked | null>(null)
  const [person, setPerson] = useState<Picked | null>(null)
  const [draft, setDraft] = useState(EMPTY_DRAFT)

  const scopes: readonly SettingScope[] = coreLimits[key].exceptions
  const scope = scopes.find((one) => one === asked) ?? scopes[0] ?? 'company'
  const whom = {
    company: scope === 'person' ? null : company,
    person: scope === 'company' ? null : person,
  }
  const chosen =
    (scope === 'person' || whom.company !== null) && (scope === 'company' || whom.person !== null)
  const existing = useExistingException(
    chosen ? { key, companyId: whom.company?.id ?? null, person: whom.person } : null,
  )
  const general = useSettingRecord(key).data?.general
  const change = changeIn(key, draft)
  const input = chosen &&
    !existing &&
    change && {
      key,
      companyId: whom.company?.id ?? null,
      personId: whom.person?.id ?? null,
      ...change,
    }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!input || create.isPending) return
    const signature = JSON.stringify(input)
    if (attempt.current?.signature !== signature)
      attempt.current = { signature, key: crypto.randomUUID() }
    create.mutate(
      { input, idempotencyKey: attempt.current.key },
      {
        onSuccess: () => {
          const who = [whom.person?.name, whom.company?.name].filter((name) => name !== undefined)
          toast({
            tone: 'success',
            text: t('platform_settings.create.done', {
              who:
                who.length > 1
                  ? t('platform_settings.person_in', {
                      person: who[0] ?? '',
                      company: who[1] ?? '',
                    })
                  : (who[0] ?? ''),
            }),
          })
          onCreated()
        },
        onError: (error) => toast({ tone: 'error', text: te(errorKeyOf(error)) }),
      },
    )
  }

  // Another whom empties the fields that go with the last one.
  const pickScope = (next: SettingScope | null) => {
    setScope(next)
    setPerson(null)
    if (next === 'person') setCompany(null)
  }

  return {
    key,
    scope,
    scopes,
    company,
    person,
    draft,
    existing,
    general,
    isPending: create.isPending,
    ready: Boolean(input),
    dirty: Boolean(company || person || draft.figure.trim() || draft.reason.trim()),
    submit,
    setDraft,
    pickKey(next: PlatformSettingKey) {
      setKey(next)
      pickScope(coreLimits[next].exceptions[0] ?? null)
    },
    pickScope,
    pickCompany(next: Picked | null) {
      if (next?.id === company?.id) return
      setCompany(next)
      if (scope === 'member') setPerson(null)
    },
    pickPerson: setPerson,
  }
}
