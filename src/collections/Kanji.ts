import type { CollectionConfig } from 'payload'

import { authenticated } from './access'

export const Kanji: CollectionConfig = {
  slug: 'kanji',
  admin: {
    group: 'Content',
    useAsTitle: 'char',
    defaultColumns: ['char', 'jlpt', 'support', 'avgWordSrs', 'bunproKnown', 'freqRank'],
  },
  access: {
    read: authenticated,
    create: authenticated,
    update: authenticated,
    delete: authenticated,
  },
  fields: [
    {
      name: 'char',
      type: 'text',
      required: true,
      unique: true,
      index: true,
    },
    { name: 'meanings', type: 'text', hasMany: true },
    { name: 'onyomi', type: 'text', hasMany: true },
    { name: 'kunyomi', type: 'text', hasMany: true },
    { name: 'jlpt', type: 'number' },
    { name: 'freqRank', type: 'number' },
    { name: 'strokeCount', type: 'number' },
    { name: 'grade', type: 'number' },
    {
      name: 'bunproKnown',
      type: 'checkbox',
      defaultValue: false,
      admin: { description: 'From the Bunpro user_furigana known-kanji signal.' },
    },
    // Derived at sync time (SPEC §5).
    {
      name: 'support',
      type: 'number',
      index: true,
      admin: { description: 'Derived: # of anchor words.' },
    },
    {
      name: 'avgWordSrs',
      type: 'number',
      admin: { description: 'Derived: beginner=1 … master=5.' },
    },
    {
      name: 'avgAccuracy',
      type: 'number',
      admin: { description: 'Derived (nullable): average accuracy ignoring nulls.' },
    },
  ],
}
