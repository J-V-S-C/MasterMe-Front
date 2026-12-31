import type { Metadata } from 'next'
import { redirect } from 'next/navigation'

export const metadata: Metadata = { title: 'Ler' }

export default async function KnowledgeMapPage({ searchParams }: { searchParams: Promise<{ material?: string }> }) {
  const { material } = await searchParams
  redirect(`/study${material ? `?material=${encodeURIComponent(material)}` : ''}`)
}
