import { describe, expect, test } from 'bun:test';
import { accept, flatKeys, merged, missing } from '../scripts/draft.ts';

const source = { 'site.menu': 'Menu', 'admin.hi': 'Hello, {name}', 'admin.posts_one': '1 post', 'admin.posts_other': '{count} posts' };

describe('the first pass by AI', () => {
  test('asks only for what no one wrote, a plural with the forms the language needs', () => {
    expect(missing(source, { 'site.menu': 'Menu' }, 'fr')).toEqual([
      { key: 'admin.hi', english: 'Hello, {name}' },
      { key: 'admin.posts', english: { one: '1 post', other: '{count} posts' }, forms: ['one', 'many', 'other'] },
    ]);
    expect(missing(source, { 'admin.posts_other': '{count} articles' }, 'fr').map((w) => w.key)).toEqual(['site.menu', 'admin.hi']);
  });

  test('keeps a draft only with the English places', () => {
    expect(accept({ key: 'admin.hi', english: 'Hello, {name}' }, 'Bonjour, {name}')).toEqual({ 'admin.hi': 'Bonjour, {name}' });
    expect(accept({ key: 'admin.hi', english: 'Hello, {name}' }, 'Bonjour, {nom}')).toEqual({});
    const posts = { key: 'admin.posts', english: { one: '1 post', other: '{count} posts' }, forms: ['one', 'many', 'other'] as const };
    expect(accept({ ...posts, forms: [...posts.forms] }, { one: 'un article', many: '{count} d’articles', other: '{count} articles' })).toEqual({ 'admin.posts_one': 'un article', 'admin.posts_many': '{count} d’articles', 'admin.posts_other': '{count} articles' });
    expect(accept({ ...posts, forms: [...posts.forms] }, { one: 'un article', other: '{count} articles' })).toEqual({});
    expect(accept({ ...posts, forms: [...posts.forms] }, { one: 'un', many: 'x', other: 'articles' })).toEqual({});
  });

  test("never replaces a person's translation, and keeps the English order", () => {
    expect(Object.entries(merged(source, { 'admin.hi': 'Salut, {name}' }, { 'admin.hi': 'Bonjour, {name}', 'site.menu': 'Menu' }))).toEqual([
      ['site.menu', 'Menu'],
      ['admin.hi', 'Salut, {name}'],
    ]);
  });

  test('reads a file Weblate wrote nested', () => {
    expect(flatKeys({ site: { menu: 'Menu' }, admin: { posts_one: 'x' } })).toEqual({ 'site.menu': 'Menu', 'admin.posts_one': 'x' });
  });
});
