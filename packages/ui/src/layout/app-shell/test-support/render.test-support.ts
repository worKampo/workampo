import { render } from '@testing-library/react'
import { createElement } from 'react'
import type { Options } from './fixtures.test-support'
import { Shell } from './shell.test-support'

export async function renderShell(options: Options = {}) {
  return render(createElement(Shell, options))
}
