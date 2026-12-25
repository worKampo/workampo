// Rules of the views that a type or an import cannot express (ADR-0047, ADR-0105, code conventions).
// worKampo's landing (apps/marketing) is outside them: it has a look of its own (ADR-0087).

const isTest = (path) => /\.test\.tsx?$|\/_shared\/testing\//.test(path)
const WEB_VIEW = /^(apps\/web\/src|modules\/[^/]+\/src\/app\/web)\/.+\.tsx$/
const WEB_SHARED = /^(apps\/web\/src|modules\/[^/]+\/src\/app\/web)\/_shared\//

// Every visible text comes from packages/i18n: JSX text that starts with a letter is written by hand.
export function handwrittenTextErrors({ path, text }) {
  if (!WEB_VIEW.test(path) || isTest(path)) return []
  // Text between a tag and its closing tag; `=>` and generics are not JSX.
  const found = text.match(/(?<![=-])>\s*(\p{L}[^<>{}=;|]*?)\s*<\//u)

  return found
    ? [`${path}: "${found[1]}" is written by hand; take it from packages/i18n with t()`]
    : []
}

// A datum that saves by itself is saved in one place, which says how it went and offers «Deshacer» (ADR-0104): a screen
// that took the control from the design system would leave its change with no way back.
const SAVED_FIELD = /^modules\/_core\/src\/app\/web\/companies\/workspace\/_shared\/saved-field\//
const APP_CODE = /^(apps\/web\/src|modules\/[^/]+\/src\/app)\/.+\.tsx?$/
const FROM_UI = /import\s*\{([^}]*)\}\s*from\s*['"]@workampo\/ui\/[^'"]+['"]/g
const ALL_OF_UI = /import\s*\*\s*as\s+([\w$]+)\s+from\s*['"]@workampo\/ui\/[^'"]+['"]/g
const SELF_SAVING = /^\s*(Auto(?:Field|Select|Date|Checks|Avatar))\b/

export function selfSavingErrors({ path, text }) {
  if (!APP_CODE.test(path) || isTest(path) || SAVED_FIELD.test(path)) return []
  const names = [...text.matchAll(FROM_UI)].flatMap(([, list]) => list.split(','))
  // `import * as Forms`: what follows each `Forms.`.
  const members = [...text.matchAll(ALL_OF_UI)].flatMap(([, all]) => text.split(`${all}.`).slice(1))
  const found = [...names, ...members].map((name) => SELF_SAVING.exec(name)?.[1]).find(Boolean)

  return found
    ? [
        `${path}: ${found} saves by itself; use the piece of companies/workspace/_shared/saved-field/, which offers «Deshacer»`,
      ]
    : []
}

// Sizes, colours and shadows come from the tokens and the Tailwind scale, never `-[…]`.
export function arbitraryValueErrors({ path, text }) {
  if (
    !/^(?:(?:apps|packages)\/[^/]+\/src|modules\/[^/]+\/src\/(?:server\/use-cases|app\/use-cases|domain|app\/web))\/.+\.(tsx?|css)$/.test(
      path,
    ) ||
    isTest(path)
  )
    return []
  // `data-[…]:` and `aria-[…]:` select on an attribute; they are not a value the scale lacks.
  const found = text.replace(/\b(?:data|aria)-\[[^\]\s]+\]:/g, '').match(/[\w:]+-\[[^\]\s]+\]/)

  return found
    ? [
        `${path}: ${found[0]} is an arbitrary value; add a token to packages/ui/src/styles/tokens.css`,
      ]
    : []
}

// A page and its pieces carry no classes of their own: they use packages/ui (or its helpers). Only what
// every page shares may, the web's own _shared/: a _shared/ further down holds pieces of its pages.
export function pageClassErrors({ path, text }) {
  if (!WEB_VIEW.test(path) || isTest(path) || WEB_SHARED.test(path)) return []
  const found = text.match(/className=(["'`]|\{\s*["'`])/)

  return found ? [`${path}: a className written by hand; use a packages/ui component`] : []
}
