import { APP_NAME } from '@workampo/i18n'
import { glob, type Loader, type LoaderContext } from 'astro/loaders'

type EntryInfo = { contents: string; fileUrl: URL }
type EntryType = { getEntryInfo: (info: EntryInfo) => unknown }
// Astro hands its loaders how to read each kind of file, but leaves it out of the public type.
type FullContext = LoaderContext & { entryTypes: Map<string, EntryType> }

/** Astro's `glob`, with the product's name in place of {{appName}}, in the text and in its frontmatter. */
export function namedGlob(options: Parameters<typeof glob>[0]): Loader {
  return {
    name: 'named-glob',
    load: (context) => {
      const { entryTypes, generateDigest } = context as FullContext
      const named = [...entryTypes].map(([extension, type]) => {
        const getEntryInfo = ({ contents, fileUrl }: EntryInfo) =>
          type.getEntryInfo({ contents: contents.replaceAll('{{appName}}', APP_NAME), fileUrl })

        return [extension, { ...type, getEntryInfo }] as const
      })
      const full: FullContext = {
        ...context,
        entryTypes: new Map(named),
        // Astro keeps what it read while the digest is the same: another name makes another digest.
        generateDigest: (data) =>
          generateDigest(typeof data === 'string' ? `${APP_NAME}\n${data}` : data),
      }

      return glob(options).load(full)
    },
  }
}
