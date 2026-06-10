import { SRS_BUCKETS, SRS_STAGE_LABELS } from '@/config'
import { cn } from './primitives'

/** Coarse stage buckets incl. Unlearned (stage 0), with a hue per bucket. */
const BUCKET_HUES: Record<string, string> = {
  unlearned: 'var(--color-faint)',
  apprentice: 'var(--color-meaning)',
  guru: 'var(--color-srs-expert)',
  master: 'var(--color-srs-seasoned)',
  enlightened: 'var(--color-reading)',
  burned: 'var(--color-srs-master)',
}

export const STAGE_BUCKETS: { key: string; label: string; stages: number[]; hue: string }[] = [
  { key: 'unlearned', label: 'Unlearned', stages: [0] },
  ...SRS_BUCKETS,
].map((b) => ({ ...b, hue: BUCKET_HUES[b.key] ?? 'var(--color-faint)' }))

export function bucketForStage(stage: number) {
  return STAGE_BUCKETS.find((b) => b.stages.includes(stage)) ?? STAGE_BUCKETS[0]
}

export function stageName(stage: number): string {
  return SRS_STAGE_LABELS[stage] ?? `Stage ${stage}`
}

/**
 * Stage pill, color-coded by bucket (same visual language as SrsBadge).
 * `detail` shows the full stage name ("Guru I") instead of the bucket label.
 */
export function StageBadge({
  stage,
  detail = false,
  className,
}: {
  stage: number
  detail?: boolean
  className?: string
}) {
  const bucket = bucketForStage(stage)
  const hue = bucket.hue
  const strong = stage >= 7
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[0.7rem] font-semibold uppercase tracking-wide',
        className,
      )}
      style={{
        color: hue,
        background: `color-mix(in oklab, ${hue} ${strong ? 16 : 11}%, transparent)`,
        border: `1px solid color-mix(in oklab, ${hue} ${strong ? 45 : 30}%, transparent)`,
      }}
    >
      <span aria-hidden className="h-1.5 w-1.5 rounded-full" style={{ background: hue }} />
      {detail ? stageName(stage) : bucket.label}
    </span>
  )
}
