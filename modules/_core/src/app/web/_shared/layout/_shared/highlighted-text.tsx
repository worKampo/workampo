import { splitMatch } from '../highlight/highlight'

// A name with the part the person searched marked (`<mark>`, `--info` at 20 %, as the mockup does).
export function HighlightedText({ text, query }: { text: string; query: string }) {
  const match = splitMatch(text, query)
  if (!match) return <>{text}</>

  return (
    <>
      {match.before}
      <mark className="rounded-sm bg-info/20 px-px text-inherit">{match.hit}</mark>
      {match.after}
    </>
  )
}
