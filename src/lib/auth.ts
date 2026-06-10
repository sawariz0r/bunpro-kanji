import { headers as getHeaders } from 'next/headers'
import { redirect } from 'next/navigation'
import { getPayload } from 'payload'

import config from '@/payload.config'
import type { User } from '@/payload-types'

/**
 * Server helper: resolve the current Payload user from the request cookie.
 * Redirects to the shared admin login when nobody is authenticated.
 *
 * Used as an auth gate on every `(frontend)` page. Payload's built-in
 * `/admin/login` sets the cookie this reads.
 */
export async function requireUser(): Promise<User> {
  const payload = await getPayload({ config })
  const { user } = await payload.auth({ headers: await getHeaders() })
  if (!user) redirect('/admin/login')
  return user as User
}
