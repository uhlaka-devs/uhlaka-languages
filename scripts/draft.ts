/**
 * The first pass by AI (ADR 0137 d3): what a language does not say yet,
 * drafted by a model, as translations people still have to review.
 *
 *   bun scripts/draft.ts <source.json> <target.json> <language> [--name=Français] [--at-most=4000]
 *
 * `source.json` is the English in Weblate's i18next v4 form (what
 * `bun tools/languages.ts source` writes in `uhlaka`); `target.json` is the
 * language's file beside it. Only a message the target does not have is
 * drafted: a translation a person wrote is never touched. A draft whose
 * `{places}` are not the English ones is dropped, and drafted again the next
 * time. On Weblate a drafted message arrives as translated, not approved, so
 * its reviewers still see it to review.
 *
 * Runs in this repository's CI with the project's key (ANTHROPIC_API_KEY),
 * never on a site.
 */
import Anthropic from '@anthropic-ai/sdk';
import { existsSync, readFileSync } from 'node:fs';
import { GLOSSARY } from './glossary.ts';

const FORMS = ['zero', 'one', 'two', 'few', 'many', 'other'] as const;
type Form = (typeof FORMS)[number];
const SUFFIX = new RegExp(`^(.+)_(${FORMS.join('|')})$`);
/** Messages a request: enough to share the instructions, few enough to read back whole. */
const BATCH = 60;

/** A file Weblate wrote nested, read as the flat keys it was given. */
export function flatKeys(value: Record<string, unknown>, prefix = ''): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, inner] of Object.entries(value)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (inner && typeof inner === 'object' && !Array.isArray(inner)) Object.assign(out, flatKeys(inner as Record<string, unknown>, path));
    else if (typeof inner === 'string') out[path] = inner;
  }
  return out;
}

const places = (text: string): string => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');

/** A message to draft: one string, or the forms a number needs. */
export interface Wanted {
  key: string;
  english: string | Partial<Record<Form, string>>;
  forms?: Form[];
}

/** What the target lacks, in the source's order; a plural is one item with the forms this language needs. */
export function missing(source: Record<string, string>, target: Record<string, string>, language: string): Wanted[] {
  const needs = new Intl.PluralRules(language).resolvedOptions().pluralCategories as Form[];
  const out: Wanted[] = [];
  const plurals = new Map<string, Partial<Record<Form, string>>>();
  for (const [key, value] of Object.entries(source)) {
    const match = SUFFIX.exec(key);
    if (match) {
      const base = match[1] as string;
      if (!plurals.has(base)) {
        plurals.set(base, {});
        out.push({ key: base, english: plurals.get(base) as Partial<Record<Form, string>>, forms: needs });
      }
      (plurals.get(base) as Partial<Record<Form, string>>)[match[2] as Form] = value;
    } else if (value.trim() && !target[key]?.trim()) out.push({ key, english: value });
  }
  // A plural is drafted only when none of its forms was written for this language.
  return out.filter((w) => !w.forms || !needs.some((form) => target[`${w.key}_${form}`]?.trim()));
}

/** A draft, kept only when it is whole and fills in the English places. */
export function accept(wanted: Wanted, draft: unknown): Record<string, string> {
  if (!wanted.forms) {
    return typeof draft === 'string' && draft.trim() && places(draft) === places(wanted.english as string) ? { [wanted.key]: draft } : {};
  }
  if (!draft || typeof draft !== 'object') return {};
  const english = wanted.english as Partial<Record<Form, string>>;
  const out: Record<string, string> = {};
  for (const form of wanted.forms) {
    const text = (draft as Record<string, unknown>)[form];
    // A form may leave out {count} where the language says the number in words ("un article"); no other place may differ.
    const want = places(english.other ?? '').split(',').filter((p) => p && (p !== 'count' || form === 'other'));
    if (typeof text !== 'string' || !text.trim() || !want.every((p) => places(text).split(',').includes(p))) return {};
    if (places(text).split(',').some((p) => p && !places(english.other ?? '').split(',').includes(p))) return {};
    out[`${wanted.key}_${form}`] = text;
  }
  return out;
}

