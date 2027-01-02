// The initial JS of /login and of the signed-in shell stays under its budget and carries no
// translations, which load per language on demand (ADR-0073 point 4).
//   node scripts/build/web-size-budget/web-size-budget.mjs <web dist dir>
import { readdirSync, readFileSync } from 'node:fs'
import { join, posix } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { gzipSync } from 'node:zlib'

// Gzip bytes: the first measurement with the startup translations (2026-11-22: 157,023 and
// 120,692) plus about 10 %. Raise one only on purpose, in its own commit that says why.
// Ticket 280 raised them for the sign-in card of the mockup (subtitle, «o» separator, Google icon) and the card screens' logo and slot.
// Ticket 280 round 6 raised them for the card screens' top bar and legal footer.
// Ticket 304 raised /login for the sign-in language as the segmented control: its tooltip loads on first use, what stays in the initial JS is the control and the loading of it (174,358).
// Ticket 313 raised the signed-in shell for the card screens' account button (avatar, name, email, chevron) and the shell's search row (139,662).
// Ticket 328 raised the signed-in shell for the creation route's loader, which caches the company address before the screen renders so its line does not jump in (140,108).
// Ticket 346 raised the signed-in shell for the icons files: the toast's icons now sit in a chunk of their own, with the rest of the feedback family's, which the toast pulls in whole (140,706; 140,297 before).
// Ticket 446 review raised the signed-in shell for the side menu's keyboard fixes (focus kept between a section and the rail, the peek held while an option has focus) and the sign-out that forgets the menu even after its screen unmounts (141,394; 140,733 before).
// Ticket 447 raised the signed-in shell for the company switcher: its menu, rows and search, and the disclosure of the side menu (141,964; budget 141,600 before).
// Ticket 448 review raised the signed-in shell for the recent pages kept in memory when the browser refuses storage (142,201; budget 142,100 before).
// Ticket 359 raised the signed-in shell for the page title's link and help: the copy button, its deferred tooltip and icons, and their texts in `common` (143,827; budget 142,300 before).
// Ticket 359's wiring (useCopy, help keys from the route, page tabs) raised it to 144,651 (budget 143,900 before).
// Ticket 369 raised the signed-in shell for the drawer's texts in `common` (close, its help, the «¿Descartar los cambios?» question) (144,982; budget 144,700 before).
// Ticket 453 raised the signed-in shell for the drawer's type: the docked save bar, the edit surface and their texts in `common` (145,105; budget 145,100 before).
// Ticket 394 raised the signed-in shell for the shared list contract the companies list resolves and sends (145,833; budget 145,400 before).
// Ticket 103 raised the signed-in shell for the in-app 403: the route error component that sends a 403 to its place, the watch that tells an action's 403, and their texts in `common` in the three languages; the 403 page itself loads only when one comes (147,591; budget 145,900 before).
// Ticket 73 raised the signed-in shell for the unit tree's error texts in `companies` (forbidden, name taken, move cycle, inactive parent) in the three languages, which the error resolution reads from the domain's namespace (147,995; budget 147,700 before).
// Ticket 73 raised it again for the Estructura page's route and menu entry, whose shared modules (i18n, help key, list query, query keys) became their own initial chunks; the page, its calls and its texts (`structure` namespace) load only when opened (149,130; budget 148,100 before).
// Ticket 73's UI review raised it for the shared pieces the Estructura page now uses from the shell's own chunks: the page head (title tokens, meta, actions), the drawer's head avatar and frame, the tabs panel and the list cells that receive the search (149,617; budget 149,200 before).
// Ticket 73's deactivation raised it for the no-access answer's company field in the API error and the three languages' texts of the «Ya no tienes acceso en …» page in `common`; the page and the dialog load only when they are needed (150,394; budget 149,700 before).
// Ticket 73's review raised it for the watch that sends an open company to that page when any of its queries answers no access: it drops the company's cached context and reloads the route (150,532; budget 150,500 before).
// Ticket 74 raised the signed-in shell for the access rules' five error texts in `companies` in the three languages and the core's actions with their scope in `module.ts`, which the menu reads for the module's id (151,182; budget 150,800 before).
// Ticket 462 raised the signed-in shell for the Historial page's route and menu entry, and because it shares two modules with the shell, the core's actions (`module.ts`) and the support reference of an error, which became chunks of their own; the page, its table and its texts (`history` and `lists` namespaces) load only when opened (152,701; budget 151,500 before).
// Ticket 662 raised the signed-in shell for the texts of «Deshacer» in `common` and its two refusals in `companies`, in the three languages; the history's events left the shell for a file of their own (152,824; budget 152,800 before).
// Ticket 356 raised the signed-in shell for the three error texts of the saved views in `companies`, in the three languages, and the route of Estructura loading them; the views' own code and texts (`lists` namespace) load only with a table (153,207; budget 152,900 before).
// Ticket 412 raised the signed-in shell for the route of an invitation's page and the names of its texts' files, and because the pieces it shares with the card screens became chunks of their own; the page, its calls and its texts (`invite` namespace) load only from a link (153,666; budget 153,300 before).
// Ticket 685 raised the signed-in shell for the copy button of the title row, which the shell carries: the icon of a datum beside the link's, and copying a title that is itself a datum (153,836; budget 153,800 before).
// Ticket 413 raised the signed-in shell for the error text of a person's last access in `companies`, in the three languages; giving, changing and removing accesses load only with Equipo (153,971; budget 153,900 before).
// Ticket 692 raised the signed-in shell for the error text of an invitation's last access in `companies`, in the three languages; changing an invitation's accesses loads only with Equipo (154,044; budget 154,000 before).
// Ticket 718 raised the signed-in shell for the wait of a company's pages: what each route says of its skeleton, the texts it asks for with its data and the function that gives every page its wait; the skeleton itself loads with the company's menu (154,378; budget 154,100 before).
// Ticket 730 raised the signed-in shell for the last company opened: `/home` reads its code from the browser, looks for it in the list and asks whether it still opens before going there (154,519; budget 154,450 before).
// Ticket 408 raised the signed-in shell for the Roles page's route and menu entry, and because the pieces it shares with other pages became chunks of their own; the page, its calls and its texts (`roles` namespace) load only when opened (155,056; budget 154,600 before).
// Ticket 167 raised the signed-in shell for the call that loads, right after the start, the piece that moves the focus to the title of each new page; the piece itself stays out (155,159; budget 155,100 before).
// Ticket 733 raised both for React 19.3, which alone weighs 10,592 more than 19.1 (react and react-dom/client: 57,200 before, 67,792 now); the rest is i18next and the form resolvers, under 800 each, and no library of the app is repeated (/login 202,260 and the shell 165,668; budgets 191,800 and 155,200 before).
// Ticket 672 raised the signed-in shell for the links of the legal footer, which the 404 and the 500 carry in the entry bundle, and the list of texts this build publishes; <Trans> would have added 5,000 more (166,008; budget 165,800 before).
// Ticket 778 raised both for the watch that notices, on returning to a tab, that another account signed in, with its notice in `common` in the three languages, and for the language of the page that links to sign-in; the watch must be there from the start, and /login gets with it the shell's memory it clears; its notice outlives the load of a new version, and the code screen reads that language on a reload (/login 204,484 and the shell 167,270; budgets 202,700 and 166,100 before).
// Ticket 778's review raised both for the limit on how long that watch waits for an answer, and for forgetting the language of the page when the account menu saves another one (/login 204,822 and the shell 167,628; budgets 204,600 and 167,400 before).
// Ticket 303 raised both for the company settings page: its route and menu entry with their names in the three languages, and the default language a company had when the app was loaded, kept so nobody changes language while they work; the page, its calls and its texts (`settings` namespace) load only when opened (/login 205,447 and the shell 168,220; budgets 204,900 and 167,700 before).
// Ticket 360 raised both for the error text of whoever can no longer receive the ownership in `companies`, in the three languages, and the names of the new pieces in the entry; the dialog, its calls and its texts load only with Ajustes (/login 205,513 and the shell 168,394; budgets 205,500 and 168,300 before).
// Ticket 325 raised both for the route of Mi cuenta with the names of its texts' files and new pieces in the entry, and because the list of languages, which it shares with /login, became a chunk of its own; the page and its texts (`account` namespace) load only when opened (/login 205,934 and the shell 168,625; budgets 205,600 and 168,500 before).
// Ticket 769 raised both for the route of Mi cuenta with no company open and the names of its pieces in the entry, and because the top bar's frame and the company's row, which Mi cuenta shares with the card screens, became pieces of their own; the page, its list and its texts load only when opened (/login 206,652 and the shell 169,587; budgets 206,000 and 168,700 before).
// Ticket 770 raised the signed-in shell for the texts of the Inicio's greeting, role and address in `companies`, in the three languages, and the names of its new pieces in the entry; the page and its pieces load only when a company opens (169,963; budget 169,700 before).
// Ticket 770's review raised it for saving the name and the language at once: each save takes from the answer only what it sent, in the hook the account menu loads from the start (170,016; budget 170,000 before).
// Ticket 361 raised both for what the route of a company's home asks for with it (its first steps and their texts) and the names of those pieces in the entry, and the shell also for the three icons of the first steps, in the file of icons it shares; the band, its calls and its texts (`steps` namespace) load only when a company opens (/login 206,849 and the shell 170,406; budgets 206,700 and 170,100 before).
// Ticket 809 raised the signed-in shell for the names of the time zones in `companies`, in the three languages, which the settings and the history share; the row loads only with Ajustes (170,538; budget 170,500 before).
// Ticket 830 raised both for the name of the product as a piece of its own, which the logo of the card screens and the last line of «Sobre worKampo» share, and the names of the pieces in the entry; the third first step and its texts load only when a company opens (/login 207,110 and the shell 170,757; budgets 206,900 and 170,600 before).
// Ticket 548 raised both for the notice that someone else changed the same datum and the names of its two buttons in `common`, where every screen that saves by itself finds them without asking for a file more, and its refusal in `companies`, in the three languages; what compares the versions loads only with those screens (/login 207,624 and the shell 171,250; budgets 207,200 and 170,800 before).
// Ticket 841 raised both for the language of the app in every link to the help, which the title row and the menus carry, and the name of the piece with the company's address, which its home and its settings share, in the entry (/login 207,706 and the shell 171,333; budgets 207,700 and 171,300 before).
// Ticket 827 raised both for the codes of the four limits' refusals and the names of the new pieces in the entry, and the shell also for their texts in `companies`, in the three languages; the limits' figures stay out of the web, and the notice and its texts load only with the screen that shows it (/login 207,810 and the shell 171,655; budgets 207,800 and 171,400 before).
// Ticket 335 raised both for what the backoffice shares with the app: the names of its texts' files in the list of every text, the account menu with no page of its own, the sign-in form that starts again and the loading screen with a name (/login 207,974 and the shell 171,817; budgets 207,900 and 171,700 before).
// Ticket 828 raised both for the code of the refusal of a second exception of a limit and the names of the files with the limits' names in the list of every text, and the shell also for that refusal's text in `companies`, in the three languages; the page is only in the backoffice (/login 208,023 and the shell 171,932; budgets 208,000 and 171,900 before).
// Ticket 829 raised both for the codes of the two refusals of asking for more and the names of the files with the notice's texts in the list of every text, and the shell also for those refusals' texts in `companies`, in the three languages; the notice, its form and its texts (`asking` namespace) load only with the screens that add something (/login 208,186 and the shell 172,190; budgets 208,100 and 172,000 before).
// A screen as the web's build manifest names it: relative to apps/web.
const fromWeb = (path) => posix.relative('apps/web', path)

