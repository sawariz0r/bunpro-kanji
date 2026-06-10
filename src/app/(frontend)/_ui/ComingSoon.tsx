import { ButtonLink } from './primitives'

export function ComingSoon({
  title,
  glyph,
  blurb,
}: {
  title: string
  glyph: string
  blurb: string
}) {
  return (
    <div className="anim-rise mx-auto max-w-lg py-20 text-center">
      <span className="font-kanji mb-6 block text-[clamp(4rem,16vw,7rem)] leading-none text-[var(--color-faint)]">
        {glyph}
      </span>
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-3 text-[var(--color-muted)]">{blurb}</p>
      <p className="mt-2 text-xs uppercase tracking-wider text-[var(--color-faint)]">Coming soon</p>
      <div className="mt-8">
        <ButtonLink href="/">Back to dashboard</ButtonLink>
      </div>
    </div>
  )
}
