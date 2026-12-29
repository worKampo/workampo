// The domain/ gate of @workampo/core (ADR-0097): what the apps and other modules may use, listed by hand.
export { ACCESS_ERROR_CODES } from './domain/access/errors'
export { ERROR_CODES } from './domain/errors'
export { newestFirst, newsDate } from './domain/public-site/changelog/changelog'
export { rssXml } from './domain/public-site/changelog/changelog.feed'
export {
  type GuideKey,
  guidesAround,
  HELP_GUIDES,
  HELP_TOPICS,
  nearestGuide,
} from './domain/public-site/help-guides/help-guides'
export { hasEveryWord } from './domain/public-site/help-search/help-search'
export { LEGAL_TEXTS, type LegalText } from './domain/public-site/legal-texts'
