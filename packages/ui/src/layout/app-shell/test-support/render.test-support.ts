import { render } from '@testing-library/react'
import { createElement } from 'react'
import type { Options } from './fixtures.test-support'
import { loadHomeLink, loadMemory, loadNavSection } from './planned.test-support'
import { PlannedShell } from './planned-shell.test-support'
import { Shell } from './shell.test-support'

export async function renderShell(options: Options = {}) {
  if (!options.planned) return render(createElement(Shell, options))

  // The pieces of #446 load first: while one is missing, the test that asks for the planned shell fails.
  const [HomeLink, NavSection, memory] = await Promise.all([
    loadHomeLink(),
    loadNavSection(),
    options.memoryScope ? loadMemory() : undefined,
  ])
  const parts = { HomeLink, NavSection, useShellMemory: memory?.useShellMemory }

  return render(createElement(PlannedShell, { ...options, parts }))
}