export const BUDGETS = [
  {
    name: '/login',
    screen: fromWeb('modules/_core/src/app/web/access/sign-in/login/login.page.tsx'),
    namespaces: ['common', 'access'],
    maxBytes: 208_300,
  },
  {
    name: 'signed-in shell',
    // Where /home lands a person with several companies; /home itself has no page.
    screen: fromWeb(
      'modules/_core/src/app/web/companies/selection/company-picker/company-picker.page.tsx',
    ),
    namespaces: ['common', 'access', 'companies'],
    maxBytes: 172_300,
  },
]

// The heaviest language to start in: Catalan loads its own texts and those of its fallbacks.
export const WORST_LANGUAGE_CHAIN = ['ca', 'es', 'en']

// The entry chunk, the screen's lazy chunk, every chunk they import statically, and the
// translations the screen needs before it shows: its namespaces along the language chain.
export function initialChunks(manifest, { screen, namespaces = [] }) {
  const files = new Set()
  const visit = (key) => {
    const chunk = manifest[key]
    if (!chunk || files.has(chunk.file)) return

    files.add(chunk.file)
    for (const imported of chunk.imports ?? []) visit(imported)
  }
  const entry = Object.keys(manifest).find((key) => manifest[key].isEntry)
  visit(entry)
  visit(screen)
  for (const language of WORST_LANGUAGE_CHAIN)
    for (const namespace of namespaces) {
      const key = Object.keys(manifest).find((k) =>
        k.endsWith(`/locales/${language}/${namespace}.json`),
      )
      visit(key)
    }

  return [...files]
}

