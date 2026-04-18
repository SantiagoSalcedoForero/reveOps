#!/usr/bin/env node
/**
 * Generate a new API key for the public lead endpoint.
 * Usage: node scripts/generate-api-key.mjs "Verifty Website"
 */

import { createClient } from '@supabase/supabase-js'
import { createHash, randomBytes } from 'crypto'
import fs from 'fs'

const env = fs.readFileSync('.env.local', 'utf8')
const url = env.match(/NEXT_PUBLIC_SUPABASE_URL=(.*)/)?.[1]?.trim()
const key = env.match(/SUPABASE_SERVICE_ROLE_KEY=(.*)/)?.[1]?.trim()

const name = process.argv[2] ?? 'Website'

const supabase = createClient(url, key)

// Generate a random 32-byte key
const apiKey = randomBytes(32).toString('hex')
const keyHash = createHash('sha256').update(apiKey).digest('hex')

const { data, error } = await supabase.from('api_keys').insert({
  name,
  key_hash: keyHash,
  scopes: ['leads:create'],
  is_active: true,
}).select('id, name, scopes').single()

if (error) {
  console.error('Error:', error.message)
  process.exit(1)
}

console.log('\n✅ API key created successfully\n')
console.log('Name:    ', data.name)
console.log('ID:      ', data.id)
console.log('Scopes:  ', data.scopes.join(', '))
console.log('\n🔑 Use this key (save it now, won\'t be shown again):\n')
console.log('  ', apiKey)
console.log('\nAdd to your website .env.local as:')
console.log('  CRM_LEAD_API_KEY=' + apiKey)
console.log('  CRM_LEAD_API_URL=https://crm.verifty.com/api/public/lead\n')
