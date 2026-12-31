import { createFileRoute } from '@tanstack/react-router'
import { SarzaminWorkspace } from '../components/SarzaminWorkspace'

export const Route = createFileRoute('/workspace')({
  component: SarzaminWorkspace,
})
