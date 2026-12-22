import { Checkbox } from '../../../forms/forms'
import { DeferredTooltip } from '../../../overlays/deferred-tooltip/deferred-tooltip'

type SelectBoxProps = {
  label: string
  checked: boolean | 'indeterminate'
  onChange: (checked: boolean) => void
  // The header's tooltip.
  tip?: string | undefined
}

export function SelectBox({ label, checked, onChange, tip }: SelectBoxProps) {
  const box = <Checkbox aria-label={label} checked={checked} onCheckedChange={onChange} />

  return tip === undefined ? box : <DeferredTooltip content={tip}>{box}</DeferredTooltip>
}
