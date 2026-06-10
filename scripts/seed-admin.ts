/**
 * Create the single admin user from ADMIN_EMAIL / ADMIN_PASSWORD if it doesn't
 * exist yet. Idempotent. Usage: `pnpm seed:admin`.
 */
import 'dotenv/config'

import { getPayload } from 'payload'
import config from '@/payload.config'

async function main() {
  const email = process.env.ADMIN_EMAIL
  const password = process.env.ADMIN_PASSWORD
  if (!email || !password) {
    throw new Error('ADMIN_EMAIL and ADMIN_PASSWORD must be set in .env')
  }

  const payload = await getPayload({ config })
  const existing = await payload.find({
    collection: 'users',
    where: { email: { equals: email } },
    limit: 1,
  })

  if (existing.totalDocs > 0) {
    console.log('Admin user already exists:', email)
    return
  }

  await payload.create({ collection: 'users', data: { email, password } })
  console.log('Created admin user:', email)
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('seed-admin failed:', err)
    process.exit(1)
  })
