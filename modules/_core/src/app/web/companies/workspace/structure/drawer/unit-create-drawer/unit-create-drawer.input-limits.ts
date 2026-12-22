import { UNIT_KIND_MAX, UNIT_NAME_MAX } from '#domain/companies/units/unit-name/unit-name'

// The contract counts code points; an input counts UTF-16 units, where one code point takes up to two. Bounding
// the input by twice the contract never cuts a valid text, and the schema refuses the extra code points with its message.
export const NAME_INPUT_MAX = UNIT_NAME_MAX * 2
export const KIND_INPUT_MAX = UNIT_KIND_MAX * 2