const instructions = (language: string, name: string): string =>
  [
    `You translate the interface of Uhlaka, a website builder and CMS, from English into ${name} (${language}).`,
    'Its users are small business owners and beginners, not developers. The English is plain, short and friendly, with no jargon; keep that tone, and use the forms of address and the conventions a well-made app in that language uses.',
    'Each message has a key that says the screen it is on (admin.* is the admin, site.* is what visitors of a site read): use it as context.',
    'Keep every {place} exactly as it is, untranslated, and keep the meaning of what fills it. Keep Markdown, HTML entities, quotes used as labels and keyboard keys.',
    'For a message given as forms for a number, answer with exactly the forms asked for, each a whole sentence or phrase for that form.',
    `Use these words for the admin's things, consistently:\n${GLOSSARY.map((g) => `- ${g.english}: ${g.note}`).join('\n')}`,
    'Answer with one JSON object only: each key as given, its value the translation (a string, or an object of forms).',
  ].join('\n\n');

async function draftBatch(client: Anthropic, batch: Wanted[], language: string, name: string): Promise<Record<string, unknown>> {
  const asked = Object.fromEntries(batch.map((w) => [w.key, w.forms ? { english: w.english, forms: w.forms } : w.english]));
  const response = await client.beta.messages
    .stream({
      model: 'claude-opus-5-5',
      max_tokens: 32000,
      output_config: { effort: 'medium' },
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: [{ type: 'text', text: instructions(language, name), cache_control: { type: 'ephemeral' } }],
      messages: [{ role: 'user', content: JSON.stringify(asked, null, 1) }],
    })
    .finalMessage();
  if (response.stop_reason === 'refusal') return {};
  const text = response.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('');
  const json = text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1);
  try {
    return JSON.parse(json) as Record<string, unknown>;
  } catch {
    return {};
  }
}

/** The target with the drafts added, in the source's order. */
export function merged(source: Record<string, string>, target: Record<string, string>, drafts: Record<string, string>): Record<string, string> {
  const all = { ...drafts, ...target };
  const order = Object.keys(source);
  const extra = Object.keys(all).filter((k) => !(k in source));
  return Object.fromEntries([...order, ...extra].flatMap((k) => (all[k] !== undefined ? [[k, all[k] as string]] : [])));
}

if (import.meta.main) {
  const args = Bun.argv.slice(2);
  const [sourcePath, targetPath, language] = args.filter((a) => !a.startsWith('--'));
  const flag = (name: string): string => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? '';
  if (!sourcePath || !targetPath || !language) throw new Error('usage: bun scripts/draft.ts <source.json> <target.json> <language> [--name=Français] [--at-most=4000]');
  const name = flag('name') || new Intl.DisplayNames([language], { type: 'language' }).of(language) || language;
  const source = flatKeys(JSON.parse(readFileSync(sourcePath, 'utf8')));
  const target = existsSync(targetPath) ? flatKeys(JSON.parse(readFileSync(targetPath, 'utf8'))) : {};
  const wanted = missing(source, target, language).slice(0, Number(flag('at-most')) || 4000);
  console.log(`${name}: ${wanted.length} messages to draft.`);
  const client = new Anthropic();
  const drafts: Record<string, string> = {};
  for (let i = 0; i < wanted.length; i += BATCH) {
    const batch = wanted.slice(i, i + BATCH);
    const answer = await draftBatch(client, batch, language, name);
    let kept = 0;
    for (const w of batch) {
      const taken = accept(w, answer[w.key]);
      kept += Object.keys(taken).length ? 1 : 0;
      Object.assign(drafts, taken);
    }
    console.log(`  ${Math.min(i + BATCH, wanted.length)}/${wanted.length}: ${kept} of ${batch.length} kept`);
    // Written after each batch, so a run that stops keeps what it drafted.
    await Bun.write(targetPath, `${JSON.stringify(merged(source, target, drafts), null, 2)}\n`);
  }
}
