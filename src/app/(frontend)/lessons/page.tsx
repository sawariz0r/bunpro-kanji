import { ButtonLink } from '../_ui/primitives'
import { LessonSession } from '../_ui/LessonSession'
import { getLessonBatch } from '../study/actions'

export const metadata = { title: 'Lessons · Ashiba' }
export const dynamic = 'force-dynamic'

export default async function LessonsPage() {
  const items = await getLessonBatch()

  if (items.length === 0) {
    return (
      <div className="anim-rise mx-auto max-w-lg py-16 text-center">
        <span className="font-kanji mb-6 block text-[clamp(4rem,16vw,7rem)] leading-none text-[var(--color-faint)]">
          満
        </span>
        <h1 className="text-2xl font-semibold tracking-tight">No lessons right now</h1>
        <p className="mt-3 text-[var(--color-muted)]">
          You&apos;re either caught up on new kanji or you&apos;ve hit today&apos;s lesson cap.
          Lessons unlock in batches and pace out daily, so the queue stays calm — come back
          tomorrow, or keep your reviews sharp in the meantime.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <ButtonLink href="/reviews" variant="primary">
            Go to Reviews
          </ButtonLink>
          <ButtonLink href="/">Dashboard</ButtonLink>
        </div>
      </div>
    )
  }

  return <LessonSession items={items} />
}
