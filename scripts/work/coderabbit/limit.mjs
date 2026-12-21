// CodeRabbit's file limit and which files it reviews (`.coderabbit.yaml` `path_filters`).
// Read by `pnpm work review` (its "Too many files" message) and by size.mjs (`pnpm work pr`,
// `commit` and `progress`).
import { matchesGlob } from 'node:path/posix'
import { parse } from 'yaml'

export const MAX_FILES = 100

// The patterns of `reviews.path_filters`; none when the text has no such list.
export function pathFilters(configText) {
  const filters = parse(configText)?.reviews?.path_filters
  return Array.isArray(filters) ? filters.filter((f) => typeof f === 'string') : []
}

// The files CodeRabbit reviews: `!glob` excludes; when there are patterns without `!`, a file must
// match one of them too.
export function reviewableFiles(files, configText) {
  const filters = pathFilters(configText)
  const excludes = filters.filter((f) => f.startsWith('!')).map((f) => f.slice(1))
  const includes = filters.filter((f) => !f.startsWith('!'))

  return files.filter(
    (file) =>
      !excludes.some((glob) => matchesGlob(file, glob)) &&
      (!includes.length || includes.some((glob) => matchesGlob(file, glob))),
  )
}
