// The part of Vite's `import.meta.env` this package reads; `vite/client` is not a dependency here.
interface ImportMetaEnv {
  readonly DEV: boolean
  readonly MODE: string
}

interface ImportMeta {
  readonly env?: ImportMetaEnv
}
