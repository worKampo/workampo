import { APP_NAME } from '@workampo/i18n'

// The name of the product as its logo writes it. Its size and colour are of whoever shows it.
export function Wordmark() {
  return (
    <span>
      <span className="font-normal">{APP_NAME.slice(0, 3)}</span>
      <span className="font-semibold">{APP_NAME.slice(3)}</span>
    </span>
  )
}
