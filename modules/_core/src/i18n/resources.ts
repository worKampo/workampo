import type { Language } from '@workampo/i18n'
import caAccess from './locales/ca/access.json' with { type: 'json' }
import caAccount from './locales/ca/account.json' with { type: 'json' }
import caApi from './locales/ca/api.json' with { type: 'json' }
import caAsking from './locales/ca/asking.json' with { type: 'json' }
import caBackoffice from './locales/ca/backoffice.json' with { type: 'json' }
import caCommon from './locales/ca/common.json' with { type: 'json' }
import caCompanies from './locales/ca/companies.json' with { type: 'json' }
import caCreation from './locales/ca/creation.json' with { type: 'json' }
import caHistory from './locales/ca/history.json' with { type: 'json' }
import caInvite from './locales/ca/invite.json' with { type: 'json' }
import caLimits from './locales/ca/limits.json' with { type: 'json' }
import caLists from './locales/ca/lists.json' with { type: 'json' }
import caRoles from './locales/ca/roles.json' with { type: 'json' }
import caSettings from './locales/ca/settings.json' with { type: 'json' }
import caSteps from './locales/ca/steps.json' with { type: 'json' }
import caStructure from './locales/ca/structure.json' with { type: 'json' }
import caTeam from './locales/ca/team.json' with { type: 'json' }
import enAccess from './locales/en/access.json' with { type: 'json' }
import enAccount from './locales/en/account.json' with { type: 'json' }
import enApi from './locales/en/api.json' with { type: 'json' }
import enAsking from './locales/en/asking.json' with { type: 'json' }
import enBackoffice from './locales/en/backoffice.json' with { type: 'json' }
import enCommon from './locales/en/common.json' with { type: 'json' }
import enCompanies from './locales/en/companies.json' with { type: 'json' }
import enCreation from './locales/en/creation.json' with { type: 'json' }
import enHistory from './locales/en/history.json' with { type: 'json' }
import enInvite from './locales/en/invite.json' with { type: 'json' }
import enLimits from './locales/en/limits.json' with { type: 'json' }
import enLists from './locales/en/lists.json' with { type: 'json' }
import enRoles from './locales/en/roles.json' with { type: 'json' }
import enSettings from './locales/en/settings.json' with { type: 'json' }
import enSteps from './locales/en/steps.json' with { type: 'json' }
import enStructure from './locales/en/structure.json' with { type: 'json' }
import enTeam from './locales/en/team.json' with { type: 'json' }
import esAccess from './locales/es/access.json' with { type: 'json' }
import esAccount from './locales/es/account.json' with { type: 'json' }
import esApi from './locales/es/api.json' with { type: 'json' }
import esAsking from './locales/es/asking.json' with { type: 'json' }
import esBackoffice from './locales/es/backoffice.json' with { type: 'json' }
import esCommon from './locales/es/common.json' with { type: 'json' }
import esCompanies from './locales/es/companies.json' with { type: 'json' }
import esCreation from './locales/es/creation.json' with { type: 'json' }
import esHistory from './locales/es/history.json' with { type: 'json' }
import esInvite from './locales/es/invite.json' with { type: 'json' }
import esLimits from './locales/es/limits.json' with { type: 'json' }
import esLists from './locales/es/lists.json' with { type: 'json' }
import esRoles from './locales/es/roles.json' with { type: 'json' }
import esSettings from './locales/es/settings.json' with { type: 'json' }
import esSteps from './locales/es/steps.json' with { type: 'json' }
import esStructure from './locales/es/structure.json' with { type: 'json' }
import esTeam from './locales/es/team.json' with { type: 'json' }

// One i18next namespace per domain, plus common; keys inside follow screen.element.
// locales/_context/ is for translators only and never loaded.
export const resources = {
  en: {
    access: enAccess,
    account: enAccount,
    api: enApi,
    asking: enAsking,
    backoffice: enBackoffice,
    common: enCommon,
    companies: enCompanies,
    creation: enCreation,
    history: enHistory,
    invite: enInvite,
    limits: enLimits,
    lists: enLists,
    roles: enRoles,
    settings: enSettings,
    steps: enSteps,
    structure: enStructure,
    team: enTeam,
  },
  es: {
    access: esAccess,
    account: esAccount,
    api: esApi,
    asking: esAsking,
    backoffice: esBackoffice,
    common: esCommon,
    companies: esCompanies,
    creation: esCreation,
    history: esHistory,
    invite: esInvite,
    limits: esLimits,
    lists: esLists,
    roles: esRoles,
    settings: esSettings,
    steps: esSteps,
    structure: esStructure,
    team: esTeam,
  },
  ca: {
    access: caAccess,
    account: caAccount,
    api: caApi,
    asking: caAsking,
    backoffice: caBackoffice,
    common: caCommon,
    companies: caCompanies,
    creation: caCreation,
    history: caHistory,
    invite: caInvite,
    limits: caLimits,
    lists: caLists,
    roles: caRoles,
    settings: caSettings,
    steps: caSteps,
    structure: caStructure,
    team: caTeam,
  },
} satisfies Record<Language, unknown>
