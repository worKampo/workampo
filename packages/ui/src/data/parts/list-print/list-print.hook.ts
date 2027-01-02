import { useEffect, useState } from 'react'
import type { ListBulkAction, ResolvedListConfig } from '../../config/_shared/list-config'
import { DataIcons } from '../../data-icons'
import type { DataListLabels } from '../../data-list/data-list.types'

// «Imprimir las marcadas», the common action of a list with `select.print`. The sheet is drawn first and the browser's
// own dialog opens over it; once closed, the sheet goes. The rows stay chosen.
export function useListPrint<Row>(config: ResolvedListConfig<Row>, labels: DataListLabels) {
  const [printing, setPrinting] = useState<{ ids: string[]; at: Date } | null>(null)

  useEffect(() => {
    if (!printing) return
    const close = () => setPrinting(null)
    window.addEventListener('afterprint', close)
    window.print()

    return () => window.removeEventListener('afterprint', close)
  }, [printing])

  const { select } = config
  if (!select?.print) return { config, printing }
  const print: ListBulkAction = {
    id: 'print',
    label: labels.printSelected,
    icon: DataIcons.print,
    act: (ids) => {
      setPrinting({ ids, at: new Date() })

      return ids
    },
  }

  return {
    config: { ...config, select: { ...select, common: [...(select.common ?? []), print] } },
    printing,
  }
}
