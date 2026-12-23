/**
 * The names of Uhlaka's things in each language (ADR 0078, ADR 0137 d3), one
 * file a language in `glossary/`: shown beside each text on uhlaka.org, and what the AI's first
 * pass is told, so every screen calls a thing by one name. `en.csv` has the
 * terms and what they mean, for a language that has no file yet.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const FOLDER = join(import.meta.dir, '..', 'glossary');

export interface Term {
  english: string;
  /** The language's word; empty in `en.csv` and where nobody chose one. */
  word: string;
  /** Tells apart two terms with the same English ("review" of a product, of an entry). */
  context: string;
  note: string;
}

/** One line of CSV: quotes around what has a comma, doubled inside. No field here spans two lines. */
function fields(line: string): string[] {
  return [...line.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g)].map((m) => m[1]?.replaceAll('""', '"') ?? m[2] ?? '');
}

export function parseGlossary(csv: string): Term[] {
  const [head = '', ...lines] = csv.split(/\r?\n/).filter((line) => line.trim());
  const names = fields(head);
  return lines.map((line) => {
    const row = Object.fromEntries(fields(line).map((value, i) => [names[i], value]));
    return { english: row.source ?? '', word: row.target ?? '', context: row.context ?? '', note: row.developer_comments ?? '' };
  });
}

/** The language's terms, or the English ones alone when it has no file. */
export function glossary(language: string): Term[] {
  const own = join(FOLDER, `${language}.csv`);
  return parseGlossary(readFileSync(existsSync(own) ? own : join(FOLDER, 'en.csv'), 'utf8'));
}

/** The terms as lines of the AI's instructions. */
export function glossaryLines(language: string): string {
  return glossary(language)
    .map((t) => `- ${t.english}${t.context ? ` (${t.context})` : ''}${t.word ? ` = ${t.word}` : ''}${t.note ? `: ${t.note}` : ''}`)
    .join('\n');
}
