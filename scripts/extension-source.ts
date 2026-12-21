/**
 * The words of our extensions on the platform (ADR 0137 d5).
 *
 *   bun scripts/extension-source.ts <uhlaka-extensions checkout>
 *
 * For each extension folder there (`<name>/manifest.json`), writes
 * `extensions/<name>/en.json`: every English sentence its `messages` translate
 * (the package keys its words by their English), each mapped to itself, as
 * Weblate's plain "JSON file" source. A language the package already says
 * (`messages.ro`) starts that language's file, without replacing what a person
 * wrote here.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const [from] = Bun.argv.slice(2);
if (!from) throw new Error('usage: bun scripts/extension-source.ts <uhlaka-extensions checkout>');
for (const name of readdirSync(from).filter((n) => /^[a-z0-9][a-z0-9-]{0,39}$/.test(n) && existsSync(join(from, n, 'manifest.json')))) {
  const manifest = JSON.parse(readFileSync(join(from, name, 'manifest.json'), 'utf8')) as { messages?: Record<string, Record<string, string>> };
  const messages = manifest.messages ?? {};
  const english = [...new Set(Object.values(messages).flatMap((words) => Object.keys(words)))].sort();
  if (!english.length) continue;
  mkdirSync(join('extensions', name), { recursive: true });
  await Bun.write(join('extensions', name, 'en.json'), `${JSON.stringify(Object.fromEntries(english.map((e) => [e, e])), null, 2)}\n`);
  for (const [language, words] of Object.entries(messages)) {
    const path = join('extensions', name, `${language}.json`);
    const kept: Record<string, string> = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : {};
    await Bun.write(path, `${JSON.stringify({ ...words, ...kept }, null, 2)}\n`);
  }
  console.log(`${name}: ${english.length} sentences, ${Object.keys(messages).join(', ') || 'no language'} from the package.`);
}
