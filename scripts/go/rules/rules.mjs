// The rules of the repo, passed before anything that the CI would check is uploaded.
import { Stop } from '../ticket/ticket.errors.mjs'
import { fix, push, TRIES } from '../ticket/ticket.work.mjs'

/** The agent fixes what fails. One that it sees nothing wrong in is left for the CI to say. */
async function checkRepo(job) {
  const { folder, files, view } = job
  for (let run = 1; job.checked !== folder.head(); run++) {
    const head = folder.head()
    view.doing('comprueba las normas del repo')
    const errors = await folder.repoErrors()
    view.doing(null)
    if (errors) {
      if (run === TRIES) throw new Stop('No consigue cumplir las normas del repo.')
      files.write('ci.log', errors)
      await fix(job, { file: 'ci.log', what: '`pnpm check:repo` fails, and the CI would too.' })
    }
    if (folder.head() === head) job.checked = head
  }
}

/**
 * Uploads the branch once it keeps the rules of the repo. They are passed also when it is already in
 * GitHub, where it goes as it is built: before its PR nothing has checked it.
 */
export async function pushChecked(job) {
  await checkRepo(job)
  push(job)
}
