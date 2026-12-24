import { zodResolver } from '@hookform/resolvers/zod'
import { useRef, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { errorKeyOf } from '#app/use-cases/_shared/error-key/error-key'
import { createUnitFormSchema } from '#app/use-cases/companies/units/create-unit/create-unit.form'
import { useCreateUnit } from '#app/use-cases/companies/units/create-unit/create-unit.hook'
import type { UnitList } from '#app/use-cases/companies/units/units.types'
import { useToast } from '../../../../../_shared/toast/toast'
import { useKindField } from '../../_shared/use-kind-field/use-kind-field'

// The create form of a unit. One Idempotency-Key per attempt: a retry of the same text (after a lost answer)
// sends the same key and gets the same unit; changed text is another attempt, so another key.
export function useCreateUnitForm({
  slug,
  units,
  firstParent,
  locked,
  onCreated,
}: {
  slug: string
  units: UnitList
  firstParent: string
  locked: boolean
  onCreated: () => void
}) {
  const { t } = useTranslation('structure')
  const { t: te } = useTranslation(['companies', 'access', 'api', 'common'])
  const toast = useToast()
  const create = useCreateUnit(slug)
  const { misplacedIn } = useKindField(units)
  const [parentId, setParentId] = useState(firstParent)
  const attempt = useRef<{ signature: string; key: string } | null>(null)
  // The type and the place the API refused together: another of either is not refused.
  const [refused, setRefused] = useState<string | null>(null)
  const form = useForm({
    resolver: zodResolver(createUnitFormSchema),
    defaultValues: { name: '', kind: '' },
  })

  const written = useWatch({ control: form.control, name: 'kind' })

  const submit = form.handleSubmit(({ name, kind }) => {
    if (create.isPending || locked) return
    const signature = JSON.stringify([parentId, name, kind])
    // One already sent goes again whatever the tree says now: its unit may exist, with the answer lost.
    if (attempt.current?.signature !== signature) {
      if (misplacedIn(kind, parentId)) return
      attempt.current = { signature, key: crypto.randomUUID() }
    }
    const sent = JSON.stringify([parentId, form.getValues('kind')])
    setRefused(null)
    create.mutate(
      { input: { parentId, name, kind }, idempotencyKey: attempt.current.key },
      {
        onSuccess: () => {
          toast({ tone: 'success', text: t('create.created') })
          onCreated()
        },
        onError: (error) => {
          if (errorKeyOf(error) === 'companies:errors.unit_name_taken') {
            form.setError('name', { message: te('companies:errors.unit_name_taken') })
            return
          }
          if (errorKeyOf(error) === 'companies:errors.unit_kind_misplaced') {
            setRefused(sent)
            return
          }
          toast({ tone: 'error', text: te(errorKeyOf(error)) })
        },
      },
    )
  })

  const fieldError = (field: 'name' | 'kind') => {
    const message = form.formState.errors[field]?.message
    if (message === 'required' || message === 'too_long') return t(`errors.${field}_${message}`)
    if (message) return message

    // Whether the type can go there depends on the place too, so it is looked at again as either changes.
    if (field === 'name' || !form.formState.isSubmitted) return undefined
    if (refused === JSON.stringify([parentId, written]))
      return te('companies:errors.unit_kind_misplaced')

    return misplacedIn(written, parentId)
  }

  return {
    form,
    submit,
    parentId,
    setParentId,
    isPending: create.isPending,
    dirty: form.formState.isDirty || parentId !== firstParent,
    fieldError,
  }
}
