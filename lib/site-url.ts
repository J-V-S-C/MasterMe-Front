export function getSiteUrl(): string {
  const raw =
    process.env.NEXT_PUBLIC_SITE_URL ??
    process.env.PUBLIC_APP_URL ??
    process.env.APP_ORIGIN ??
    (process.env.NODE_ENV === 'production'
      ? 'https://masterme-frontend.joaovictorcortabitart.workers.dev'
      : 'http://localhost:3002')
  return raw.replace(/\/+$/, '')
}
