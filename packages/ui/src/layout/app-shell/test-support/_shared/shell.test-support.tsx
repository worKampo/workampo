import { useState } from 'react'
import { type ShellMemory, useShellMemory } from '../../memory/_shared/use-shell-memory'
import type { Options } from './fixtures.test-support'
import { View } from './view.test-support'

// Owns `collapsed` and the sections like the page does, so pinning and folding change what the shell shows.
function PlainShell(options: Options) {
  const [collapsed, setCollapsed] = useState(options.collapsed ?? false)
  const [open, setOpen] = useState<Record<string, boolean>>({})

  return (
    <View
      options={options}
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

function MemoryShell({ scope, ...options }: Options & { scope: string }) {
  const memory: ShellMemory = useShellMemory(scope)

  return (
    <View
      options={options}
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

export function Shell({ memoryScope, ...options }: Options) {
  if (memoryScope) return <MemoryShell {...options} scope={memoryScope} />

  return <PlainShell {...options} />
}
