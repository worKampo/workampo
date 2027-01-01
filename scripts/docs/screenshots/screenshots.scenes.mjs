// The invented companies and people of the captures, and what each guide shows of them.
export const TREES = {
  es: { company: 'Mi empresa', north: 'Sede Norte', south: 'Sede Sur', site: 'Sede' },
  en: { company: 'My company', north: 'North Site', south: 'South Site', site: 'Site' },
  ca: { company: 'La meva empresa', north: 'Seu Nord', south: 'Seu Sud', site: 'Seu' },
}
const STORES = {
  es: { north: 'Almacén Norte', south: 'Almacén Sur', kind: 'Almacén' },
  en: { north: 'North Warehouse', south: 'South Warehouse', kind: 'Warehouse' },
  ca: { north: 'Magatzem Nord', south: 'Magatzem Sud', kind: 'Magatzem' },
}

// The unit that is made and then renamed, so that the history has more than people.
const THIRD_SITE = {
  es: { before: 'Sede Este', after: 'Sede Centro' },
  en: { before: 'East Site', after: 'Central Site' },
  ca: { before: 'Seu Est', after: 'Seu Centre' },
}
// Invented people, the same in every language and every time: their emails are seen in the list.
export const OWNER = { email: 'ana@northwind.example', name: 'Ana Rius' }
export const PEOPLE = {
  marta: { email: 'marta@northwind.example', name: 'Marta Vidal' },
  jordi: { email: 'jordi@northwind.example', name: 'Jordi Prats' },
  eva: { email: 'eva@northwind.example', name: 'Eva Soler' },
}
const PENDING = 'nora@northwind.example'

async function newCompany({ owner, language }) {
  const slug = `guide-${crypto.randomUUID().slice(0, 8)}`
  const { id } = await owner.post('/api/companies', {
    name: TREES[language].company,
    slug,
    defaultLanguage: language,
    userName: OWNER.name,
  })
  return { id, slug }
}

/** A company at work: three people who accepted, one who has not yet, and changes made by two of them. */
export async function busyCompany({ owner, people, language }) {
  const tree = TREES[language]
  const { id: companyId, slug } = await newCompany({ owner, language })
  const api = `/api/t/${slug}`
  const site = (by, name) => by.post(`${api}/units`, { parentId: companyId, name, kind: tree.site })
  const north = await site(owner, tree.north)
  const south = await site(owner, tree.south)
  const invite = async (email, access) => {
    const { items } = await owner.post(`${api}/invitations`, { items: [{ email, ...access }] })
    const { link } = await owner.get(`${api}/invitations/${items[0].id}`)
    return new URL(link).pathname
  }
  const join = async (key, access) => {
    const invitation = await invite(PEOPLE[key].email, access)
    await people[key].post('/api/invitations/accept', { token: invitation.split('/').at(-1) })
  }
  await join('marta', { roleKey: 'admin', unitId: companyId })
  await join('jordi', { roleKey: 'member', unitId: north.id })
  await join('eva', { roleKey: 'viewer', unitId: south.id })
  const invitation = await invite(PENDING, { roleKey: 'member', unitId: south.id })

  const { marta, jordi } = people
  const { id: jordiId } = await jordi.get('/api/me')
  await marta.post(`${api}/people/${jordiId}/accesses`, { unitId: south.id, roleKey: 'viewer' })
  const third = await site(marta, THIRD_SITE[language].before)
  await marta.patch(`${api}/units/${third.id}`, { name: THIRD_SITE[language].after })
  return { slug, invitation }
}

/**
 * What each guide shows: makes its data as the person would, and gives the screen, and how much of it is worth showing
 * (`height`, from `top`; `width`, of the window). `busy` is the language's company at work, the same for every guide;
 * `guest`, a screen seen without signing in.
 */
export const SCENES = {
  // A card alone in the middle of the page: narrower, so that it is not tiny in the guide, and without the empty top.
  invitation: async ({ busy }) => ({
    path: (await busy()).invitation,
    guest: true,
    width: 720,
    top: 155,
    height: 445,
  }),
  team: async ({ busy }) => ({ path: `/c/${(await busy()).slug}/team`, height: 482 }),
  roles: async ({ busy }) => ({ path: `/c/${(await busy()).slug}/roles`, height: 545 }),
  structure: async ({ owner, language }) => {
    const tree = TREES[language]
    const stores = STORES[language]
    const { id, slug } = await newCompany({ owner, language })
    const unit = (data) => owner.post(`/api/t/${slug}/units`, data)
    for (const side of ['north', 'south']) {
      const site = await unit({ parentId: id, name: tree[side], kind: tree.site })
      await unit({ parentId: site.id, name: stores[side], kind: stores.kind })
    }
    return { path: `/c/${slug}/structure`, height: 460 }
  },
  settings: async ({ owner, language }) => {
    const { slug } = await newCompany({ owner, language })
    return { path: `/c/${slug}/settings`, height: 410 }
  },
  // Wide enough for its last column, «Dónde».
  history: async ({ busy }) => ({
    path: `/c/${(await busy()).slug}/history`,
    width: 1320,
    height: 556,
  }),
}
