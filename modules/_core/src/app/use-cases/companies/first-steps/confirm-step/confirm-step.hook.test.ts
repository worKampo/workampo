import { renderHook, waitFor } from '@testing-library/react'
import { act } from 'react'
import { expect, it } from 'vitest'
import { hookWrapper } from '../../../_shared/testing/_shared/hook-wrapper'
import { firstStepsQueryKey } from '../../_api/query-keys'
import { useConfirmStep } from './confirm-step.hook'

const TO_DO = { items: [{ key: 'review_company', isDone: false }] }
const DONE = { items: [{ key: 'review_company', isDone: true }] }

it('an answer that arrives with another company open is kept in its own', async () => {
  let answer = (_: Response) => {}
  const { wrapper, queryClient, sent } = hookWrapper(
    () =>
      new Promise<Response>((resolve) => {
        answer = resolve
      }),
  )
  const stepsOf = (slug: string) => queryClient.getQueryData(firstStepsQueryKey(slug))
  for (const slug of ['northwind', 'acme'])
    queryClient.setQueryData(firstStepsQueryKey(slug), TO_DO)
  // As the home does: the same screen, now of another company.
  const { result, rerender } = renderHook(
    ({ slug }) => {
      const { mutate, isSuccess } = useConfirmStep('review_company')
      return { confirm: () => mutate(slug), isSuccess }
    },
    { wrapper, initialProps: { slug: 'northwind' } },
  )

  act(() => result.current.confirm())
  await waitFor(() => expect(sent).toHaveLength(1))
  rerender({ slug: 'acme' })
  await act(async () => answer(new Response(null, { status: 204 })))
  await waitFor(() => expect(result.current.isSuccess).toBe(true))

  expect(sent[0]?.url).toBe('https://app.test/api/t/northwind/first-steps/confirm')
  expect(stepsOf('northwind')).toEqual(DONE)
  expect(stepsOf('acme')).toEqual(TO_DO)
})
