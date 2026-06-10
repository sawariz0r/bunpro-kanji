import type { CollectionConfig } from 'payload'

import { authenticated } from './access'

export const SyncRuns: CollectionConfig = {
  slug: 'syncRuns',
  admin: {
    group: 'Study',
    useAsTitle: 'startedAt',
    defaultColumns: ['startedAt', 'finishedAt', 'status', 'trigger'],
  },
  access: {
    read: authenticated,
    create: authenticated,
    update: authenticated,
    delete: authenticated,
  },
  fields: [
    { name: 'startedAt', type: 'date', index: true },
    { name: 'finishedAt', type: 'date' },
    {
      name: 'status',
      type: 'select',
      options: [
        { label: 'running', value: 'running' },
        { label: 'success', value: 'success' },
        { label: 'error', value: 'error' },
      ],
      defaultValue: 'running',
      index: true,
    },
    {
      name: 'counts',
      type: 'json',
      admin: { description: 'Free-form: vocab, kanji, anchors, newCards, patched, etc.' },
    },
    { name: 'error', type: 'textarea' },
    {
      name: 'trigger',
      type: 'select',
      options: [
        { label: 'cron', value: 'cron' },
        { label: 'manual', value: 'manual' },
        { label: 'seed', value: 'seed' },
      ],
    },
  ],
}
