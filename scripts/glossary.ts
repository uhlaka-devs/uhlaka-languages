/**
 * The admin's names for its things (ADR 0078, ADR 0137 d3), given to the AI's
 * first pass and kept as Weblate's glossary (`glossary.csv`), so every
 * screen calls a thing by one name in each language.
 */
export const GLOSSARY: { english: string; note: string }[] = [
  { english: 'page', note: 'one page of the site (Pages); not a web page in general' },
  { english: 'entry', note: 'one item of a content type, like a post, a product or an event' },
  { english: 'content type', note: 'a kind of entries the owner defines (Posts, Products, Events)' },
  { english: 'post', note: 'an entry of the built-in type Posts, a blog article' },
  { english: 'block', note: 'one piece of a page (a heading, a picture, a form); not a building block of code' },
  { english: 'section', note: 'a reusable group of blocks shown on several pages (the header, the footer, a pop-up)' },
  { english: 'layout', note: 'which sections surround a page' },
  { english: 'style', note: "the site's look: colours, fonts, spacing; never 'theme'" },
  { english: 'template', note: "the page an entry of a type is drawn with" },
  { english: 'ready-made', note: 'made by Uhlaka for the owner to start from (ready-made parts, ready-made sites)' },
  { english: 'draft', note: 'a change not yet published' },
  { english: 'publish', note: 'make visible to visitors' },
  { english: 'owner', note: 'the person who may do everything on the site' },
  { english: 'editor', note: 'a person who may change any content; also the visual editor of pages (context tells which)' },
  { english: 'author', note: 'a person who writes their own entries' },
  { english: 'visitor', note: 'someone who reads the site, with or without an account' },
  { english: 'member', note: 'a visitor with a membership level' },
  { english: 'extension', note: 'an add-on installed on the site; never plugin' },
  { english: 'media', note: "the site's library of pictures and files" },
  { english: 'shop, order, coupon, gift card', note: "the shop's usual words in that language's online shops" },
  { english: 'sign in, sign out', note: "the usual words of that language's apps" },
];
