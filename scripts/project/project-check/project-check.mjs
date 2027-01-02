// Validates project.yaml (ADR-0045). Run by `pnpm check:repo`.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { parse } from 'yaml'
import { z } from 'zod'
import { findNoEntra } from '../../lib/no-entra/no-entra.mjs'
import { workspaceSchema } from '../../workspace/workspace.mjs'

const url = z.url()
const environment = z.object({
  url,
  worker: z.string().optional(),
  // The backoffice of the environment, when it has one: a Worker of its own (ADR-0060).
  backoffice: z.object({ url, worker: z.string() }).strict().optional(),
  githubEnvironment: z.string().optional(),
  // The environment's Cloudflare Queues, each with its dead-letter queue (ADR-0096).
  queues: z.array(z.string().regex(/^[a-z][a-z0-9-]*$/)).optional(),
})

export const schema = z
  .object({
    name: z.string(),
    brand: z.string(),
    customers: z.boolean(),
    github: z.object({
      organization: z.string(),
      repository: z.string().regex(/^[\w-]+\/[\w.-]+$/),
      board: url,
      account: z.string(),
      findings: z.number().int(),
      commitEmail: z.string().regex(/^\d+\+[\w-]+@users\.noreply\.github\.com$/),
      agentsApp: z.object({ name: z.string(), appId: z.number().int() }),
      machineAccount: z.string().optional(),
    }),
    documents: z.record(z.string(), z.string()),
    workspace: workspaceSchema,
    go: z.object({ agent: z.string().min(1) }).strict(),
    cloudflare: z.object({ accountId: z.string().regex(/^[0-9a-f]{32}$/), subdomain: z.string() }),
    environments: z.object({ local: environment, stg: environment, prod: environment }).strict(),
    services: z.array(z.object({ name: z.string(), purpose: z.string(), admin: url })),
    secrets: z.array(z.object({ name: z.string(), lives: z.string() })),
  })
  .strict()

export function validate(text) {
  const data = parse(text)
  // Scan the decoded values too: YAML escapes such as g hide a token from the raw text.
  // Not a string means a malformed profile: the schema below reports it, this scan must not throw.
  const commitEmail =
    typeof data?.github?.commitEmail === 'string' ? data.github.commitEmail : undefined
  const errors = [
    ...new Set([
      ...findNoEntra(text, commitEmail),
      ...findNoEntra(JSON.stringify(data), commitEmail),
    ]),
  ]
  const result = schema.safeParse(data)
  if (!result.success)
    errors.push(...result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`))
  return errors
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const errors = validate(readFileSync(new URL('../../../project.yaml', import.meta.url), 'utf8'))
  if (errors.length) {
    console.error(`project.yaml is invalid:\n- ${errors.join('\n- ')}`)
    process.exit(1)
  }
  console.log('project.yaml ok')
}
