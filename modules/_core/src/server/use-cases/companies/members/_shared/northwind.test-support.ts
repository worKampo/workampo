import { addMember, ownCompany, seedNorthwind } from '../../units/units.test-support'
import { as } from './members.test-support'

// Ticket #74: «Northwind Logistics» with the people of the access examples. Ana, the owner, made the company;
// Rosa is admin of the whole company; Bea, admin only of Sede Norte; Luis, viewer in Finanzas with no role on
// the whole company; Marta, member in Almacén Norte and in Sede Sur.
export async function northwindWithPeople() {
  const { owner, company } = await ownCompany('Northwind Logistics')
  const tree = await seedNorthwind(company)
  const rosa = await addMember(company, { name: 'Rosa', roles: [{ role: 'admin' }] })
  const bea = await addMember(company, {
    name: 'Bea',
    roles: [{ role: 'admin', unitId: tree.sedeNorte.id }],
  })
  const luis = await addMember(company, {
    name: 'Luis',
    roles: [{ role: 'viewer', unitId: tree.finanzas.id }],
  })
  const marta = await addMember(company, {
    name: 'Marta',
    roles: [
      { role: 'member', unitId: tree.almacenNorte.id },
      { role: 'member', unitId: tree.sedeSur.id },
    ],
  })
  const ownerAs = await as(company, owner)

  return {
    company,
    tree,
    owner: { ...owner, memberId: ownerAs.company.memberId },
    rosa,
    bea,
    luis,
    marta,
    asOwner: ownerAs,
    asRosa: await as(company, rosa),
    asBea: await as(company, bea),
  }
}
