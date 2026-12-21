// Note 586: a move or a deactivation confirms what its preview showed. The mark of a preview that answered 200, or a
// placeholder when it was refused (403, 404, a cycle), so the confirmation answers that same refusal: every refusal
// comes before the mark.
export async function markOf(pending: Promise<Response>) {
  const response = await pending
  if (response.status !== 200) return 'none'

  return (await response.json<{ previewMark: string }>()).previewMark
}
