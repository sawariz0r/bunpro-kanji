import type { CollectionConfig } from 'payload'

import { SRS_GROUPS } from '@/config'
import { authenticated } from './access'

export const Vocab: CollectionConfig = {
  slug: 'vocab',
  admin: {
    group: 'Content',
    useAsTitle: 'word',
    defaultColumns: ['word', 'kana', 'srsGroup', 'jlpt', 'nextReview', 'stale'],
  },
  access: {
    read: authenticated,
    create: authenticated,
    update: authenticated,
    delete: authenticated,
  },
  fields: [
    {
      name: 'bunproReviewableId',
      type: 'number',
      required: true,
      unique: true,
      index: true,
      admin: { description: 'Bunpro reviewable_id (int) — the join key.' },
    },
    { name: 'word', type: 'text', required: true },
    { name: 'kana', type: 'text' },
    { name: 'meaning', type: 'text' },
    { name: 'jlpt', type: 'text', admin: { description: 'e.g. "N5"' } },
    {
      name: 'srsGroup',
      type: 'select',
      options: SRS_GROUPS.map((value) => ({ label: value, value })),
    },
    { name: 'streak', type: 'number' },
    {
      name: 'accuracy',
      type: 'number',
      admin: { description: 'Nullable — null for barely-studied items.' },
    },
    { name: 'timesStudied', type: 'number' },
    { name: 'nextReview', type: 'date' },
    { name: 'lastSyncedAt', type: 'date' },
    { name: 'stale', type: 'checkbox', defaultValue: false },
    {
      name: 'staleSince',
      type: 'date',
      admin: { description: 'Set when the word leaves Bunpro (kept, flagged).' },
    },
    { name: 'slug', type: 'text', admin: { description: 'Bunpro vocab slug for the lazy detail fetch.' } },
    { name: 'furigana', type: 'text', admin: { description: 'Raw Bunpro furigana string when patched.' } },
  ],
}
