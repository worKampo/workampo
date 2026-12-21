import { Button } from '@workampo/ui/actions'
import { TreeEmpty } from '@workampo/ui/data'
import { useTranslation } from 'react-i18next'
import type { UnitRow } from '#app/use-cases/companies/units/units.types'
import { UnitCell } from './list/unit-cell'
import { StructureIcons } from './structure-icons'

const opensNothing = () => {}

// The tree of a company with no units yet (note #589): the company's own row is already its root, and under it the
// slot of the first unit. `onCreate` is undefined for whoever cannot create.
export function EmptyTree({
  root,
  onCreate,
}: {
  root: UnitRow
  onCreate?: (() => void) | undefined
}) {
  const { t } = useTranslation('structure')

  return (
    <TreeEmpty
      label={t('empty.tree', { company: root.name })}
      root={<UnitCell row={root} inside={0} query="" onOpen={opensNothing} />}
      icon={StructureIcons.tree}
      title={t('empty.title')}
      action={
        onCreate && (
          <Button onClick={onCreate}>
            {StructureIcons.plus}
            {t('empty.create')}
          </Button>
        )
      }
    >
      {t('empty.text', { company: root.name })}
    </TreeEmpty>
  )
}
