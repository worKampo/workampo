import type { PlatformBindings, PlatformEnv } from './env'

// The platform's environment and bindings, merged with a module's.
export type AppEnv<ModuleEnv extends object = object, ModuleBindings extends object = object> = {
  Bindings: PlatformBindings & ModuleBindings
  Variables: { env: PlatformEnv & ModuleEnv; errorReference?: string; requestId?: string }
}
