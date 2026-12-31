import { createFileRoute } from '@tanstack/react-router'
import { Dashboard } from '../components/Dashboard'

export const Route = createFileRoute('/atlas')({
  validateSearch: (search: Record<string, unknown>): { city?: string } => {
    const result: { city?: string } = {}
    if (typeof search.city === 'string' && /^[\w-]{1,40}$/.test(search.city)) result.city = search.city
    return result
  },
  component: AtlasRoute,
})

function AtlasRoute() {
  const { city } = Route.useSearch()
  return <Dashboard initialCityId={city} />
}
