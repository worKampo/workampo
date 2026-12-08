import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { type ComponentProps, type ReactNode, useId } from 'react'
import { MenuRadioRowContext } from './menu-radio-context'

// `row`: the icon and the visible label on the left, the options as a segmented control on the right.
export function MenuRadioGroup({
  label,
  row = false,
  icon,
  children,
  ...props
}: ComponentProps<typeof DropdownMenu.RadioGroup> & {
  label: ReactNode
  row?: boolean
  icon?: ReactNode
}) {
  const labelId = useId()

  if (!row)
    return (
      <>
        <DropdownMenu.Label id={labelId} className="px-2.5 py-1.5 text-xs font-medium text-text-2">
          {label}
        </DropdownMenu.Label>
        <DropdownMenu.RadioGroup aria-labelledby={labelId} {...props}>
          {children}
        </DropdownMenu.RadioGroup>
      </>
    )

  return (
    <DropdownMenu.RadioGroup
      aria-labelledby={labelId}
      className="flex min-h-9 items-center gap-2 px-2.5 text-body text-text-1 pointer-coarse:min-h-11"
      {...props}
    >
      {icon}
      <DropdownMenu.Label id={labelId} className="grow">
        {label}
      </DropdownMenu.Label>
      <div className="inline-flex gap-0.5 rounded-lg border border-border bg-muted p-0.5">
        <MenuRadioRowContext value>{children}</MenuRadioRowContext>
      </div>
    </DropdownMenu.RadioGroup>
  )
}
