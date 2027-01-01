import { StatusLine } from '@workampo/ui/content'
import { useTranslation } from 'react-i18next'
import type { useFirstSteps } from './first-steps.hook'

// Under the role: what is left, which leads to the steps, or that all is in order. Steps that could not be read say
// nothing.
export function FirstStepsLine({
  first: { isHidden, left, show },
}: {
  first: ReturnType<typeof useFirstSteps>
}) {
  const { t } = useTranslation('steps')
  if (left)
    return (
      <StatusLine tone="info" onPress={show}>
        {t('first_steps.left', { count: left })}
      </StatusLine>
    )

  return isHidden || left === 0 ? (
    <StatusLine tone="positive">{t('first_steps.in_order')}</StatusLine>
  ) : null
}
