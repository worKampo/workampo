// What a person types and the app compares or keeps unique (a company or unit name, a unit kind, and the names to
// come): trimmed and in Unicode NFC, so «é» typed as one character or as «e» plus a combining accent is one text.
// Every new field of that kind goes through it before it is compared, checked or stored (code conventions).
export const personText = (text: string) => text.trim().normalize('NFC')
