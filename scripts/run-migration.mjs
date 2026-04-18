#!/usr/bin/env node
/**
 * Ejecuta un archivo SQL contra la DB de Supabase.
 * Uso: node --env-file=.env.local scripts/run-migration.mjs <archivo.sql>
 *
 * Requiere SUPABASE_DB_URL en .env.local
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import pg from 'pg'

const file = process.argv[2]
if (!file) {
  console.error('Uso: node --env-file=.env.local scripts/run-migration.mjs <archivo.sql>')
  process.exit(1)
}
if (!process.env.SUPABASE_DB_URL) {
  console.error('Falta SUPABASE_DB_URL en .env.local')
  process.exit(1)
}

const sql = readFileSync(resolve(file), 'utf8')
const client = new pg.Client({ connectionString: process.env.SUPABASE_DB_URL, ssl: { rejectUnauthorized: false } })

try {
  await client.connect()
  console.log(`→ Ejecutando ${file}...`)
  await client.query(sql)
  console.log('✓ Migración aplicada')
} catch (e) {
  console.error('✗ Error:', e.message)
  process.exit(1)
} finally {
  await client.end()
}
