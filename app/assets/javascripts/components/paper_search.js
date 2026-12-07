// Typo-tolerant publication search. Every query word must match the paper's
// title, venue, year, authors, awards, topics or takeaway, in any order. A word
// that matches nothing exactly anywhere in the corpus is treated as a typo and
// matched to words within one or two edits ("privcy" finds "privacy"), so a
// correctly spelled word never pulls in look-alikes ("data" never finds "date").
// Results rank title matches first, then other exact matches, then close matches,
// each newest first. Plain ES5: Sprockets serves this file untranspiled, and Node
// loads it for test/javascript/paper_search.test.js.
var PaperSearch = (function() {
  var STOPWORDS = { a: 1, an: 1, and: 1, at: 1, by: 1, for: 1, from: 1, in: 1, of: 1, on: 1, or: 1, the: 1, to: 1, vs: 1, with: 1 };
  var GROUPS = ['title', 'title', 'other', 'close', 'close'];
  var cache = typeof WeakMap === 'function' ? new WeakMap() : null;

  function normalize(text) {
    return String(text == null ? '' : text)
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/['‘’`]/g, '')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  }

  function tokenize(query) {
    var words = normalize(query).split(' ').filter(Boolean);
    var meaningful = words.filter(function(w) { return !STOPWORDS[w]; });
    return meaningful.length ? meaningful : words;
  }

  function fieldsOf(paper) {
    var hit = cache && cache.get(paper);
    if (hit) return hit;
    var title = ' ' + normalize(paper.title) + ' ';
    var other = ' ' + normalize([
      paper.venue || (paper.arxiv_url ? 'arXiv' : ''),
      paper.year,
      (paper.authors || []).map(function(a) { return a.name; }).join(' '),
      (paper.awards || []).map(function(a) { return a.body; }).join(' '),
      paper.tags,
      paper.summary
    ].join(' ')) + ' ';
    var fields = { title: title, other: other, words: null };
    if (cache) cache.set(paper, fields);
    return fields;
  }

  function wordsOf(fields) {
    if (!fields.words) {
      fields.words = {
        title: fields.title.trim().split(' ').filter(Boolean),
        other: fields.other.trim().split(' ').filter(Boolean)
      };
    }
    return fields.words;
  }

  // Short words match only at the start of a word, so "ai" never matches "said";
  // longer ones match anywhere, so "fake" still finds "deepfakes".
  function hasExact(text, token) {
    return text.indexOf(token.length <= 3 ? ' ' + token : token) !== -1;
  }

  function maxEdits(token) {
    if (/[0-9]/.test(token) || token.length < 4) return 0;
    return token.length < 8 ? 1 : 2;
  }

  // Optimal string alignment distance (a transposition counts as one edit),
  // giving up as soon as it must exceed `max`.
  function editDistance(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    var prev2 = null, prev = [], cur, i, j;
    for (j = 0; j <= b.length; j++) prev[j] = j;
    for (i = 1; i <= a.length; i++) {
      cur = [i];
      var rowMin = i;
      for (j = 1; j <= b.length; j++) {
        var cost = a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1;
        var d = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
        if (prev2 && i > 1 && j > 1 && a.charAt(i - 1) === b.charAt(j - 2) && a.charAt(i - 2) === b.charAt(j - 1)) {
          d = Math.min(d, prev2[j - 2] + 1);
        }
        cur[j] = d;
        if (d < rowMin) rowMin = d;
      }
      if (rowMin > max) return max + 1;
      prev2 = prev;
      prev = cur;
    }
    return prev[b.length];
  }

  // A close word is within the edit budget, or (for a word still being typed)
  // its first letters are: "surviel" matches "surveillance".
  function hasClose(words, token, max) {
    for (var i = 0; i < words.length; i++) {
      var w = words[i];
      if (editDistance(token, w, max) <= max) return true;
      if (token.length >= 5 && w.length > token.length && editDistance(token, w.slice(0, token.length), max) <= max) return true;
    }
    return false;
  }

  function inCorpus(corpus, token) {
    for (var i = 0; i < corpus.length; i++) {
      var f = fieldsOf(corpus[i]);
      if (hasExact(f.title, token) || hasExact(f.other, token)) return true;
    }
    return false;
  }

  // 0: whole query in the title · 1: every word in the title · 2: every word
  // somewhere · 3: close match within the title · 4: close match anywhere.
  function tierOf(paper, phrase, plan) {
    var f = fieldsOf(paper);
    var allInTitle = true, close = false;
    for (var i = 0; i < plan.length; i++) {
      var p = plan[i];
      if (p.fuzzy) {
        var words = wordsOf(f);
        if (hasClose(words.title, p.token, p.max)) { close = true; continue; }
        if (hasClose(words.other, p.token, p.max)) { close = true; allInTitle = false; continue; }
        return null;
      }
      if (hasExact(f.title, p.token)) continue;
      if (hasExact(f.other, p.token)) { allInTitle = false; continue; }
      return null;
    }
    if (close) return allInTitle ? 3 : 4;
    if (f.title.indexOf(' ' + phrase) !== -1) return 0;
    return allInTitle ? 1 : 2;
  }

  // Returns [{paper, tier, group}] for every paper matching `query`, best first.
  // `corpus` (default: `papers`) decides which words count as typos.
  function rank(papers, query, corpus) {
    var tokens = tokenize(query);
    if (!tokens.length) return [];
    var pool = corpus || papers;
    var plan = tokens.map(function(token) {
      var max = maxEdits(token);
      return { token: token, fuzzy: max > 0 && !inCorpus(pool, token), max: max };
    });
    var phrase = normalize(query);
    var results = [];
    papers.forEach(function(paper) {
      var tier = tierOf(paper, phrase, plan);
      if (tier !== null) results.push({ paper: paper, tier: tier, group: GROUPS[tier] });
    });
    return results.sort(function(a, b) {
      return a.tier - b.tier || b.paper.year - a.paper.year || b.paper.id - a.paper.id;
    });
  }

  return { rank: rank, normalize: normalize };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = PaperSearch;
