import { createContext } from 'react'

// The sidebar, the rail and the side menu render the same slots; each tells its pieces how to show.
export type Place = { rail: boolean; onNavigate?: () => void }

export const PlaceContext = createContext<Place>({ rail: false })
