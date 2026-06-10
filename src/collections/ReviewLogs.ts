import type { CollectionConfig } from 'payload'

import { authenticated } from './access'

export const ReviewLogs: CollectionConfig = {
  slug: 'reviewLogs',
  admin: {
    group: 'Study',
    useAsTitle: 'kanjiChar',
    defaultColumns: ['kanjiChar', 'task', 'correct', 'stageBefore', 'stageAfter', 'at'],
  },
  access: {
    read: authenticated,
    create: authenticated,
    update: authenticated,
    delete: authenticated,
  },
  fields: [
    {
      name: 'card',
      type: 'relationship',
      relationTo: 'kanjiCards',
      required: true,
      index: true,
    },
    {
      name: 'kanjiChar',
      type: 'text',
      index: true,
      admin: { description: 'Denormalized kanji char.' },
    },
    {
      name: 'task',
      type: 'select',
      options: [
        { label: 'meaning', value: 'meaning' },
        { label: 'reading', value: 'reading' },
        { label: 'contrast', value: 'contrast' },
      ],
    },
    { name: 'anchorWord', type: 'text', admin: { description: 'Which word was shown.' } },
    { name: 'answer', type: 'text' },
    { name: 'correct', type: 'checkbox' },
    { name: 'stageBefore', type: 'number' },
    { name: 'stageAfter', type: 'number' },
    { name: 'at', type: 'date', index: true },
  ],
}