// Looks in the chunks' text, not the manifest: a JSON imported statically is inlined into its
// importer and has no chunk of its own.
export function budgetErrors({
  manifest,
  gzipSize,
  readText = () => '',
  texts = [],
  budgets = BUDGETS,
}) {
  return budgets.flatMap((budget) => {
    const { name, screen, maxBytes } = budget
    if (!manifest[screen]) return [`${name}: ${screen} is not a chunk of the build`]

    const bytes = initialChunks(manifest, budget).reduce((sum, file) => sum + gzipSize(file), 0)
    const errors = initialChunks(manifest, { screen })
      .filter((file) => {
        const code = readText(file)

        return texts.some((text) => code.includes(text))
      })
      .map((file) => `${name}: ${file} carries translations; texts load per language on demand`)

    return bytes > maxBytes
      ? [...errors, `${name}: ${bytes} gzip bytes, over its budget of ${maxBytes}`]
      : errors
  })
}

// The longest stretch of each text without quotes, backslashes or line breaks, which a minifier
// may escape, when long enough to be unmistakable; every language, _context/ is for translators.
export function translationTexts(localesDir) {
  const values = (node) => (typeof node === 'string' ? [node] : Object.values(node).flatMap(values))

  return readdirSync(localesDir)
    .filter((language) => language !== '_context')
    .flatMap((language) =>
      readdirSync(join(localesDir, language)).flatMap((file) =>
        values(JSON.parse(readFileSync(join(localesDir, language, file), 'utf8'))),
      ),
    )
    .map((text) => text.split(/["'`\\\n\r\t]/).reduce((a, b) => (b.length > a.length ? b : a)))
    .filter((text) => text.length >= 12)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dir = process.argv[2] ?? 'dist'
  const manifest = JSON.parse(readFileSync(join(dir, '.vite', 'manifest.json'), 'utf8'))
  const gzipSize = (file) => gzipSync(readFileSync(join(dir, file))).length
  for (const budget of BUDGETS) {
    const { name } = budget
    const bytes = initialChunks(manifest, budget).reduce((sum, file) => sum + gzipSize(file), 0)
    console.log(`${name}: ${bytes} gzip bytes of initial JS`)
  }
  const readText = (file) => readFileSync(join(dir, file), 'utf8')
  const texts = translationTexts(
    fileURLToPath(new URL('../../../modules/_core/src/i18n/locales', import.meta.url)),
  )
  const errors = budgetErrors({ manifest, gzipSize, readText, texts })
  for (const error of errors) console.error(error)
  if (errors.length > 0) process.exit(1)
}
