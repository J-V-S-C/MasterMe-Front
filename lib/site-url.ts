export function getSiteUrl(): string {
  const raw =
    process.env.NEXT_PUBLIC_SITE_URL ??
    process.env.APP_ORIGIN ??
    'http://localhost:3002'
  return raw.replace(/\/+$/, '')
}
