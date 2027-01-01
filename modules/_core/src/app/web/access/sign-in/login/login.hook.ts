import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { errorKey, errorKeyOf } from '#app/use-cases/_shared/error-key/error-key'
import { startCodeFormSchema } from '#app/use-cases/access/sign-in/start-code/start-code.form'
import { useStartCodeSignIn } from '#app/use-cases/access/sign-in/start-code/start-code.hook'
import type { AccessErrorCode } from '#domain/access/errors'

// The login page asks for an email, or shows the error Google's callback sent back.
export function useLoginPage({
  googleError,
  email = '',
  onCodeSent,
}: {
  googleError: AccessErrorCode | undefined
  // The one the page that led here already knows (an invitation).
  email?: string | undefined
  onCodeSent: (email: string) => void
}) {
  const startCode = useStartCodeSignIn()
  const form = useForm({ resolver: zodResolver(startCodeFormSchema), defaultValues: { email } })

  const submit = form.handleSubmit(({ email }) =>
    startCode.mutate({ email }, { onSuccess: () => onCodeSent(email) }),
  )

  return {
    form,
    submit,
    reset: startCode.reset,
    isPending: startCode.isPending,
    messageKey: messageKey(),
  }

  function messageKey() {
    if (form.formState.errors.email) return errorKey('access.invalid_email')
    if (startCode.error) return errorKeyOf(startCode.error)
    if (googleError) return errorKey(googleError)

    return undefined
  }
}
