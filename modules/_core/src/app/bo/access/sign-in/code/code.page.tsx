import { Navigate, useRouter } from '@tanstack/react-router'
import { useState } from 'react'
import { CodeForm } from './code.code-form'

// As in the app: after a reload the email is gone, so back to /login. Read once, on arrival.
export function CodePage() {
  const router = useRouter()
  const [{ signInEmail: email }] = useState(() => router.state.location.state)

  return email ? <CodeForm email={email} /> : <Navigate to="/login" />
}
