import { describe, expect, test } from 'bun:test';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { type Approved, approvedOn, messagesOf, taken } from '../scripts/reviewed.ts';

const english = { 'a.title': 'Title of {name}', 'a.n_zero': 'None', 'a.n_one': '1 page', 'a.n_other': '{count} pages' };
const plural = { zero: 'None', one: '1 page', other: '{count} pages' };

describe('what people approved', () => {
  test('is taken when it fits the English that is here now', () => {
    const approved: Approved[] = [
      { file: 'core', id: 'a.title', english: { '': 'Title of {name}' }, words: { '': 'Titre de {name}' } },
      { file: 'core', id: 'a.n', english: plural, words: { zero: 'Aucune', one: 'une page', many: '{count} de pages', other: '{count} pages' } },
    ];
    expect(taken('core', english, 'fr', approved)).toEqual({ words: { 'a.title': 'Titre de {name}', 'a.n_zero': 'Aucune', 'a.n_one': 'une page', 'a.n_many': '{count} de pages', 'a.n_other': '{count} pages' }, reviewed: 2, total: 2 });
  });

  test('is left when it does not: another English, a place lost, a text not here, another file', () => {
    const one = (over: Partial<Approved>): Approved => ({ file: 'core', id: 'a.title', english: { '': 'Title of {name}' }, words: { '': 'Titre de {name}' }, ...over });
    const wrong = [one({ english: { '': 'Title' } }), one({ words: { '': 'Titre' } }), one({ words: {} }), one({ id: 'a.gone' }), one({ file: 'bookings' }), one({ id: 'a.n', english: plural, words: { one: 'x', other: '{count}' } })];
    expect(taken('core', english, 'fr', wrong)).toEqual({ words: {}, reviewed: 0, total: 2 });
  });

  test("an extension's words are their own keys", () => {
    expect([...messagesOf('bookings', { 'Pay_one': 'Pay_one', 'Pay_other': 'Pay_other' }, 'fr').keys()]).toEqual(['Pay_one', 'Pay_other']);
  });

  test('is read page by page; a site without the extension gives nothing, one that fails stops', async () => {
    const asked: string[] = [];
    const pages = [{ count: 3, messages: [1, 2] }, { count: 3, messages: [3] }];
    expect(await approvedOn('https://s', 'pt-BR', async (url) => (asked.push(url), Response.json(pages[asked.length - 1])))).toHaveLength(3);
    expect(asked).toEqual(['https://s/_/x/translate/export?language=pt-BR&offset=0', 'https://s/_/x/translate/export?language=pt-BR&offset=2']);
    expect(await approvedOn('https://s', 'fr', async () => new Response('', { status: 404 }))).toBeNull();
    expect(approvedOn('https://s', 'fr', async () => new Response('', { status: 502 }))).rejects.toThrow('502');
  });
});

test('the configuration names every extension that has words, for the site to read them', () => {
  const { extensions } = JSON.parse(readFileSync('languages.config.json', 'utf8')) as { extensions: string[] };
  expect(extensions).toEqual(readdirSync('extensions').filter((n) => existsSync(`extensions/${n}/en.json`)).sort());
});
