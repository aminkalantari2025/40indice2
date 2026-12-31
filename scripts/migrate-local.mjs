import { Client } from 'pg'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const rawUrl = (process.env.ATLAS_DB_URL ?? process.env.DATABASE_URL)?.trim()
if (!rawUrl) throw new Error('Set ATLAS_DB_URL or DATABASE_URL before running migrations')
if (/\[YOUR-PASSWORD\]|<YOUR-PASSWORD>/i.test(rawUrl)) {
  throw new Error('Replace [YOUR-PASSWORD] in the Supabase connection string with your database password')
}

let url
try {
  url = new URL(rawUrl)
} catch {
  throw new Error('ATLAS_DB_URL or DATABASE_URL is not a valid PostgreSQL connection URL')
}
if (url.protocol !== 'postgres:' && url.protocol !== 'postgresql:') {
  throw new Error('ATLAS_DB_URL or DATABASE_URL must start with postgres:// or postgresql://')
}
const host = url.hostname.toLowerCase()
const isSupabase = host.endsWith('.supabase.co') || host.endsWith('.supabase.com')
if (isSupabase && url.port === '6543') {
  throw new Error(
    'Supabase transaction pooler (port 6543) cannot run migrations. Use the Session pooler (port 5432) or direct connection string.',
  )
}
if (isSupabase) {
  const sslmode = url.searchParams.get('sslmode')
  if (!sslmode || sslmode === 'require' || sslmode === 'prefer') {
    // Supabase's database certificate chains to a project root CA that Node does not trust by default.
    // pg 8.23 treats sslmode=require as verify-full, so use no-verify unless a CA was supplied.
    url.searchParams.set('sslmode', url.searchParams.has('sslrootcert') ? 'verify-full' : 'no-verify')
  }
}
const connectionString = url.toString()

const migrationsDir = path.join(root, 'db/migrations')
const files = fs
  .readdirSync(migrationsDir)
  .flatMap(entry => {
    if (entry.endsWith('.sql')) return [entry]
    return fs.existsSync(path.join(migrationsDir, entry, 'migration.sql')) ? [`${entry}/migration.sql`] : []
  })
  .sort()
const client = new Client({ connectionString, connectionTimeoutMillis: 15000 })
await client.connect()
try {
  await client.query('CREATE TABLE IF NOT EXISTS atlas_migrations (filename text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())')
  for (const filename of files) {
    const applied = await client.query('SELECT 1 FROM atlas_migrations WHERE filename = $1', [filename])
    if (applied.rowCount) continue
    await client.query('BEGIN')
    try {
      await client.query(fs.readFileSync(path.join(migrationsDir, filename), 'utf8'))
      await client.query('INSERT INTO atlas_migrations (filename) VALUES ($1)', [filename])
      await client.query('COMMIT')
      console.log(`Applied ${filename}`)
    } catch (error) {
      await client.query('ROLLBACK')
      throw new Error(`${filename}: ${error.message}`)
    }
  }
} finally {
  await client.end()
}
