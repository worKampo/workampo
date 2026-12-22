// A PR labelled `mechanical` skipped the 100-file limit and CodeRabbit because the mechanical-move
// verifier passed when it was opened (ADR-0106 §5): CI runs the verifier again, as the base has it,
// on every push, so a later commit that is more than a move fails here.
import { verifyAtBase } from '../../mechanical-move/mechanical-move.base.mjs'

export const name = 'Mechanical move'
export const LABEL = 'mechanical'

// verify: () => { ok, output }.
export function mechanicalResult({ labels, verify }) {
  if (!labels.includes(LABEL)) return {}
  const { ok, output } = verify()
  if (ok) return {}
  const lines = output.trim().split('\n').slice(0, 20)

  return {
    errors: [
      `the PR is labelled ${LABEL} but the verifier (pnpm check:mechanical) fails: remove the label and ask CodeRabbit, or make the branch a move again`,
      ...lines,
    ],
  }
}

export function check(ctx) {
  const verify = () => verifyAtBase({ base: ctx.env.BASE_SHA, head: ctx.env.HEAD_SHA })

  return mechanicalResult({ labels: ctx.labels, verify })
}
