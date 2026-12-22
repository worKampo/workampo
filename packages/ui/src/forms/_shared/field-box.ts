// docs/design/components.md, "Fields": a fill that alternates with what the field sits on and a 1 px line on the four sides
// (3:1, WCAG 1.4.11). Hover changes only the frame (--field-hover-border). Focus and error are a ring around the whole field:
// the frame in --ui (focus) or --neg (error, which wins over focus) and a 3 px halo outside it, a shadow, so nothing moves.
// Disabled: no fill, a dashed line in --border and --text-3 text.
// Read-only: no fill and a solid --border line, the text stays --text and can be selected; hover changes nothing, focus shows the same ring.

// A control that carries the states itself (input, select).
export const controlBox = [
  'rounded-lg border border-field-line bg-field-bg',
  'enabled:not-read-only-input:not-focus:not-aria-invalid:hover:border-field-hover-border',
  'focus:not-aria-invalid:border-ui focus:not-aria-invalid:shadow-(--shadow-field-focus) focus:outline-hidden',
  'aria-invalid:border-neg focus:aria-invalid:shadow-(--shadow-field-error-focus)',
  'disabled:cursor-not-allowed disabled:border-dashed disabled:border-border disabled:bg-transparent disabled:text-text-3',
].join(' ')

// What an input adds when it is read-only. Not in controlBox: the select shares that one and an enabled select always matches :read-only.
export const readOnlyInput = [
  'read-only-input:cursor-default read-only-input:not-focus:not-aria-invalid:border-border read-only-input:bg-transparent',
].join(' ')

// A box that holds the control (input group): the states come from what is inside.
export const groupBox = [
  'rounded-lg border border-field-line bg-field-bg',
  'not-focus-within:not-has-aria-invalid:not-has-disabled:not-has-read-only-input:hover:border-field-hover-border',
  'focus-within:not-has-aria-invalid:border-ui focus-within:not-has-aria-invalid:shadow-(--shadow-field-focus)',
  'has-aria-invalid:border-neg focus-within:has-aria-invalid:shadow-(--shadow-field-error-focus)',
  'has-read-only-input:cursor-default has-read-only-input:not-focus-within:not-has-aria-invalid:border-border has-read-only-input:bg-transparent',
  'has-disabled:cursor-not-allowed has-disabled:border-dashed has-disabled:border-border has-disabled:bg-transparent has-disabled:text-text-3',
].join(' ')
