import { COMMIT_HELP } from '../commit/commit.mjs'
import { MERGE_HELP } from '../merge/merge.mjs'
import { REVIEW_HELP } from '../review/review.mjs'
import { SCREENS_HELP } from '../screens/screens.mjs'
import { RUN_HELP, VERIFY_HELP } from '../verify/verify.mjs'

export const HELP = `Usage: pnpm work <command> [args]

  status [n…] [--json]    What is in progress; with numbers, the detail of those tickets
  inbox [--json]          Only what waits for the person, with links
  resume [n] [--dry-run]  Switch to the ticket's branch and print where to continue
  start <n> [--out-of-order "<reason>"] [--dry-run]
                          Check the refinement's age, create the ticket's branch and .work/PROGRESS.md, move the card
  pr [--title "<title>"] [--body-file <summary.md>] [--part] [--by-person] [--dry-run]
                          On a ticket branch: pnpm check, @wip to @issue, remove .work/, push, open the PR;
                          with work.noCustomers and work.appOpensPrs the App opens it and asks CodeRabbit to review; otherwise (or with
                          --by-person) print the person's command to open it, then run pr again (with --part again on a partial PR).
                          --part: more PRs of the ticket follow (label pr:more); without it, this is the last PR.
                          Once the PR is open a rerun changes neither the specs nor the label
${COMMIT_HELP}
  close <n> [--learning "<text>"] [--dry-run]
                          Close the issue as completed, move the card to Done, then sync
  sync [--dry-run]        Fast-forward the main folder's master to origin/master, only when it is
                          clean and on master; otherwise change nothing and say why
${VERIFY_HELP}
${RUN_HELP}
${SCREENS_HELP}
${REVIEW_HELP}
${MERGE_HELP}
  progress                Before the PR, at the close of each layer: run knip and the JS budget, show the PR title
                          of .work/pr-<n>.md with its length (warn when the file, its title or its summary is
                          missing), then the PR size
  progress <pr> --body-file <f> [--json] [--dry-run]
                          From pnpm work pr on: edit the App's newest "# Progress" comment on the PR, or post the first; then print
                          the PR size
  issue create --title "<t>" --body-file <f> --milestone <MVP|Post-MVP> --label <l>… [--refinement-file <f>] [--parent <prd>] [--after <m> | --first] [--json] [--dry-run]
                          Open an issue as the agents' App, checking the write rules
  issue comment <n> --body-file <f> [--replace] [--json] [--dry-run]
                          Comment on an issue; --replace edits the App's newest comment with the same first line
  issue edit <n> [--title "<t>"] [--body-file <f>] [--milestone <m>] [--label <l>…] [--remove-label <l>…] [--json] [--dry-run]
                          Edit an issue; a new size: label replaces the old ones
  board move <n> <column> [--after <m> | --first] [--json] [--dry-run]
                          Move the issue's card to a column of the board's Status field; --after puts it right after #m's card, --first first; in Ready or Backlog with neither, it takes its place in the agreed order
  board sort <Ready|Backlog> [--json] [--dry-run]
                          Put the column's cards in the agreed order of PRDs and tickets
  block <n> --by <m> [--remove] [--json] [--dry-run]
                          Mark #n as blocked by #m (nothing is written when it already is); --remove lifts it
  sub-issue <prd> <n> [--move] [--after <m> | --first] [--json] [--dry-run]
                          Make #n a sub-issue of the PRD, at a position with --after or --first (refused when it has another parent, unless --move changes its PRD)
  next [--json]           The next ticket of each lane (technical, product) in the agreed order of PRDs and tickets
  order [--all] [--post-mvp] [--json]
                          The path of the MVP at a glance, per lane: the PRD in progress and the next one with their tickets in order, then the chain of the rest; --all prints every MVP PRD whole, --post-mvp the Post-MVP chain

Issue numbers are written 15 or #15.`
