// The invented companies and people of the captures, and what each guide shows of them.
export const TREES = {
  es: {
    company: 'Mi empresa',
    address: 'mi-empresa',
    north: 'Sede Norte',
    south: 'Sede Sur',
    site: 'Sede',
  },
  en: {
    company: 'My company',
    address: 'my-company',
    north: 'North Site',
    south: 'South Site',
    site: 'Site',
  },
  ca: {
    company: 'La meva empresa',
    address: 'la-meva-empresa',
    north: 'Seu Nord',
    south: 'Seu Sud',
    site: 'Seu',
  },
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
// Apart from the others: their account shows only the companies of its own capture.
export const WITH_COMPANIES = { email: 'laura@northwind.example', name: 'Laura Pons' }
const OTHER_COMPANY = 'Northwind Logistics'

async function newCompany({
  owner,
  language,
  name = TREES[language].company,
  userName = OWNER.name,
}) {
  const slug = `guide-${crypto.randomUUID().slice(0, 8)}`
  const { id } = await owner.post('/api/companies', {
    name,
    slug,
    defaultLanguage: language,
    userName,
  })
  return { id, slug }
}

async function invite({ owner, slug, email, access }) {
  const api = `/api/t/${slug}/invitations`
  const { items } = await owner.post(api, { items: [{ email, ...access }] })
  const { link } = await owner.get(`${api}/${items[0].id}`)
  return new URL(link).pathname
}

const accept = (person, invitation) =>
  person.post('/api/invitations/accept', { token: invitation.split('/').at(-1) })

/** The same account every time: one company of its own, named in the language, and one it was invited to. */
async function twoCompanies({ owner, person, language }) {
  const { email, name: userName } = WITH_COMPANIES
  const { items } = await person.get('/api/companies')
  for (const { slug } of items.filter(({ role }) => role !== 'owner'))
    await person.post(`/api/t/${slug}/leave`)
  const before = items.find(({ role }) => role === 'owner')
  if (before) await person.patch(`/api/t/${before.slug}/`, { name: TREES[language].company })
  const { slug } = before ?? (await newCompany({ owner: person, language, userName }))

  const other = await newCompany({ owner, language, name: OTHER_COMPANY })
  const access = { roleKey: 'member', unitId: other.id }
  await accept(person, await invite({ owner, slug: other.slug, email, access }))
  return slug
}

/** A company at work: three people who accepted, one who has not yet, and changes made by two of them. */
export async function busyCompany({ owner, people, language }) {
  const tree = TREES[language]
  const { id: companyId, slug } = await newCompany({ owner, language })
  const api = `/api/t/${slug}`
  const site = (by, name) => by.post(`${api}/units`, { parentId: companyId, name, kind: tree.site })
  const north = await site(owner, tree.north)
  const south = await site(owner, tree.south)
  const join = async (key, access) =>
    accept(people[key], await invite({ owner, slug, email: PEOPLE[key].email, access }))
  await join('marta', { roleKey: 'admin', unitId: companyId })
  await join('jordi', { roleKey: 'member', unitId: north.id })
  await join('eva', { roleKey: 'viewer', unitId: south.id })
  const access = { roleKey: 'member', unitId: south.id }
  const invitation = await invite({ owner, slug, email: PENDING, access })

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
 * `guest`, a screen seen without signing in; `page`, the window of someone who is not the owner.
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
  home: async ({ owner, language }) => {
    const { slug } = await newCompany({ owner, language })
    // Up to the steps: in Catalan their texts take one line less.
    return { path: `/c/${slug}`, height: language === 'ca' ? 490 : 510 }
  },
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
    return { path: `/c/${slug}/settings`, height: 471, address: TREES[language].address }
  },
  // Wide enough for its last column, «Dónde».
  history: async ({ busy }) => ({
    path: `/c/${(await busy()).slug}/history`,
    width: 1320,
    height: 556,
  }),
  account: async ({ owner, withCompanies, language }) => {
    const { page, person } = await withCompanies()
    await person.patch('/api/me', { language })
    const slug = await twoCompanies({ owner, person, language })
    return { page, path: `/c/${slug}/account`, height: 658 }
  },
}
