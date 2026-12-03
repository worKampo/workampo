// The core as a module (ADR-0079): its id prefixes its tables, permissions, features and menu.
// Plain data, so the API and the web can both read it.
export const coreModule = { id: 'core' } as const
