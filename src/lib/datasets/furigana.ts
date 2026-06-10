/**
 * JmdictFurigana importer (SPEC §6 + §9, brief "Open datasets").
 *
 * Downloads the JmdictFurigana release (a .zip containing a JSON array),
 * unzips it with adm-zip, parses the JSON, and builds an index keyed by
 * `(text, reading)` with a fallback by `text` alone. Parsed form is cached to
 * disk under `data/cache/` (DECISIONS D-10): idempotent + offline after first
 * fetch.
 *
 * JmdictFurigana is the primary source for "which reading does this kanji take
 * in this word". The sync job (M1-04) degrades gracefully on a miss and may
 * lazily patch via the Bunpro vocab-detail endpoint.
 *
 * Run-level ambiguity (SPEC §9 open question): in multi-kanji runs the dataset
 * annotates the whole run with a single `rt` (verified only on 降りる so far).
 * `readingForKanjiInWord` therefore returns the *run's* reading plus the run's
 * `runLength`, so the caller can tell whether the reading is per-kanji
 * (runLength === 1) or a whole-run reading (runLength > 1, ambiguous per-kanji).
 */

import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import path from 'node:path'

import AdmZip from 'adm-zip'

import { DATASETS } from '@/config'

/** A single ruby segment: `ruby` is the surface text, `rt` its reading (absent for kana). */
export interface FuriganaSegment {
  ruby: string
  rt?: string
}

/** One JmdictFurigana entry: a word + reading and its per-segment furigana. */
export interface FuriganaEntry {
  text: string
  reading: string
  furigana: FuriganaSegment[]
}

/** Result of resolving a kanji's reading inside a word. */
export interface KanjiReadingInWord {
  /** The reading the segment carries. For a multi-kanji run this is the whole-run reading. */
  reading: string
  /** Number of characters in the matched `ruby` segment. >1 means an ambiguous multi-kanji run. */
  runLength: number
}

// ---------------------------------------------------------------------------
// Index construction (pure — exported so tests can run it without network)
// ---------------------------------------------------------------------------

function keyOf(text: string, reading: string): string {
  return `${text} ${reading}`
}

export class FuriganaIndex {
  /** Exact `(text, reading)` → entry. */
  private readonly byKey: Map<string, FuriganaEntry>
  /** Fallback `text` → all entries with that surface (multiple readings possible). */
  private readonly byText: Map<string, FuriganaEntry[]>

  constructor(entries: FuriganaEntry[]) {
    this.byKey = new Map()
    this.byText = new Map()
    for (const entry of entries) {
      this.byKey.set(keyOf(entry.text, entry.reading), entry)
      const list = this.byText.get(entry.text)
      if (list) list.push(entry)
      else this.byText.set(entry.text, [entry])
    }
  }

  /** Number of indexed entries (by exact key). */
  get size(): number {
    return this.byKey.size
  }

  /**
   * Look up an entry: exact `(text, reading)` first; if `reading` is omitted or
   * no exact match, fall back to the first entry by `text` alone. Returns `null`
   * on a complete miss.
   */
  lookup(text: string, reading?: string): FuriganaEntry | null {
    if (reading) {
      const exact = this.byKey.get(keyOf(text, reading))
      if (exact) return exact
    }
    const byText = this.byText.get(text)
    return byText?.[0] ?? null
  }

  /**
   * Resolve the reading that `kanjiChar` takes inside `text`. Finds the furigana
   * segment whose `ruby` contains `kanjiChar` and returns its `rt` along with the
   * run length (so callers can detect ambiguous multi-kanji runs — SPEC §9).
   *
   * Returns `null` if the word isn't indexed, or the segment has no reading
   * (e.g. a kana-only segment).
   */
  readingForKanjiInWord(
    text: string,
    kanjiChar: string,
    reading?: string,
  ): KanjiReadingInWord | null {
    const entry = this.lookup(text, reading)
    if (!entry) return null
    for (const seg of entry.furigana) {
      if (seg.ruby.includes(kanjiChar)) {
        if (seg.rt === undefined) return null // kana-only segment, no reading
        return { reading: seg.rt, runLength: [...seg.ruby].length }
      }
    }
    return null
  }
}

/** Parse a JmdictFurigana JSON string into a `FuriganaIndex`. Pure: no I/O. */
export function parseFuriganaJson(json: string): FuriganaIndex {
  // The released JSON is UTF-8 with a BOM, which JSON.parse rejects — strip it.
  const clean = json.charCodeAt(0) === 0xfeff ? json.slice(1) : json
  const entries = JSON.parse(clean) as FuriganaEntry[]
  return new FuriganaIndex(entries)
}

// ---------------------------------------------------------------------------
// Download + cache
// ---------------------------------------------------------------------------

const CACHE_FILE = path.resolve(process.cwd(), DATASETS.cacheDir, 'JmdictFurigana.json')

async function downloadAndExtract(): Promise<string> {
  const res = await fetch(DATASETS.jmdictFuriganaUrl)
  if (!res.ok) {
    throw new Error(`JmdictFurigana download failed: ${res.status} ${res.statusText}`)
  }
  const zipBuf = Buffer.from(await res.arrayBuffer())
  const zip = new AdmZip(zipBuf)
  const jsonEntry = zip.getEntries().find((e) => e.entryName.endsWith('.json'))
  if (!jsonEntry) {
    throw new Error('JmdictFurigana zip contained no .json file')
  }
  return jsonEntry.getData().toString('utf-8')
}

async function writeCache(json: string): Promise<void> {
  await mkdir(path.dirname(CACHE_FILE), { recursive: true })
  // Cache the extracted JSON verbatim (already the parsed wire form).
  await writeFile(CACHE_FILE, json, 'utf-8')
}

/**
 * Load JmdictFurigana as a `FuriganaIndex`. Uses the on-disk cache if present;
 * otherwise downloads, unzips, caches the JSON, and indexes it. Pass
 * `{ force: true }` to bypass the cache and re-download.
 */
export async function getJmdictFurigana(opts?: { force?: boolean }): Promise<FuriganaIndex> {
  if (!opts?.force && existsSync(CACHE_FILE)) {
    const json = await readFile(CACHE_FILE, 'utf-8')
    return parseFuriganaJson(json)
  }
  const json = await downloadAndExtract()
  await writeCache(json)
  return parseFuriganaJson(json)
}
