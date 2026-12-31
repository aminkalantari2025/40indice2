import { createFileRoute } from '@tanstack/react-router'
import { Dashboard } from '../components/Dashboard'
import { cleanCityId } from '../lib/cityId'

export const Route = createFileRoute('/atlas')({
  validateSearch: (search: Record<string, unknown>): { city?: string } => {
    const result: { city?: string } = {}
    if (typeof search.city === 'string') {
      const city = cleanCityId(search.city)
      if (/^[\w-]{1,40}$/.test(city)) result.city = city
    }
    return result
  },
  component: AtlasRoute,
})

function AtlasRoute() {
  const { city } = Route.useSearch()
  return <Dashboard initialCityId={city} />
}
