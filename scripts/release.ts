/**
 * The packs of one release of Uhlaka, and the list a site reads (ADR 0137 d4).
 *
 *   bun scripts/release.ts <uhlaka checkout> <version> --key <file.key.json> --out <folder> [--catalog <languages.json>]
 *
 * For each language of `languages.config.json` that ships no pack inside the
 * program and is at least `offerAt` translated (AI drafts counting, d7), it
 * builds `<language>.json` with the program's own tool (checked as a site
 * checks it), with `$reviewed` from Weblate when WEBLATE_TOKEN is set, and
 * signs it with the key that signs extensions. Each extension of
 * `extensions/<name>/` gets `<language>~<name>.json`. The list given with
 * `--catalog` (the one published before) keeps the packs of earlier
 * versions; this version's are added, and the result is written to
 * `<out>/languages.json`. The release workflow uploads the packs to the
 * release `uhlaka-v<version>`, the extensions' to `extensions`, and the list
 * to `catalog`.
 */
import { $ } from 'bun';
import { existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const REPOSITORY = 'uhlaka-devs/uhlaka-languages';
const RELEASES = `https://github.com/${REPOSITORY}/releases/download/`;

interface Config {
  languages: { language: string; name: string; shipped?: boolean }[];
  offerAt: number;
  weblate: { url: string; project: string; core: string };
}
interface PackFile {
  url: string;
  sha256: string;
  key: string;
  signature: string;
}
interface Listed {
  language: string;
  name: string;
  translated: number;
  reviewed: number;
  packs: Record<string, PackFile>;
  extensions: Record<string, PackFile>;
}

/** How much people reviewed (approved) on Weblate, 0 to 1; 0 when it cannot be asked. */
async function reviewedOn(config: Config, component: string, language: string): Promise<number> {
  const token = process.env.WEBLATE_TOKEN;
  if (!token) return 0;
  try {
    const code = language.replace('-', '_');
    const response = await fetch(`${config.weblate.url}/api/translations/${config.weblate.project}/${component}/${code}/statistics/`, { headers: { authorization: `Token ${token}` } });
    if (!response.ok) return 0;
    const stats = (await response.json()) as { approved_percent?: number };
    return Math.min(1, Math.max(0, (stats.approved_percent ?? 0) / 100));
  } catch {
    return 0;
  }
}

async function sign(uhlaka: string, file: string, key: string, url: string): Promise<PackFile> {
  const out = await $`bun ${join(uhlaka, 'tools/languages.ts')} sign ${file} --key ${key}`.text();
  return { url, ...(JSON.parse(out) as Omit<PackFile, 'url'>) };
}

if (import.meta.main) {
  const args = Bun.argv.slice(2);
  const value = (name: string): string => (args.includes(`--${name}`) ? (args[args.indexOf(`--${name}`) + 1] ?? '') : '');
  const words = args.filter((a, i) => !a.startsWith('--') && !args[i - 1]?.startsWith('--'));
  const [uhlakaDir, version] = words;
  if (!uhlakaDir || !version || !value('key') || !value('out')) throw new Error('usage: bun scripts/release.ts <uhlaka checkout> <version> --key <file.key.json> --out <folder> [--catalog <languages.json>]');
  const uhlaka = resolve(uhlakaDir);
  const out = resolve(value('out'));
  const key = resolve(value('key'));
  mkdirSync(out, { recursive: true });
  const config = JSON.parse(readFileSync('languages.config.json', 'utf8')) as Config;
  const before: { languages?: Listed[] } = value('catalog') && existsSync(value('catalog')) ? JSON.parse(readFileSync(value('catalog'), 'utf8')) : {};
  const extensions = existsSync('extensions') ? readdirSync('extensions').filter((n) => /^[a-z0-9][a-z0-9-]{0,39}$/.test(n)) : [];
  const listed: Listed[] = [];
  for (const { language, name, shipped } of config.languages) {
    if (shipped) continue;
    const source = join('core', `${language}.json`);
    if (!existsSync(source)) continue;
    const reviewed = await reviewedOn(config, config.weblate.core, language);
    const pack = join(out, `${language}.json`);
    const said = await $`bun ${join(uhlaka, 'tools/languages.ts')} pack ${source} ${language} ${name} ${pack} --reviewed=${reviewed}`.text();
    console.log(said.trim());
    const translated = Number(/: ([\d.]+)% translated/.exec(said)?.[1] ?? 0) / 100;
    const old = before.languages?.find((l) => l.language === language);
    const entry: Listed = { language, name, translated, reviewed, packs: { ...(old?.packs ?? {}) }, extensions: { ...(old?.extensions ?? {}) } };
    if (translated >= config.offerAt) entry.packs[version] = await sign(uhlaka, pack, key, `${RELEASES}uhlaka-v${version}/${language}.json`);
    else console.log(`  ${name} is not offered for ${version}: under ${config.offerAt * 100}% translated.`);
    for (const extension of extensions) {
      const words = join('extensions', extension, `${language}.json`);
      if (!existsSync(words)) continue;
      const file = join(out, 'extensions', `${language}~${extension}.json`);
      mkdirSync(join(out, 'extensions'), { recursive: true });
      const said: Record<string, string> = JSON.parse(readFileSync(words, 'utf8'));
      await Bun.write(file, `${JSON.stringify({ $language: language, $extension: extension, ...Object.fromEntries(Object.entries(said).filter(([, v]) => typeof v === 'string' && v.trim())) }, null, 2)}\n`);
      entry.extensions[extension] = await sign(uhlaka, file, key, `${RELEASES}extensions/${language}~${extension}.json`);
    }
    if (Object.keys(entry.packs).length) listed.push(entry);
  }
  await Bun.write(join(out, 'languages.json'), `${JSON.stringify({ updated: new Date().toISOString(), languages: listed }, null, 2)}\n`);
  console.log(`languages.json: ${listed.map((l) => `${l.language} (${Math.round(l.translated * 100)}% translated, ${Math.round(l.reviewed * 100)}% reviewed)`).join(', ') || 'nothing offered'}.`);
}
