import { describe, expect, it } from 'vitest'
import { addCompany, list, newSession, page, slugs } from './list-my-companies.test-support'

// ADR-0098 point 9 as ticket #394 changes it: my companies follows the shared list contract
// (`q`, `sort`, `f.<group>`, `{ items, total, counts }`). The tests marked `it.fails` are the first
// wave: they pass once the contract is built.

async function threeCompanies() {
  const { token, userId } = await newSession()
  const sol = await addCompany(userId, { name: 'Sol Bakery' })
  const northwind = await addCompany(userId, { name: 'Northwind' })
  const clinica = await addCompany(userId, { name: 'Clínica Norte' })

  return { token, userId, sol, northwind, clinica }
}

describe('GET /api/companies, the list contract', () => {
  it.fails('@id:companies-394-1 q finds my companies by name, in the default order, with the filtered total', async () => {
    const { token, northwind, clinica } = await threeCompanies()

    const { items, total } = await page(token, '?q=nor')

    expect(slugs(items)).toEqual([clinica.slug, northwind.slug])
    expect(total).toBe(2)
  })

  it.fails('@id:companies-394-1 q ignores case and is trimmed', async () => {
    const { token, northwind, clinica } = await threeCompanies()

    const { items, total } = await page(token, '?q=%20NOR%20')

    expect(slugs(items)).toEqual([clinica.slug, northwind.slug])
    expect(total).toBe(2)
  })

  it.fails('@id:companies-394-1 a % or _ in q is matched literally, not as a wildcard', async () => {
    const { token, userId } = await newSession()
    const percent = await addCompany(userId, { name: '100% Fresh' })
    await addCompany(userId, { name: '100 Fresh' })
    const underscore = await addCompany(userId, { name: 'a_b' })
    await addCompany(userId, { name: 'axb' })

    expect(slugs((await page(token, '?q=%25')).items)).toEqual([percent.slug])
    expect(slugs((await page(token, '?q=a_b')).items)).toEqual([underscore.slug])
    expect(slugs((await page(token, '?q=_')).items)).toEqual([underscore.slug])
  })

  it.fails('@id:companies-394-1 q matching nothing answers an empty page with total 0', async () => {
    const { token } = await threeCompanies()

    expect(await page(token, '?q=zzz')).toEqual({
      items: [],
      total: 0,
      counts: {},
    })
  })

  it.fails('@id:companies-394-1 q never reaches the companies of other people', async () => {
    const { token } = await threeCompanies()
    const other = await newSession()
    await addCompany(other.userId, { name: 'Northwind Other' })

    expect((await page(token, '?q=northwind')).total).toBe(1)
  })

  it.fails('@id:companies-394-2 sort=-name gives my companies by name backwards', async () => {
    const { token, sol, northwind, clinica } = await threeCompanies()

    const { items } = await page(token, '?sort=-name')

    expect(slugs(items)).toEqual([sol.slug, northwind.slug, clinica.slug])
  })

  it('@id:companies-394-2 sort=name is the default order', async () => {
    const { token, sol, northwind, clinica } = await threeCompanies()

    expect(slugs((await page(token, '?sort=name')).items)).toEqual([
      clinica.slug,
      northwind.slug,
      sol.slug,
    ])
  })

  it('@id:companies-394-3 without sort, or with it empty, the order is by name and then by id', async () => {
    const { token, userId } = await newSession()
    const twins = [
      await addCompany(userId, { name: 'Twin' }),
      await addCompany(userId, { name: 'Twin' }),
    ]
    const aardvark = await addCompany(userId, { name: 'Aardvark' })
    const expected = [
      aardvark.slug,
      ...twins.toSorted((a, b) => a.id.localeCompare(b.id)).map((c) => c.slug),
    ]

    expect(slugs((await page(token)).items)).toEqual(expected)
    expect(slugs((await page(token, '?sort=')).items)).toEqual(expected)
  })

  it.fails('@id:companies-394-3 a descending sort still breaks ties by id ascending', async () => {
    const { token, userId } = await newSession()
    const twins = [
      await addCompany(userId, { name: 'Twin' }),
      await addCompany(userId, { name: 'Twin' }),
    ]
    const aardvark = await addCompany(userId, { name: 'Aardvark' })
    const ascending = twins.toSorted((a, b) => a.id.localeCompare(b.id)).map((c) => c.slug)

    expect(slugs((await page(token, '?sort=-name')).items)).toEqual([...ascending, aardvark.slug])
  })

  it.fails('@id:companies-394-4 an order column the list does not declare is a 400', async () => {
    const { token } = await threeCompanies()

    const response = await list(token, '?sort=slug')

    expect(response.status).toBe(400)
    expect(await response.json()).toMatchObject({
      code: 'companies.invalid_request',
    })
  })

  it.fails('@id:companies-394-4 a filter group the list does not declare is a 400', async () => {
    const { token } = await threeCompanies()

    const response = await list(token, '?f.role=owner')

    expect(response.status).toBe(400)
    expect(await response.json()).toMatchObject({
      code: 'companies.invalid_request',
    })
  })

  it.fails('@id:companies-394-4 a q of 101 characters is a 400, one of 100 is searched', async () => {
    const { token } = await threeCompanies()

    const tooLong = await list(token, `?q=${'a'.repeat(101)}`)
    const longest = await list(token, `?q=${'a'.repeat(100)}`)

    expect(tooLong.status).toBe(400)
    expect(await tooLong.json()).toMatchObject({
      code: 'companies.invalid_request',
    })
    expect(longest.status).toBe(200)
  })

  it.fails('@id:companies-394-4 a contract key given twice is a 400', async () => {
    const { token } = await threeCompanies()

    const response = await list(token, '?sort=name&sort=-name')

    expect(response.status).toBe(400)
    expect(await response.json()).toMatchObject({
      code: 'companies.invalid_request',
    })
  })

  it('@id:companies-394-4 a key that is not of the contract, like ?userId=, changes nothing', async () => {
    const { token, sol, northwind, clinica } = await threeCompanies()
    const other = await newSession()
    await addCompany(other.userId, { name: 'Not mine' })

    const { items } = await page(token, `?userId=${other.userId}&unknown=1`)

    expect(slugs(items)).toEqual([clinica.slug, northwind.slug, sol.slug])
  })

  it.fails('@id:companies-394-5 the answer is items, total and counts, and counts is {}', async () => {
    const { token } = await threeCompanies()

    const body = await page(token)

    expect(Object.keys(body).sort()).toEqual(['counts', 'items', 'total'])
    expect(body).toMatchObject({ total: 3, counts: {} })
  })

  it.fails('@id:companies-394-5 without any company counts is still {}', async () => {
    const { token } = await newSession()

    expect(await page(token)).toEqual({ items: [], total: 0, counts: {} })
  })

  it('@id:companies-394-6 no parameters answers the same as page=1&pageSize=50&sort=name', async () => {
    const { token } = await threeCompanies()

    const bare = await (await list(token)).json()
    const resolved = await (await list(token, '?page=1&pageSize=50&sort=name')).json()

    expect(bare).toEqual(resolved)
  })

  it.fails('@id:companies-394-6 the total is the filtered total, not the page size nor the whole', async () => {
    const { token } = await threeCompanies()

    const { items, total } = await page(token, '?q=nor&pageSize=1')

    expect(items).toHaveLength(1)
    expect(total).toBe(2)
  })
})
