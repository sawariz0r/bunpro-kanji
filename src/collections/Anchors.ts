import type { CollectionConfig } from 'payload'

import { authenticated } from './access'

export const Anchors: CollectionConfig = {
  slug: 'anchors',
  admin: {
    group: 'Content',
    useAsTitle: 'kanjiChar',
    defaultColumns: ['kanjiChar', 'kanji', 'vocab', 'readingInWord', 'source'],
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
      index: true,
    },
    {
      name: 'kanjiChar',
      type: 'text',
      index: true,
      admin: { description: 'Denormalized kanji char for fast grouping.' },
    },
    {
      name: 'vocab',
      type: 'relationship',
      relationTo: 'vocab',
      required: true,
      index: true,
    },
    { name: 'readingInWord', type: 'text' },
    {
      name: 'source',
      type: 'select',
      options: [
        { label: 'jmdict', value: 'jmdict' },
        { label: 'bunpro', value: 'bunpro' },
        { label: 'none', value: 'none' },
      ],
      defaultValue: 'none',
    },
  ],
}
