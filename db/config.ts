const PLACEHOLDER = /\[YOUR-PASSWORD\]|<YOUR-PASSWORD>/i

export function resolveDatabaseUrl(env: NodeJS.ProcessEnv = process.env): string {
  const raw = (env.ATLAS_DB_URL ?? env.DATABASE_URL)?.trim()
  if (!raw) throw new Error('ATLAS_DB_URL or DATABASE_URL is required')
  if (PLACEHOLDER.test(raw)) {
    throw new Error('Replace [YOUR-PASSWORD] in the Supabase connection string with your database password')
  }

  let url: URL
  try {
    url = new URL(raw)
  } catch {
    throw new Error('ATLAS_DB_URL or DATABASE_URL is not a valid PostgreSQL connection URL')
  }
  if (url.protocol !== 'postgres:' && url.protocol !== 'postgresql:') {
    throw new Error('ATLAS_DB_URL or DATABASE_URL must start with postgres:// or postgresql://')
  }

  const host = url.hostname.toLowerCase()
  const isSupabase = host.endsWith('.supabase.co') || host.endsWith('.supabase.com')
  if (isSupabase) {
    const sslmode = url.searchParams.get('sslmode')
    if (!sslmode || sslmode === 'require' || sslmode === 'prefer') {
      // Supabase's database certificate chains to a project root CA that Node does not trust by default.
      // pg 8.23 treats sslmode=require as verify-full, so use no-verify unless a CA was supplied.
      url.searchParams.set('sslmode', url.searchParams.has('sslrootcert') ? 'verify-full' : 'no-verify')
    }
  }

  return url.toString()
}
