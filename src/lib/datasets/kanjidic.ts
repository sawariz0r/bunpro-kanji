/**
 * KANJIDIC2 importer (SPEC §6 "Open datasets", brief "Open datasets").
 *
 * Downloads the gzipped KANJIDIC2 XML from EDRDG, gunzips it, parses it with
 * fast-xml-parser, and builds a per-kanji lookup. The parsed result is cached to
 * disk under `data/cache/` (DECISIONS D-10) so subsequent loads skip the
 * download + parse entirely — idempotent and offline after the first fetch.
 *
 * Attribution: KANJIDIC2 is the property of the Electronic Dictionary Research
 * and Development Group (EDRDG) and is used under licence
 * (https://www.edrdg.org/edrdg/licence.html). See README for attribution.
 */

import { gunzipSync } from 'node:zlib'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import path from 'node:path'

import { XMLParser } from 'fast-xml-parser'

import { DATASETS } from '@/config'

export interface KanjidicEntry {
  char: string
  /** English meanings only (KANJIDIC2 entries with no `m_lang` attribute). */
  meanings: string[]
  /** On'yomi readings (`r_type="ja_on"`). */
  onyomi: string[]
  /** Kun'yomi readings (`r_type="ja_kun"`). */
  kunyomi: string[]
  /**
   * NOTE: KANJIDIC2's `<jlpt>` uses the OLD 1–4 JLPT scale (not the modern
   * N1–N5 scale). Stored verbatim; consumers must not confuse it with N-levels.
   */
  jlpt?: number
  freqRank?: number
  strokeCount?: number
  grade?: number
}

export type KanjidicMap = Map<string, KanjidicEntry>

// ---------------------------------------------------------------------------
// XML parsing (pure — exported so tests can run it on a fixture, no network)
// ---------------------------------------------------------------------------

/**
 * fast-xml-parser options tuned for KANJIDIC2:
 * - keep attributes, strip the `@_` prefix is avoided (we read `@_` keys), but
 *   we DO keep them under a dedicated key so reading/meaning attrs are visible.
 * - `textNodeName: '#text'` so `<reading r_type=...>VALUE</reading>` exposes both
 *   the attribute and the text value.
 * - `isArray` forces repeating elements (character/reading/meaning/rmgroup/
 *   stroke_count) to always be arrays, so the parser code never has to branch
 *   on "single vs array".
 */
const ALWAYS_ARRAY = new Set(['character', 'rmgroup', 'reading', 'meaning', 'stroke_count'])

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  textNodeName: '#text',
  isArray: (name) => ALWAYS_ARRAY.has(name),
})

interface RawReading {
  '#text'?: string
  '@_r_type'?: string
}

interface RawMeaning {
  '#text'?: string
  '@_m_lang'?: string
}

/** A meaning can also arrive as a bare string when it has no attributes. */
type RawMeaningNode = RawMeaning | string

interface RawRmgroup {
  reading?: RawReading[]
  meaning?: RawMeaningNode[]
}

interface RawMisc {
  grade?: number | string
  stroke_count?: (number | string)[]
  freq?: number | string
  jlpt?: number | string
}

interface RawCharacter {
  literal: string
  misc?: RawMisc
  reading_meaning?: {
    rmgroup?: RawRmgroup[]
  }
}

function toNum(v: number | string | undefined): number | undefined {
  if (v === undefined || v === null || v === '') return undefined
  const n = typeof v === 'number' ? v : parseInt(v, 10)
  return Number.isNaN(n) ? undefined : n
}

function entryFromCharacter(ch: RawCharacter): KanjidicEntry {
  const meanings: string[] = []
  const onyomi: string[] = []
  const kunyomi: string[] = []

  const rmgroups = ch.reading_meaning?.rmgroup ?? []
  for (const rmgroup of rmgroups) {
    for (const reading of rmgroup.reading ?? []) {
      const text = reading['#text']
      if (!text) continue
      if (reading['@_r_type'] === 'ja_on') onyomi.push(text)
      else if (reading['@_r_type'] === 'ja_kun') kunyomi.push(text)
    }
    for (const meaning of rmgroup.meaning ?? []) {
      // Bare strings (no attributes) are English by definition.
      if (typeof meaning === 'string') {
        if (meaning) meanings.push(meaning)
        continue
      }
      // English meanings carry NO `m_lang`; anything with `m_lang` is skipped.
      if (meaning['@_m_lang'] === undefined && meaning['#text']) {
        meanings.push(meaning['#text'])
      }
    }
  }

  const misc = ch.misc ?? {}
  const strokeCount = toNum(misc.stroke_count?.[0]) // first if array

  return {
    char: ch.literal,
    meanings,
    onyomi,
    kunyomi,
    jlpt: toNum(misc.jlpt),
    freqRank: toNum(misc.freq),
    strokeCount,
    grade: toNum(misc.grade),
  }
}

/**
 * Parse a KANJIDIC2 XML string into a Map keyed by the kanji literal. Pure: no
 * filesystem or network access, so tests can drive it from a fixture.
 */
export function parseKanjidicXml(xml: string): KanjidicMap {
  const doc = parser.parse(xml) as {
    kanjidic2?: { character?: RawCharacter[] }
  }
  const characters = doc.kanjidic2?.character ?? []
  const map: KanjidicMap = new Map()
  for (const ch of characters) {
    if (!ch.literal) continue
    map.set(ch.literal, entryFromCharacter(ch))
  }
  return map
}

// ---------------------------------------------------------------------------
// Download + cache
// ---------------------------------------------------------------------------

const CACHE_FILE = path.resolve(process.cwd(), DATASETS.cacheDir, 'kanjidic2.json')

type CachedEntries = [string, KanjidicEntry][]

async function downloadAndParse(): Promise<KanjidicMap> {
  const res = await fetch(DATASETS.kanjidic2Url)
  if (!res.ok) {
    throw new Error(`KANJIDIC2 download failed: ${res.status} ${res.statusText}`)
  }
  const gz = Buffer.from(await res.arrayBuffer())
  const xml = gunzipSync(gz).toString('utf-8')
  return parseKanjidicXml(xml)
}

async function writeCache(map: KanjidicMap): Promise<void> {
  await mkdir(path.dirname(CACHE_FILE), { recursive: true })
  const entries: CachedEntries = [...map.entries()]
  await writeFile(CACHE_FILE, JSON.stringify(entries), 'utf-8')
}

async function readCache(): Promise<KanjidicMap> {
  const raw = await readFile(CACHE_FILE, 'utf-8')
  const entries = JSON.parse(raw) as CachedEntries
  return new Map(entries)
}

/**
 * Load KANJIDIC2 as a `Map<char, KanjidicEntry>`. Uses the on-disk parsed cache
 * if present; otherwise downloads, parses, and caches. Pass `{ force: true }` to
 * bypass the cache and re-download.
 */
export async function getKanjidic(opts?: { force?: boolean }): Promise<KanjidicMap> {
  if (!opts?.force && existsSync(CACHE_FILE)) {
    return readCache()
  }
  const map = await downloadAndParse()
  await writeCache(map)
  return map
}

/** Convenience lookup by kanji literal. Returns `null` on miss. */
export function lookupKanji(map: KanjidicMap, char: string): KanjidicEntry | null {
  return map.get(char) ?? null
}
