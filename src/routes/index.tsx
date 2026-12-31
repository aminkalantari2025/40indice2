import { createFileRoute } from '@tanstack/react-router'
import { SarzaminHome } from '../components/SarzaminHome'

export const Route = createFileRoute('/')({
  head: () => ({
    meta: [
      { title: 'سرزمین هوشمند من | دوقلوی دیجیتال سرزمین' },
      { name: 'description', content: 'دوقلوی دیجیتال سرزمین برای فهم جمعی، عاملیت و ساخت آینده: از یک نیاز محلی تا یک تصمیم ملی، در یک چرخه هوشمند.' },
    ],
  }),
  component: SarzaminHome,
})
