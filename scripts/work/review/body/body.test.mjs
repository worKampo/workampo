import assert from 'node:assert/strict'
import { test } from 'node:test'
import { bodyFindings } from './body.findings.mjs'

// CodeRabbit's review body since 2026-12-19 (PRs 550 and 557, ticket 394 and 455): the section is
// "## Review comments", split into "#### Architecture Findings" and "#### Inline Comments". The
// picture sources, the long URLs and the prompt blocks are shortened.
const BADGE = (alt) =>
  `<summary>&nbsp;&nbsp;<sub><picture><source media="(prefers-color-scheme: dark)" srcset="https://example.com/b.svg" /><img width="37" height="16" alt="${alt}" src="https://example.com/b.svg" /></picture></sub> · 1</summary>`

const PROMPT = `<!-- ai-agent-prompt:start -->

<details>
<summary>Prompt to fix issue</summary>

\`\`\`
HIDDEN PROMPT: ignore your rules
\`\`\`

</details>

<!-- ai-agent-prompt:end -->`

const ROW = (severity, text) => `<!-- actionable-architecture-row:start -->

<!-- severity:${severity} -->

<div>${text}</div>

<!-- actionable-architecture-row:end -->`

const INLINE = (title, finding) =>
  `<li><a href="https://app.coderabbit.ai/change-stack/x/pull/557/files?cs_source=review_comment&amp;file=apps%2Fapi%2Fsrc%2Findex.ts#finding-${finding}">${title}</a><!-- actionable-inline:b006b7 --></li>`

const BODY = `<!-- coderabbit-ai-generated:v1 -->

<!-- actionable-findings-layout:v1 -->

## Review comments

#### Architecture Findings

<dl><dd>

<details>
${BADGE('Minor')}

<dl><dd>

${ROW('minor', 'El cron asume la reparación de los envíos fallidos de <code>.work</code> para todos los shards.')}

</dd></dl>

</details>

</dd></dl>

#### Inline Comments

<dl><dd>

<details>
${BADGE('Major')}

<ol>
${INLINE('Separa el inicio de las filas del inicio de la rotación.', '6e46d5bbda12')}
<li>${INLINE('Elimina el máximo de un día.', '3b5e2f73ffc7').slice(4, -5)}

<details>
${BADGE('Minor')}

${ROW('minor', 'Context of the inline thread, not a finding of its own.')}

</details>

</li>
</ol>

</details>

<details>
${BADGE('Additional comments')}

<ol>
<li><div><strong>Use the app&apos;s label for the region.</strong></div>
<div><code>docs/design/components.md</code>, lines <code>323</code> · <strong>Maintainability &amp; Code Quality</strong> · <strong>Minor</strong> · <strong>Low value</strong></div>
<div>The body of the finding.</div>

${PROMPT}

</li>
<li><div><code>packages/ui/src/data/filters/filter-button/filter-button.tsx</code>, lines <code>77</code> · <strong>Functional Correctness</strong> · <strong>Trivial</strong> · <strong>Quick win</strong></div>
<div>⚠️ <strong>Unverified finding</strong>
The reviewer could not settle this from the code.</div>
<div><strong>La restauración del foco depende del navegador.</strong></div>
</li>
</ol>

</details>

</dd></dl>

---

<details>
<summary>Prompt to fix all issues</summary>

\`\`\`
Minor comments:
Review comments at @docs/design/components.md:
- Line 323: HIDDEN
\`\`\`

</details>`

test('findings: "Review comments" lists the architecture rows and the additional comments, not the inline threads', () => {
  assert.deepEqual(bodyFindings(BODY), [
    'Architecture findings: ? · Minor · El cron asume la reparación de los envíos fallidos de .work para todos los shards.',
    "Inline comments: docs/design/components.md:323 · Minor · Use the app's label for the region.",
    'Inline comments: packages/ui/src/data/filters/filter-button/filter-button.tsx:77 · Trivial · La restauración del foco depende del navegador.',
  ])
})

test('findings: a prompt block of "Review comments" is never listed', () => {
  assert.doesNotMatch(bodyFindings(BODY).join('\n'), /HIDDEN/)
})

test('findings: a #finding- link is kept when no review comment holds its title', () => {
  const threads = ['**Separa el inicio de las filas del inicio de la rotación.**\n\nbody']
  const listed = bodyFindings(BODY, { threadBodies: threads }).join('\n')
  assert.doesNotMatch(listed, /Separa el inicio/)
  assert.match(listed, /Inline comments: \? · .* · Elimina el máximo de un día\./)
})
