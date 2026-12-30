type Environment = Record<string, string | undefined>

export function showsDrafts(env: Environment): boolean
export function isDraft(file: string): boolean
