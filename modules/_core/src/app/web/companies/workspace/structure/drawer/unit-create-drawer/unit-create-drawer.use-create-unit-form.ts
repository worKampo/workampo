import { zodResolver } from '@hookform/resolvers/zod'
import { useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { errorKeyOf } from '#app/use-cases/_shared/error-key/error-key'
import { createUnitFormSchema } from '#app/use-cases/companies/units/create-unit/create-unit.form'
import { useCreateUnit } from '#app/use-cases/companies/units/create-unit/create-unit.hook'
import { useToast } from '../../../../../_shared/toast/toast'

// The create form of a unit. One Idempotency-Key per attempt: a retry of the same text (after a lost answer)
// sends the same key and gets the same unit; changed text is another attempt, so another key.
export function useCreateUnitForm({
  slug,
  firstParent,
  locked,
  onCreated,
}: {
  slug: string
  firstParent: string
  locked: boolean
  onCreated: () => void
}) {
  const { t } = useTranslation('structure')
  const { t: te } = useTranslation(['companies', 'access', 'api', 'common'])
  const toast = useToast()
  const create = useCreateUnit(slug)
  const [parentId, setParentId] = useState(firstParent)
  const attempt = useRef<{ signature: string; key: string } | null>(null)
  const form = useForm({
    resolver: zodResolver(createUnitFormSchema),
    defaultValues: { name: '', kind: '' },
  })

  const submit = form.handleSubmit(({ name, kind }) => {
    if (create.isPending || locked) return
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
          toast({ tone: 'error', text: te(errorKeyOf(error)) })
        },
      },
    )
  })

  const fieldError = (field: 'name' | 'kind') => {
    const message = form.formState.errors[field]?.message
    if (message === 'required' || message === 'too_long') return t(`errors.${field}_${message}`)
    return message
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
