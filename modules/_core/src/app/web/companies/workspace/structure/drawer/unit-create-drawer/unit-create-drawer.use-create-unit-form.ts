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
  const form = useForm({
    resolver: zodResolver(createUnitFormSchema),
    defaultValues: { name: '', kind: '' },
  })

  const written = useWatch({ control: form.control, name: 'kind' })

  const submit = form.handleSubmit(({ name, kind }) => {
    if (create.isPending || locked || misplacedIn(kind, parentId)) return
    const signature = JSON.stringify([parentId, name, kind])
    if (attempt.current?.signature !== signature) {
      attempt.current = { signature, key: crypto.randomUUID() }
    }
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
            form.setError('kind', {
              type: 'place',
              message: te('companies:errors.unit_kind_misplaced'),
            })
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
    return field === 'kind' && form.formState.isSubmitted
      ? misplacedIn(written, parentId)
      : undefined
  }
  const changeParent = (id: string) => {
    // The API refused the type for the place it had; another place, it says again.
    if (form.formState.errors.kind?.type === 'place') form.clearErrors('kind')
    setParentId(id)
  }

  return {
    form,
    submit,
    parentId,
    setParentId: changeParent,
    isPending: create.isPending,
    dirty: form.formState.isDirty || parentId !== firstParent,
    fieldError,
  }
}
