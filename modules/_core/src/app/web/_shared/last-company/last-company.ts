// Apart from the menu's memory (`workampo:menu:`), which signing out forgets: this one is for the next sign-in.
const PREFIX = 'workampo:last-company:'

// The code of the company this account opened last in this browser. It gives no permission: whoever reads it looks
// for it in the list of companies the server answers.
export function lastCompanyOf(userId: string): string | undefined {
  try {
    return localStorage.getItem(PREFIX + userId) ?? undefined
  } catch {
    return undefined
  }
}

export function rememberCompany({ userId, altKey }: { userId: string; altKey: string }) {
  try {
    localStorage.setItem(PREFIX + userId, altKey)
  } catch {
    // A browser that refuses storage shows the picker at each sign-in.
  }
}
