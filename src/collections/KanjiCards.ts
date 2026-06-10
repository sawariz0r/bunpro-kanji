import type { CollectionConfig } from 'payload'

import { authenticated } from './access'

export const KanjiCards: CollectionConfig = {
  slug: 'kanjiCards',
  admin: {
    group: 'Study',
    useAsTitle: 'kanjiChar',
    defaultColumns: ['kanjiChar', 'stage', 'nextReviewAt', 'calibrated', 'seedStage'],
  },
  access: {
    read: authenticated,
    create: authenticated,
    update: authenticated,
    delete: authenticated,
  },
  fields: [
    {
      name: 'kanji',
      type: 'relationship',
      relationTo: 'kanji',
      required: true,
      unique: true,
      index: true,
      admin: { description: 'One card per kanji.' },
    },
    {
      name: 'kanjiChar',
      type: 'text',
      index: true,
      admin: { description: 'Denormalized kanji char.' },
    },
    { name: 'stage', type: 'number', defaultValue: 0, index: true, admin: { description: '0..9' } },
    { name: 'nextReviewAt', type: 'date', index: true },
    { name: 'calibrated', type: 'checkbox', defaultValue: false },
    { name: 'seedStage', type: 'number', defaultValue: 0 },
    { name: 'unlockedAt', type: 'date' },
    {
      name: 'stats',
      type: 'group',
      fields: [
        { name: 'correct', type: 'number', defaultValue: 0 },
        { name: 'incorrect', type: 'number', defaultValue: 0 },
        { name: 'streak', type: 'number', defaultValue: 0 },
        {
          name: 'perTask',
          type: 'group',
          fields: [
            {
              name: 'meaning',
              type: 'group',
              fields: [
                { name: 'correct', type: 'number', defaultValue: 0 },
                { name: 'incorrect', type: 'number', defaultValue: 0 },
              ],
            },
            {
              name: 'reading',
              type: 'group',
              fields: [
                { name: 'correct', type: 'number', defaultValue: 0 },
                { name: 'incorrect', type: 'number', defaultValue: 0 },
              ],
            },
          ],
        },
      ],
    },
  ],
}
