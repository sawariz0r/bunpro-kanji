import React from 'react'

import { requireUser } from '@/lib/auth'
import { AppShell } from './_ui/AppShell'
import './globals.css'

export const metadata = {
  description: 'A Bunpro-powered kanji SRS.',
  title: 'Ashiba',
}

export default async function RootLayout(props: { children: React.ReactNode }) {
  const { children } = props
  // Auth gate for every (frontend) route. Redirects to /admin/login when logged out.
  await requireUser()

  return (
    <html lang="en">
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  )
}
