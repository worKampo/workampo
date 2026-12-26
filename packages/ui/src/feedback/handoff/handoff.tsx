import { type ReactNode, useId } from 'react'
import { cx } from '../../_shared/cx'
import { Button } from '../../actions/button/button'
import { TextLink } from '../../actions/text-link/text-link'
import { DeferredTooltip } from '../../overlays/deferred-tooltip/deferred-tooltip'
import { FeedbackIcons } from '../feedback-icons'

type Part = 'to' | 'subject' | 'body'

export type HandoffLabels = Record<Part, { name: string; copy: string }> & {
  title: string
  open: string
}

// The same ring as a field's (docs/design/components.md, "Fields"), on this box's own line.
const FIELD =
  'rounded-lg border border-warn-border bg-surface text-text has-focus:border-ui has-focus:shadow-(--shadow-field-focus)'
// In a browser an address ends a line with both characters.
const inAddress = (text: string) => encodeURIComponent(text.replace(/\r?\n/g, '\r\n'))

// docs/design/components.md, "Hand-off": a message we do not send, for a person to pass by hand. Laid out as an email,
// each part with its own copy button; `onCopy` belongs to the app, with its toast. Amber, so it is not missed.
export function Handoff({
  to,
  subject,
  body,
  link,
  labels,
  onCopy,
}: {
  to: string
  subject: string
  // Plain text, its line breaks kept.
  body: string
  // The link inside the body, always read left to right.
  link?: string
  labels: HandoffLabels
  onCopy: (part: Part, text: string) => void
}) {
  const id = useId()
  const at = link ? body.indexOf(link) : -1
  const copyButton = (part: Part, text: string) => (
    <DeferredTooltip content={labels[part].copy}>
      <Button
        variant="secondary"
        size="icon"
        aria-label={labels[part].copy}
        onClick={() => onCopy(part, text)}
        className="shrink-0"
      >
        {FeedbackIcons.copy}
      </Button>
    </DeferredTooltip>
  )
  const line = (part: 'to' | 'subject', text: string) => (
    <Line name={<label htmlFor={`${id}-${part}`}>{labels[part].name}</label>}>
      <div className={cx(FIELD, 'flex min-h-9 items-center py-0.5 pe-0.5')}>
        {/* A long one takes the lines it needs: cut, it could not be read before sending it. */}
        <textarea
          id={`${id}-${part}`}
          rows={1}
          readOnly
          dir={part === 'to' ? 'ltr' : 'auto'}
          value={text}
          className="field-sizing-content min-w-0 flex-1 resize-none bg-transparent ps-3 focus:outline-hidden pointer-coarse:text-base"
        />
        {copyButton(part, text)}
      </div>
    </Line>
  )

  return (
    <div className="flex flex-col gap-1.5">
      {/* biome-ignore lint/a11y/useSemanticElements: a fieldset brings a border and a legend */}
      <div
        role="group"
        aria-labelledby={`${id}-title`}
        className="flex items-start gap-3 rounded-xl border border-warn-border bg-warn-bg px-4 py-3 text-body text-warn-text max-sm:gap-2.5 max-sm:px-3"
      >
        {FeedbackIcons.send('mt-0.5 size-4 shrink-0')}
        <div className="flex min-w-0 flex-1 flex-col gap-2.5">
          <p id={`${id}-title`} className="font-semibold">
            {labels.title}
          </p>
          <div className="flex flex-col gap-1.5">
            {line('to', to)}
            {line('subject', subject)}
            <Line name={<span id={`${id}-body`}>{labels.body.name}</span>}>
              <div className={cx(FIELD, 'flex items-start gap-1 py-0.5 ps-3 pe-0.5')}>
                {/* biome-ignore lint/a11y/useSemanticElements: a textarea cannot hold the link in its own direction */}
                <div
                  role="textbox"
                  aria-readonly="true"
                  aria-multiline="true"
                  aria-labelledby={`${id}-body`}
                  tabIndex={0}
                  className="min-w-0 flex-1 cursor-text py-1.5 whitespace-pre-wrap wrap-anywhere focus:outline-hidden"
                >
                  {at < 0 ? (
                    body
                  ) : (
                    <>
                      {body.slice(0, at)}
                      <span dir="ltr">{link}</span>
                      {body.slice(at + (link?.length ?? 0))}
                    </>
                  )}
                </div>
                {copyButton('body', body)}
              </div>
            </Line>
          </div>
        </div>
      </div>
      <p className="ps-11 max-sm:ps-0">
        <TextLink
          href={`mailto:${encodeURIComponent(to).replaceAll('%40', '@')}?subject=${inAddress(subject)}&body=${inAddress(body)}`}
          className="inline-flex items-center pointer-coarse:min-h-11"
        >
          {labels.open}
        </TextLink>
      </p>
    </div>
  )
}

function Line({ name, children }: { name: ReactNode; children: ReactNode }) {
  return (
    <div className="flex items-start gap-2 max-sm:flex-col max-sm:items-stretch max-sm:gap-0.5">
      <span className="w-15 shrink-0 pt-2 text-xs leading-5 max-sm:pt-0">{name}</span>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  )
}
