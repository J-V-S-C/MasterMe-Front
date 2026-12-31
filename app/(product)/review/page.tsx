import type { Metadata } from 'next'
import { PageShell } from '../../../components/shell/page-shell'
import { RetentionHub } from '../../../components/review/retention-hub'

export const metadata: Metadata = { title: 'Revisar' }

export default function ReviewPage() {
  return (
    <PageShell active="review">
      <main id="main-content" className="page-main" tabIndex={-1}>
        <RetentionHub />
      </main>
    </PageShell>
  )
}
