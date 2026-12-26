// What a PR must meet besides its code: an open ticket, the project's author and no email.
import { closingRefs } from '../../lib/closing-keywords/closing-keywords.mjs'
import { EMAIL, isAllowedEmail } from '../../lib/no-entra/no-entra.mjs'
import { parseRefs } from '../../smoke/smoke.verification-comment.mjs'

export const ticket = {
  name: 'Ticket',
  check(ctx) {
    if (ctx.isRenovate()) return []
    const body = ctx.env.PR_BODY ?? ''
    const isOpen = (number) => {
      const issue = ctx.issue(number)
      return issue?.state === 'open' && !issue.pull_request
    }
    const refs = parseRefs(body)
    return [
      ...(refs.length ? [] : ['the PR names no ticket: end its text with "Refs: #<number>"']),
      ...refs.filter((n) => !isOpen(n)).map((n) => `#${n} is not an open issue`),
      // A ticket ends in staging, not at the merge.
      ...closingRefs(body).map(
        (n) => `a closing word before #${n}: GitHub would close it too soon`,
      ),
    ]
  },
}

export const author = {
  name: 'Author',
  check: (ctx) =>
    (ctx.isRenovate() ? [] : ctx.commits())
      .filter(({ email }) => email !== ctx.commitEmail)
      .map(
        ({ sha, email }) => `${sha.slice(0, 7)} is authored by ${email}, not ${ctx.commitEmail}`,
      ),
}

/** Only the project's noreply and the test domains (docs/process/review.md, No entra). */
export const emails = {
  name: 'Emails in the diff',
  check: (ctx) =>
    ctx
      .addedLines()
      .flatMap(({ file, line, text }) =>
        [...text.matchAll(EMAIL)]
          .filter(([email]) => !isAllowedEmail(email, ctx.commitEmail))
          .map(([email]) => `${file}:${line}: email not allowed: ${email}`),
      ),
}
