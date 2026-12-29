type Environment = Record<string, string | undefined>

export function showsDrafts(env: Environment): boolean
export function hasNews(env: Environment, dir?: string): boolean
