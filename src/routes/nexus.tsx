import { createFileRoute } from '@tanstack/react-router'
import { NexusPage } from '../components/NexusPage'

export const Route = createFileRoute('/nexus')({
  validateSearch: (search: Record<string, unknown>): { tab?: number } => {
    const result: { tab?: number } = {}
    const tab = Number(search.tab)
    if (Number.isInteger(tab) && tab >= 0) result.tab = tab
    return result
  },
  component: NexusRoute,
})

function NexusRoute() {
  const { tab } = Route.useSearch()
  return <NexusPage initialTab={tab} />
}
