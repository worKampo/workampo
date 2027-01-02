// Why the team changes a setting: always asked, and only the backoffice shows it.
export const REASON_MAX_LENGTH = 500

// Without the spaces around it; null when there is none or it is too long.
export function parseReason(text: string): string | null {
  const reason = text.trim()

  return reason === '' || reason.length > REASON_MAX_LENGTH ? null : reason
}
