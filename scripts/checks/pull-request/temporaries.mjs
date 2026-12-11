// No `.work/` file and no `@wip(` in the living specs of what reaches master (ADR-0092).
export const name = 'Temporaries'

const isSpec = (file) =>
  file.startsWith('modules/_core/docs/') && file !== 'modules/_core/docs/README.md'

export function temporaryErrors(tree, wipHits) {
  return [
    ...tree.filter((file) => file.startsWith('.work/')).map((file) => `${file} must be deleted`),
    ...wipHits
      .filter((hit) => isSpec(hit.file))
      .map((hit) => `${hit.file}:${hit.line}: @wip must become @issue`),
  ]
}

export function check(ctx) {
  return { errors: temporaryErrors(ctx.tree(), ctx.grep('@wip[(]', ['modules/_core/docs'])) }
}
