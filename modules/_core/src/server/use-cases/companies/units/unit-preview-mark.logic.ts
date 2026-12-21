import { sha256Hex } from '@workampo/server/crypto/sha256-hex'
import { CompaniesError } from '../errors'

// The fingerprint of what a preview showed (who loses or gains access, which units turn off): the same sets in
// any order give the same mark, names and roles never count. The confirmation sends it back.
export async function previewMark(parts: Record<string, readonly string[]>): Promise<string> {
  const canonical = Object.keys(parts)
    .sort()
    .map((key) => [key, [...new Set(parts[key])].sort()])

  return await sha256Hex(JSON.stringify(canonical))
}

// The confirmation goes ahead only on what the person saw: with the tree or the accesses changed since, so that
// the preview would say something else, nothing is written and the dialog shows the new preview.
export async function confirmMark(
  given: string,
  parts: Record<string, readonly string[]>,
): Promise<void> {
  if (given !== (await previewMark(parts))) throw new CompaniesError('companies.unit_preview_stale')
}
