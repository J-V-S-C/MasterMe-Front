import type { Metadata } from 'next'
import { redirect } from 'next/navigation'

export const metadata: Metadata = { title: 'Revisar' }

export default function PracticeRedirectPage() {
  redirect('/review')
}
