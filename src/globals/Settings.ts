import type { GlobalConfig } from 'payload'

import { LESSONS } from '@/config'
import { authenticated } from '@/collections/access'

/**
 * User-tunable study preferences (SPEC §8 M3-03). The `src/config` constants
 * remain the source of truth for *defaults*; this global only stores explicit
 * overrides. Single-user app, so reads/writes require the authenticated admin.
 */
export const Settings: GlobalConfig = {
  slug: 'settings',
  admin: { group: 'Study' },
  access: {
    read: authenticated,
    update: authenticated,
  },
  fields: [
    {
      name: 'lessonBatchSize',
      type: 'number',
      defaultValue: LESSONS.batchSize,
      min: 1,
      required: true,
      admin: { description: 'New kanji taught per lesson session.' },
    },
    {
      name: 'dailyLessonCap',
      type: 'number',
      defaultValue: LESSONS.dailyCap,
      min: 1,
      required: true,
      admin: { description: 'Maximum new kanji that may be learned in a single (UTC) day.' },
    },
    {
      name: 'treatBunproKnownAsLearned',
      type: 'checkbox',
      defaultValue: true,
      admin: { description: 'Seed kanji Bunpro reports as known at a higher prior stage.' },
    },
  ],
}
