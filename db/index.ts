import { drizzle } from 'drizzle-orm/node-postgres'
import { resolveDatabaseUrl } from './config.js'
import * as schema from './schema.js'

export const db = drizzle(resolveDatabaseUrl(), { schema })
