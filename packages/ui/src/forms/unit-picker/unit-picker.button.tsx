import type { ComponentProps } from 'react'
import { cx } from '../../_shared/cx'
import { buttonClassName } from '../../actions/button/button'
import { Avatar } from '../../content/avatar/avatar'
import { controlBox } from '../_shared/field-box'
import { FormsIcons } from '../forms-icons'

const FIELD = cx(
  controlBox,
  'flex h-9 w-full items-center gap-2 ps-2 pe-3 text-start text-body text-text pointer-coarse:h-11 pointer-coarse:text-base',
)

// A small secondary button that grows with its text up to 260 (160 on a phone).
const CHIP = cx(
  buttonClassName({ variant: 'secondary', size: 'small' }),
  'max-w-65 justify-start ps-2.5 pe-2 text-start max-sm:max-w-40',
)

// The picker's button: the field (the select's look) or the chip of a page's header. `mark` is what goes before the
// text: the chosen unit's avatar, the place pin, or nothing. Radix's trigger passes its props and ref through.
export function UnitPickerButton({
  variant,
  mark,
  text,
  className,
  ...props
}: ComponentProps<'button'> & {
  variant: 'field' | 'chip'
  mark: { avatar: string } | 'place' | undefined
  text: string
}) {
  return (
    <button type="button" className={cx(variant === 'chip' ? CHIP : FIELD, className)} {...props}>
      {mark === 'place'
        ? FormsIcons.place
        : mark && <Avatar kind="company" size="sm" name={mark.avatar} />}
      <span
        className={cx('min-w-0 flex-1 truncate', !mark && variant === 'field' && 'text-text-3')}
      >
        {text}
      </span>
      {FormsIcons.chevron}
    </button>
  )
}
