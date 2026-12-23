/**
 * What people approved on uhlaka.org (ADR 0164), brought into this repository.
 *
 *   bun scripts/reviewed.ts [--from=https://uhlaka.org]
 *
 * For each language of `languages.config.json`, reads the public export of the
 * site's Translate extension, five hundred texts at a time, and writes each
 * over what the language's file says: a person's words win over a draft. A
 * text is taken only when its English is still the one here and it fits it
 * (`accept`, as an AI draft must), so a mistake on the site breaks no pack.
 * How much of each file people reviewed goes in `reviewed.json`, which the
 * release reads. A site without the extension yet changes nothing.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { accept, flatKeys, type Wanted } from './draft.ts';

type Words = Record<string, string>;
export interface Approved {
  file: string;
  id: string;
  english: Words;
  words: Words;
}
interface Config {
  languages: { language: string }[];
  extensions: string[];
}

const SUFFIX = /^(.+)_(zero|one|two|few|many|other)$/;

/** The messages of a file, by id, with the English of each; one that depends on a number is one message. */
export function messagesOf(file: string, english: Words, language: string): Map<string, Wanted> {
  const forms = new Intl.PluralRules(language).resolvedOptions().pluralCategories as string[];
  const out = new Map<string, Wanted>();
  for (const [key, text] of Object.entries(english)) {
    const match = file === 'core' ? SUFFIX.exec(key) : null;
    const base = match?.[1] ?? '';
    if (match && english[`${base}_other`] !== undefined) {
      const wanted = out.get(base) ?? { key: base, english: {}, forms: [...forms] as Wanted['forms'] };
      (wanted.english as Words)[match[2] as string] = text;
      if (match[2] === 'zero' && !wanted.forms?.includes('zero')) wanted.forms?.unshift('zero');
      out.set(base, wanted);
    } else if (text.trim()) out.set(key, { key, english: text });
  }
  return out;
}

const sameEnglish = (wanted: Wanted, given: Words): boolean => {
  const mine = typeof wanted.english === 'string' ? { '': wanted.english } : (wanted.english as Words);
  const keys = new Set([...Object.keys(mine), ...Object.keys(given)]);
  return [...keys].every((k) => mine[k] === given[k]);
};

/** The approved words of one file that may be taken, by key, and how many messages they are, of how many. */
export function taken(file: string, english: Words, language: string, approved: Approved[]): { words: Words; reviewed: number; total: number } {
  const messages = messagesOf(file, english, language);
  const words: Words = {};
  let reviewed = 0;
  for (const one of approved) {
    const wanted = messages.get(one.id);
    if (one.file !== file || !wanted || !sameEnglish(wanted, one.english)) continue;
    const fits = accept(wanted, wanted.forms ? one.words : one.words['']);
    if (!Object.keys(fits).length) continue;
    Object.assign(words, fits);
    reviewed++;
  }
  return { words, reviewed, total: messages.size };
}

/** Everything approved in a language; null when the site does not translate it (or not yet). */
export async function approvedOn(site: string, language: string, get: (url: string) => Promise<Response> = fetch): Promise<Approved[] | null> {
  const out: Approved[] = [];
  for (;;) {
    const response = await get(`${site}/_/x/translate/export?language=${encodeURIComponent(language)}&offset=${out.length}`);
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`${site} answered ${response.status} for ${language}`);
    const { count, messages } = (await response.json()) as { count: number; messages: Approved[] };
    if (!Array.isArray(messages)) throw new Error(`${site} gave no messages for ${language}`);
    out.push(...messages);
    if (!messages.length || out.length >= count) return out;
  }
}

if (import.meta.main) {
  const site = (Bun.argv.slice(2).find((a) => a.startsWith('--from='))?.slice(7) || 'https://uhlaka.org').replace(/\/+$/, '');
  const config = JSON.parse(readFileSync('languages.config.json', 'utf8')) as Config;
  const read = (path: string, core: boolean): Words => {
    const value = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : {};
    return core ? flatKeys(value) : value;
  };
  const shares: Record<string, Record<string, number>> = existsSync('reviewed.json') ? JSON.parse(readFileSync('reviewed.json', 'utf8')) : {};
  for (const { language } of config.languages) {
    const approved = await approvedOn(site, language);
    if (!approved) {
      console.log(`${language}: not translated on ${site} yet.`);
      continue;
    }
    const share: Record<string, number> = {};
    let texts = 0;
    for (const file of ['core', ...config.extensions]) {
      const folder = file === 'core' ? 'core' : join('extensions', file);
      const english = read(join(folder, 'en.json'), file === 'core');
      const { words, reviewed, total } = taken(file, english, language, approved);
      if (!reviewed) continue;
      texts += reviewed;
      // Rounded down, so nothing is called whole before it is.
      share[file] = Math.floor((reviewed / total) * 1000) / 1000;
      const path = join(folder, `${language}.json`);
      const before = read(path, file === 'core');
      if (Object.entries(words).some(([key, text]) => before[key] !== text)) await Bun.write(path, `${JSON.stringify({ ...before, ...words }, null, 2)}\n`);
    }
    shares[language] = share;
    console.log(`${language}: ${texts} of ${approved.length} approved texts taken.`);
  }
  await Bun.write('reviewed.json', `${JSON.stringify(shares, null, 2)}\n`);
}
