// Run with `node --test test/javascript/`; test/integration/paper_search_js_test.rb runs it inside `bin/rails test`.
const test = require('node:test');
const assert = require('node:assert/strict');
const PaperSearch = require('../../app/assets/javascripts/components/paper_search.js');

function paper(id, year, title, extra) {
  return Object.assign({ id, year, title, venue: '', authors: [], awards: [], tags: '', summary: '' }, extra || {});
}

const PAPERS = [
  paper(1, 2026, 'Why Johnny Can’t Use Agents: Industry Aspirations vs. User Realities with AI Agents',
    { authors: [{ name: 'Pradyumna Shome' }, { name: 'Sauvik Das' }], venue: 'CAIS', tags: 'AI; Agents',
      summary: 'Users struggle with five usability barriers when working with AI agents.' }),
  paper(2, 2026, 'Do Vision-Language Models Respect Contextual Integrity in Location Disclosure?',
    { authors: [{ name: 'Ruixin Yang' }], venue: 'ICLR', tags: 'AI; Privacy' }),
  paper(3, 2026, 'Privy: Envisioning and Mitigating Privacy Risks for Consumer-facing AI Product Concepts',
    { authors: [{ name: 'Hao-Ping (Hank) Lee' }], venue: 'CHI', tags: 'AI; Privacy',
      awards: [{ body: 'Best Paper Honorable Mention' }] }),
  paper(4, 2024, 'Deepfakes, Phrenology, Surveillance, and More! A Taxonomy of AI Privacy Risks',
    { authors: [{ name: 'Hao-Ping (Hank) Lee' }], venue: 'CHI', tags: 'AI; Privacy' }),
  paper(5, 2023, 'Powering for Privacy: Improving User Trust in Smart Speaker Microphones',
    { authors: [{ name: 'Youngwook Do' }], venue: 'CSCW', tags: 'Privacy; Physical' }),
  paper(6, 2014, 'Increasing Security Sensitivity With Social Proof',
    { authors: [{ name: 'Sauvik Das' }], venue: 'CCS', tags: 'Social cybersecurity' }),
  paper(7, 2022, 'A Data-Driven Account of Agent Delegation',
    { authors: [{ name: 'Jane Doe' }], venue: 'SOUPS', tags: 'Agents' })
];

const ids = (list) => list.map((r) => r.paper.id);

test('an empty query matches nothing to rank', () => {
  assert.deepEqual(PaperSearch.rank(PAPERS, '   '), []);
});

test('exact title matches come before matches in other fields, each newest first', () => {
  // "privacy" is in the titles of 3, 4 and 5, and only in the topics of 2
  const ranked = PaperSearch.rank(PAPERS, 'privacy');
  assert.deepEqual(ids(ranked), [3, 4, 5, 2]);
  assert.deepEqual(ranked.map((r) => r.group), ['title', 'title', 'title', 'other']);
});

test('a title containing the whole phrase outranks one that has the words apart', () => {
  const list = [
    paper(10, 2026, 'Agents that respect privacy at home'),
    paper(11, 2020, 'Privacy agents for teams')
  ];
  assert.deepEqual(ids(PaperSearch.rank(list, 'privacy agents')), [11, 10]);
});

test('query words may appear in any order and in different fields', () => {
  // "lee" is an author, "taxonomy" is in the title
  assert.deepEqual(ids(PaperSearch.rank(PAPERS, 'lee taxonomy')), [4]);
});

test('punctuation, apostrophes, case and accents are ignored', () => {
  assert.deepEqual(ids(PaperSearch.rank(PAPERS, 'why johnny cant')), [1]);
  assert.deepEqual(ids(PaperSearch.rank(PAPERS, 'VISION LANGUAGE')), [2]);
  assert.deepEqual(ids(PaperSearch.rank(PAPERS, 'privacý')).length, 4);
});

test('a misspelled word finds close matches, labeled as such', () => {
  const ranked = PaperSearch.rank(PAPERS, 'johny');
  assert.deepEqual(ids(ranked), [1]);
  assert.equal(ranked[0].group, 'close');
  assert.deepEqual(ids(PaperSearch.rank(PAPERS, 'privcy')), [3, 4, 5, 2]);
  assert.deepEqual(ids(PaperSearch.rank(PAPERS, 'phrenolgy')), [4]);
  assert.deepEqual(ids(PaperSearch.rank(PAPERS, 'secuirty sensitivty')), [6]);
});

test('a typo in a word still being typed matches the start of longer words', () => {
  assert.deepEqual(ids(PaperSearch.rank(PAPERS, 'survei')), [4]);
  assert.deepEqual(ids(PaperSearch.rank(PAPERS, 'surviel')), [4]);
});

test('typos are only tolerated for words that match nothing exactly', () => {
  // "data" is in paper 7, so it must not also pull in "date" or "dark" look-alikes
  const list = PAPERS.concat([paper(8, 2021, 'Choosing a Date for Dark Patterns')]);
  assert.deepEqual(ids(PaperSearch.rank(list, 'data')), [7]);
});

test('numbers are never fuzzy', () => {
  assert.deepEqual(ids(PaperSearch.rank(PAPERS, '2023')), [5]);
  assert.deepEqual(PaperSearch.rank(PAPERS, '2019'), []);
});

test('short words match only at the start of a word', () => {
  // "ai" must not match "said", "maintain" or "Increasing"
  const list = [paper(20, 2020, 'Explaining what users said'), paper(21, 2021, 'AI helpers')];
  assert.deepEqual(ids(PaperSearch.rank(list, 'ai')), [21]);
});

test('words too short to fuzz must match exactly', () => {
  assert.deepEqual(PaperSearch.rank(PAPERS, 'xq'), []);
  assert.deepEqual(PaperSearch.rank(PAPERS, 'chx'), []);
});

test('common words do not have to match when other words do', () => {
  assert.deepEqual(ids(PaperSearch.rank(PAPERS, 'the taxonomy of risks')), [4]);
});

test('the takeaway, awards, venue and topics are searched', () => {
  assert.deepEqual(ids(PaperSearch.rank(PAPERS, 'usability barriers')), [1]);
  assert.deepEqual(ids(PaperSearch.rank(PAPERS, 'honorable mention')), [3]);
  assert.deepEqual(ids(PaperSearch.rank(PAPERS, 'cscw')), [5]);
  assert.deepEqual(ids(PaperSearch.rank(PAPERS, 'social cybersecurity')), [6]);
});

test('a pre-print with no venue is searchable as arXiv', () => {
  const list = [paper(30, 2026, 'A pre-print', { arxiv_url: 'https://arxiv.org/abs/1' })];
  assert.deepEqual(ids(PaperSearch.rank(list, 'arxiv')), [30]);
});

test('typo tolerance is decided over the corpus passed in, not just the papers searched', () => {
  // Searching only paper 5 for "agents": the word exists in the corpus, so no fuzzy look-alikes
  const subset = [paper(40, 2020, 'Agnets of change')];
  assert.deepEqual(PaperSearch.rank(subset, 'agents', PAPERS), []);
  assert.deepEqual(ids(PaperSearch.rank(subset, 'agents')), [40]);
});

test('every word of a multi-word query must match', () => {
  assert.deepEqual(PaperSearch.rank(PAPERS, 'privacy quantum'), []);
});
