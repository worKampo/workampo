import { useEffect } from 'react'
import { rememberCompany } from './last-company'

// Kept when the company opens or changes, however the person got there, and not on each of its pages: with several
// tabs, the last one opened counts, not the last one used.
export function useLastCompany({
  userId,
  altKey,
}: {
  userId: string | undefined
  altKey: string | null | undefined
}) {
  useEffect(() => {
    if (userId && altKey) rememberCompany({ userId, altKey })
  }, [userId, altKey])
}
