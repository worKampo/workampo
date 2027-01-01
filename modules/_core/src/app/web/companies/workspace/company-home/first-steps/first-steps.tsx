import { Link } from '@tanstack/react-router'
import { Button, buttonClassName } from '@workampo/ui/actions'
import { StepCard, StepsBand } from '@workampo/ui/content'
import { useTranslation } from 'react-i18next'
import type { useFirstSteps } from './first-steps.hook'

type Steps = ReturnType<typeof useFirstSteps>

// What is left to set a new company going (ticket #361). With nothing left it is gone for good.
export function FirstSteps({ slug, first }: { slug: string; first: Steps }) {
  const { t } = useTranslation('steps')
  const { steps, left } = first
  if (!steps || !left) return null
  const total = steps.length

  return (
    <StepsBand
      heading={t('title')}
      progress={t('progress', { done: total - left, total })}
      steps={steps.map(({ state }) => state)}
      open={first.open}
      onOpenChange={first.setOpen}
      titleRef={first.title}
    >
      {steps.map(({ key, state }, index) => (
        <StepCard
          key={key}
          number={index + 1}
          state={state}
          heading={t(`${key}.title`)}
          position={t(`position.${state}`, { number: index + 1, total })}
          done={t('done')}
          time={t('time')}
          actions={<StepActions slug={slug} step={key} first={first} isNext={state === 'next'} />}
        >
          {t(`${key}.body`)}
        </StepCard>
      ))}
    </StepsBand>
  )
}

function StepActions({
  slug,
  step,
  first,
  isNext,
}: {
  slug: string
  step: NonNullable<Steps['steps']>[number]['key']
  first: Steps
  isNext: boolean
}) {
  const { t } = useTranslation('steps')
  // One primary button: the next step's.
  const className = buttonClassName({ variant: isNext ? 'primary' : 'secondary', size: 'small' })
  if (step === 'invite_team')
    return (
      <Link to="/c/$slug/team" params={{ slug }} search={{ panel: 'invite' }} className={className}>
        {t('invite_team.go')}
      </Link>
    )

  return (
    <>
      <Link to="/c/$slug/settings" params={{ slug }} className={className}>
        {t('review_company.go')}
      </Link>
      <Button
        variant="secondary"
        size="small"
        aria-busy={first.isConfirming}
        onClick={first.confirm}
      >
        {t('review_company.confirm')}
      </Button>
    </>
  )
}
