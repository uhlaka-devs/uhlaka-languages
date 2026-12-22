import { describe, expect, test } from 'bun:test';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const read = (path: string): Record<string, string> => JSON.parse(readFileSync(path, 'utf8'));
const places = (text: string): string[] => [...text.matchAll(/\{\w+\}/g)].map((m) => m[0]).sort();

// The program checks its own pack (`tools/languages.ts pack`); an extension's words are published as they are, so they are checked here.
describe("each extension's words", () => {
  for (const name of existsSync('extensions') ? readdirSync('extensions') : []) {
    const english = read(join('extensions', name, 'en.json'));
    for (const file of readdirSync(join('extensions', name)).filter((f) => f !== 'en.json')) {
      test(`${name}/${file} keeps the English places`, () => {
        const wrong = Object.entries(read(join('extensions', name, file)))
          .filter(([key, said]) => key in english && said.trim() && places(said).join() !== places(key).join())
          .map(([key]) => key);
        expect(wrong).toEqual([]);
      });
    }
  }
});
