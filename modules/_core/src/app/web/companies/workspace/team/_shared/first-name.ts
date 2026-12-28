// How a text names a person in passing: by the first word of their name or, without one, by their email.
export function firstName({ name, email }: { name: string | null; email: string }) {
  const text = name || email

  return text.trim().split(/\s+/)[0] ?? text
}
