import { ButtonLink } from '../_ui/primitives'
import { StudySession } from '../_ui/StudySession'
import { getReviewQueue } from '../study/actions'

export const metadata = { title: 'Reviews · Ashiba' }
export const dynamic = 'force-dynamic'

export default async function ReviewsPage() {
  const items = await getReviewQueue()

  if (items.length === 0) {
    return (
      <div className="anim-rise mx-auto max-w-lg py-16 text-center">
        <span className="font-kanji mb-6 block text-[clamp(4rem,16vw,7rem)] leading-none text-[var(--color-faint)]">
          空
        </span>
        <h1 className="text-2xl font-semibold tracking-tight">All caught up</h1>
        <p className="mt-3 text-[var(--color-muted)]">
          No reviews are due right now. New reviews unlock as your apprentice cards mature — check
          back later, or verify more kanji in Placement.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <ButtonLink href="/placement" variant="primary">
            Go to Placement
          </ButtonLink>
          <ButtonLink href="/">Dashboard</ButtonLink>
        </div>
      </div>
    )
  }

  return <StudySession items={items} mode="review" />
}
