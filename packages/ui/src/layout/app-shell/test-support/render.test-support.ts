import { render } from '@testing-library/react'
import { createElement } from 'react'
import type { Options } from './fixtures.test-support'
import { loadHomeLink, loadMemory, loadNavSection } from './planned.test-support'
import { PlannedShell } from './planned-shell.test-support'
import { Shell } from './shell.test-support'

const NavSectionMissing = () => {
  throw new Error('NavSection is not built yet')
}

export async function renderShell(options: Options = {}) {
  if (!options.planned) return render(createElement(Shell, options))

  // The pieces of #446 load first: while one is missing, the test that asks for the planned shell fails.
  const [HomeLink, NavSection, memory] = await Promise.all([
    loadHomeLink(),
    // Until the sections exist, a shell asking for one fails by itself instead of stopping every planned test.
    loadNavSection().catch(() => NavSectionMissing),
    options.memoryScope ? loadMemory() : undefined,
  ])
  const parts = { HomeLink, NavSection, useShellMemory: memory?.useShellMemory }

  return render(createElement(PlannedShell, { ...options, parts }))
}
