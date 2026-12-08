// docs/design/components.md, "Fields": a soft fill and a 1 px line on the four sides (3:1, WCAG 1.4.11). Only the
// bottom line is picked out, at 2 px: on hover (--field-hover-border), on focus (--ui) and on error (--neg, which
// wins over both); a focused invalid control also takes the red on the four sides, so its focus shows. Disabled: no fill, a dashed line in --border and --text-3 text.
// Read-only: no fill and a solid --border line, the text stays --text and can be selected; hover changes nothing, focus shows as in an editable field.

// A control that carries the states itself (input, select).
export const controlBox = [
  'rounded-lg border border-field-line bg-field-bg',
  'enabled:not-read-only-input:not-focus:not-aria-invalid:hover:border-b-field-hover-border enabled:not-read-only-input:not-focus:not-aria-invalid:hover:shadow-(--shadow-field-hover)',
  'focus:not-aria-invalid:border-b-ui focus:not-aria-invalid:shadow-(--shadow-field-focus) focus:outline-none',
  'aria-invalid:border-b-neg aria-invalid:shadow-(--shadow-field-error) focus:aria-invalid:border-neg',
  'disabled:cursor-not-allowed disabled:border-dashed disabled:border-border disabled:bg-transparent disabled:text-text-3',
].join(' ')

// What an input adds when it is read-only. Not in controlBox: the select shares that one and an enabled select always matches :read-only.
export const readOnlyInput = [
  'read-only-input:cursor-default read-only-input:border-x-border read-only-input:border-t-border read-only-input:not-focus:not-aria-invalid:border-b-border read-only-input:bg-transparent',
].join(' ')

// A box that holds the control (input group): the states come from what is inside.
export const groupBox = [
  'rounded-lg border border-field-line bg-field-bg',
  'not-focus-within:not-has-aria-invalid:not-has-disabled:not-has-read-only-input:hover:border-b-field-hover-border not-focus-within:not-has-aria-invalid:not-has-disabled:not-has-read-only-input:hover:shadow-(--shadow-field-hover)',
  'focus-within:not-has-aria-invalid:border-b-ui focus-within:not-has-aria-invalid:shadow-(--shadow-field-focus)',
  'has-aria-invalid:border-b-neg has-aria-invalid:shadow-(--shadow-field-error) focus-within:has-aria-invalid:border-neg',
  'has-read-only-input:cursor-default has-read-only-input:border-x-border has-read-only-input:border-t-border has-read-only-input:not-focus-within:not-has-aria-invalid:border-b-border has-read-only-input:bg-transparent',
  'has-disabled:cursor-not-allowed has-disabled:border-dashed has-disabled:border-border has-disabled:bg-transparent has-disabled:text-text-3',
].join(' ')
