// @ts-expect-error packages/ui has no Node types; the CSS imports come back empty under Vitest
import { readdirSync, readFileSync } from 'node:fs'

// Shared by the motion tests of #310. Every stylesheet of the design system, as one text.
const styleFiles: string[] = readdirSync('src/styles').filter((name: string) =>
  name.endsWith('.css'),
)
export const css: string = styleFiles
  .map((name) => readFileSync(`src/styles/${name}`, 'utf8'))
  .join('\n')

// What an `animate-` utility runs: the class itself when it carries the tokens in an arbitrary value, or
// the value of the `--animate-<name>` theme variable it names. Empty when it resolves to nothing.
function effect(utility: string): string {
  if (utility.includes('--motion-')) return utility
  const name = utility.replace(/^.*animate-/, '')
  return css.match(new RegExp(`--animate-${name}\\s*:\\s*([^;]+);`))?.[1] ?? ''
}

// The utilities, resolved: does one of them run with this duration token and the --ease-out curve?
export function runsWith(utilities: string[], token: string): boolean {
  return utilities
    .map(effect)
    .some((value) => value.includes(token) && value.includes('--ease-out'))
}
