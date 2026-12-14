import { useState } from 'react'
import type { ShellMemory } from '../memory/use-shell-memory'
import type { Options } from './fixtures.test-support'
import type { Parts } from './planned.test-support'
import { PlannedView } from './planned-view.test-support'

function PlainPlannedShell({ parts, ...options }: Options & { parts: Parts }) {
  const [collapsed, setCollapsed] = useState(options.collapsed ?? false)
  const [open, setOpen] = useState<Record<string, boolean>>({})

  return (
    <PlannedView
      options={options}
      parts={parts}
      collapsed={collapsed}
      onCollapsedChange={(next) => {
        options.onCollapsedChange?.(next)
        setCollapsed(next)
      }}
      open={open}
      onOpenChange={(id, next) => setOpen((now) => ({ ...now, [id]: next }))}
    />
  )
}

function MemoryShell({
  parts,
  useShellMemory,
  scope,
  ...options
}: Options & {
  parts: Parts
  useShellMemory: (scope: string) => ShellMemory
  scope: string
}) {
  const memory = useShellMemory(scope)

  return (
    <PlannedView
      options={options}
      parts={parts}
      collapsed={memory.collapsed}
      onCollapsedChange={(next) => {
        options.onCollapsedChange?.(next)
        memory.setCollapsed(next)
      }}
      open={memory.open}
      onOpenChange={memory.setOpen}
    />
  )
}

export function PlannedShell({ parts, ...options }: Options & { parts: Parts }) {
  const { memoryScope, ...rest } = options
  if (memoryScope && parts.useShellMemory)
    return (
      <MemoryShell
        {...rest}
        parts={parts}
        useShellMemory={parts.useShellMemory}
        scope={memoryScope}
      />
    )

  return <PlainPlannedShell {...rest} parts={parts} />
}
