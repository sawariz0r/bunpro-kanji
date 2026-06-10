/**
 * Bunpro SRS-group display labels (STUDY.md AnchorView.srsLabel).
 *
 * Maps the lowercase `Vocab.srsGroup` values to title-case labels used in the
 * reveal panel. Pure + client-safe.
 */

import { SRS_GROUP_ORDINAL, type SrsGroup } from '@/config'

const SRS_GROUP_LABELS: Record<SrsGroup, string> = {
  beginner: 'Beginner',
  adept: 'Adept',
  seasoned: 'Seasoned',
  expert: 'Expert',
  master: 'Master',
}

/** Title-case label for a Bunpro SRS group; '' for an unknown/null group. */
export function srsGroupLabel(group: string | null | undefined): string {
  if (!group) return ''
  return SRS_GROUP_LABELS[group as SrsGroup] ?? ''
}

/** Numeric ordinal (beginner=1 … master=5) for sorting; 0 for unknown/null. */
export function srsGroupOrdinal(group: string | null | undefined): number {
  if (!group) return 0
  return SRS_GROUP_ORDINAL[group as SrsGroup] ?? 0
}
