import Link from 'next/link'
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react'

import { srsGroupOrdinal } from '@/lib/study/labels'

/* ---------------------------------------------------------------- cn */

export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ')
}

/* ------------------------------------------------------------- Button */

type Variant = 'primary' | 'ghost' | 'quiet'

const BUTTON_BASE =
  'inline-flex items-center justify-center gap-2 rounded-lg font-medium ' +
  'transition-[background,border,color,transform] duration-150 ease-out ' +
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] ' +
  'focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-bg)] ' +
  'active:translate-y-px disabled:opacity-40 disabled:pointer-events-none'

const BUTTON_VARIANT: Record<Variant, string> = {
  primary:
    'bg-[var(--color-accent)] text-[#0b0b0f] hover:brightness-110 shadow-[0_1px_0_rgba(255,255,255,0.15)_inset]',
  ghost:
    'border border-[var(--color-border-bright)] text-[var(--color-fg)] hover:bg-[var(--color-surface-2)] hover:border-[var(--color-faint)]',
  quiet: 'text-[var(--color-muted)] hover:text-[var(--color-fg)] hover:bg-[var(--color-surface-2)]',
}

const SIZES = {
  md: 'h-11 px-5 text-[0.95rem]',
  lg: 'h-14 px-7 text-base',
} as const

type ButtonProps = {
  variant?: Variant
  size?: keyof typeof SIZES
}

export function Button({
  variant = 'ghost',
  size = 'md',
  className,
  ...rest
}: ButtonProps & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button className={cn(BUTTON_BASE, BUTTON_VARIANT[variant], SIZES[size], className)} {...rest} />
  )
}

export function ButtonLink({
  variant = 'ghost',
  size = 'md',
  className,
  ...rest
}: ButtonProps & AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  return (
    <Link
      className={cn(BUTTON_BASE, BUTTON_VARIANT[variant], SIZES[size], className)}
      {...rest}
      href={rest.href}
    />
  )
}

/* --------------------------------------------------------------- Card */

export function Card({
  className,
  children,
}: {
  className?: string
  children: ReactNode
}) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)]',
        className,
      )}
    >
      {children}
    </div>
  )
}

/* ----------------------------------------------------------- SrsBadge */

const SRS_HUE: Record<string, string> = {
  beginner: 'var(--color-srs-beginner)',
  adept: 'var(--color-srs-adept)',
  seasoned: 'var(--color-srs-seasoned)',
  expert: 'var(--color-srs-expert)',
  master: 'var(--color-srs-master)',
}

export function SrsBadge({
  group,
  label,
  className,
}: {
  group: string
  label: string
  className?: string
}) {
  if (!label) return null
  const hue = SRS_HUE[group] ?? 'var(--color-faint)'
  // Visual weight scales with ordinal: master glows, beginner is muted.
  const ord = srsGroupOrdinal(group)
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[0.7rem] font-semibold uppercase tracking-wide',
        className,
      )}
      style={{
        color: hue,
        background: `color-mix(in oklab, ${hue} ${ord >= 4 ? 16 : 11}%, transparent)`,
        border: `1px solid color-mix(in oklab, ${hue} ${ord >= 4 ? 45 : 30}%, transparent)`,
      }}
    >
      <span aria-hidden className="h-1.5 w-1.5 rounded-full" style={{ background: hue }} />
      {label}
    </span>
  )
}

/* --------------------------------------------------------- KanjiGlyph */

/**
 * The hero glyph. `size` is a fluid clamp keyword. When `highlight` chars are
 * present inside `word` rendering, use `KanjiInWord` instead.
 */
export function KanjiGlyph({
  char,
  size = 'hero',
  accent,
  className,
}: {
  char: string
  size?: 'hero' | 'lg' | 'md'
  accent?: string
  className?: string
}) {
  const sizes = {
    hero: 'text-[clamp(7rem,26vw,12rem)] leading-none',
    lg: 'text-[clamp(3rem,12vw,5rem)] leading-none',
    md: 'text-[2.4rem] leading-none',
  } as const
  return (
    <span
      className={cn('font-kanji block select-none', sizes[size], className)}
      style={accent ? { color: accent } : undefined}
    >
      {char}
    </span>
  )
}

/**
 * Render `word` with each occurrence of `target` kanji highlighted in the given
 * accent. Used for reading prompts and the reveal panel (no furigana here).
 */
export function KanjiInWord({
  word,
  target,
  accent = 'var(--color-reading)',
  className,
}: {
  word: string
  target: string
  accent?: string
  className?: string
}) {
  const chars = Array.from(word)
  return (
    <span className={cn('font-kanji', className)}>
      {chars.map((ch, i) =>
        ch === target ? (
          <span key={i} style={{ color: accent }}>
            {ch}
          </span>
        ) : (
          <span key={i}>{ch}</span>
        ),
      )}
    </span>
  )
}
