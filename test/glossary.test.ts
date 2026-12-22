import { describe, expect, test } from 'bun:test';
import config from '../languages.config.json';
import { glossary, glossaryLines, parseGlossary } from '../scripts/glossary.ts';

const key = (t: { english: string; context: string }) => `${t.english}/${t.context}`;

describe('the glossary', () => {
  test('reads quoted fields', () => {
    expect(parseGlossary('source,target,context,developer_comments\npage,Seite,,"one page, ""Pages"""\n')).toEqual([
      { english: 'page', word: 'Seite', context: '', note: 'one page, "Pages"' },
    ]);
  });

  test('every language here has a word for every term', () => {
    const terms = glossary('en').map(key);
    expect(new Set(terms).size).toBe(terms.length);
    for (const { language } of config.languages) {
      const own = glossary(language);
      expect({ language, terms: own.map(key) }).toEqual({ language, terms });
      expect({ language, without: own.filter((t) => !t.word).map(key) }).toEqual({ language, without: [] });
    }
  });

  test('tells the AI the words, or only the meanings for a new language', () => {
    expect(glossaryLines('de')).toContain('- review (shop) = Bewertung: ');
    expect(glossaryLines('nl')).toContain('- review (shop): ');
  });
});
