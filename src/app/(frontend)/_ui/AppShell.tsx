'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { ReactNode } from 'react'

import { cn } from './primitives'

const NAV = [
  { href: '/', label: 'Dashboard' },
  { href: '/lessons', label: 'Lessons' },
  { href: '/reviews', label: 'Reviews' },
  { href: '/placement', label: 'Placement' },
  { href: '/browse', label: 'Browse' },
  { href: '/settings', label: 'Settings' },
] as const

function isActive(pathname: string, href: string): boolean {
  if (href === '/') return pathname === '/'
  return pathname === href || pathname.startsWith(href + '/')
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? '/'

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 border-b border-[var(--color-border)] bg-[color-mix(in_oklab,var(--color-bg)_88%,transparent)] backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-5xl items-center gap-1 px-4 sm:px-6">
          <Link
            href="/"
            className="mr-3 flex shrink-0 items-center gap-2 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)]"
          >
            <span className="font-kanji text-xl text-[var(--color-meaning)]" aria-hidden>
              足
            </span>
            <span className="text-sm font-semibold tracking-tight">Ashiba</span>
          </Link>

          <nav
            aria-label="Primary"
            className="-mx-1 flex flex-1 items-center gap-0.5 overflow-x-auto px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {NAV.map((item) => {
              const active = isActive(pathname, item.href)
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'relative shrink-0 rounded-md px-3 py-1.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)]',
                    active
                      ? 'text-[var(--color-fg)]'
                      : 'text-[var(--color-muted)] hover:text-[var(--color-fg)]',
                  )}
                >
                  {item.label}
                  {active && (
                    <span
                      aria-hidden
                      className="absolute inset-x-2.5 -bottom-[1px] h-[2px] rounded-full bg-[var(--color-accent)]"
                    />
                  )}
                </Link>
              )
            })}
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl px-4 pb-24 pt-8 sm:px-6">{children}</main>
    </div>
  )
}
