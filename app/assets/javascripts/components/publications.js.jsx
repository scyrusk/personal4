// The publications list: search, topic and award chips, More filters (a panel
// on desktop, a sheet on phones), sort, the first 25 papers with Show all, and
// paper cards with PDF / Cite / More and a Takeaway side. Paper data arrives
// in the props (Paper#list_props), so the list renders without a request.
// Filter state lives in the URL with the parameters PaperCatalog reads on the
// server: q, topic, method, award, author, year, sort, all, preprints.

var PUBS_PAGE = 25;
var PHONE_QUERY = '(max-width: 768px)';

function pubsSlug(label) {
  return String(label || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

function hasAuthor(paper, slug) {
  return paper.authors.some(function(a) { return pubsSlug(a.name) === slug; });
}

function pubsTags(paper) {
  return String(paper.tags || '').split(';').map(function(t) { return t.trim().toLowerCase(); }).filter(Boolean);
}

function hasAnyTag(paper, labels) {
  var tags = pubsTags(paper);
  return labels.some(function(l) { return tags.indexOf(l.toLowerCase()) !== -1; });
}

function newestFirst(a, b) {
  return b.year - a.year || b.id - a.id;
}

function mostDownloadedFirst(a, b) {
  return b.downloads - a.downloads || newestFirst(a, b);
}

function plural(n, one, many) {
  return n + ' ' + (n === 1 ? one : (many || one + 's'));
}

function Icon(props) {
  return (
    <svg className={'icon' + (props.className ? ' ' + props.className : '')} aria-hidden="true" focusable="false">
      <use href={'#i-' + props.name} />
    </svg>
  );
}

// "CHI 2026 · ACM Conference on Human Factors In Computing Systems"
function venueLine(paper) {
  var lead = paper.venueShort ? paper.venueShort + ' ' + paper.year : (paper.arxiv_url && !paper.venueLong ? 'arXiv ' + paper.year : String(paper.year));
  return paper.venueLong ? lead + ' · ' + paper.venueLong : lead;
}

function shortTitle(paper) {
  return paper.title.split(':')[0];
}

// ── Citations ───────────────────────────────────────────────
function lastFirst(name) {
  var parts = name.trim().split(/\s+/);
  return parts.length < 2 ? name : parts[parts.length - 1] + ', ' + parts.slice(0, -1).join(' ');
}

function lastInitials(name) {
  var parts = name.trim().split(/\s+/);
  if (parts.length < 2) return name;
  return parts[parts.length - 1] + ', ' + parts.slice(0, -1).map(function(p) { return p.charAt(0).toUpperCase() + '.'; }).join(' ');
}

// BibTeX must compile anywhere: transliterate to plain ASCII
function asciiBibtex(text) {
  var s = String(text || '');
  if (s.normalize) s = s.normalize('NFKD').replace(/[̀-ͯ]/g, '');
  s = s.replace(/[‘’ʼ]/g, "'").replace(/[“”]/g, '"')
    .replace(/–/g, '--').replace(/—/g, '---').replace(/…/g, '...').replace(/ /g, ' ');
  return s.replace(/[^\x20-\x7e\n]/g, '');
}

function citationKey(paper) {
  var first = (paper.authors[0] ? paper.authors[0].name : 'unknown').trim().split(/\s+/).pop().toLowerCase().replace(/[^a-z]/g, '');
  var word = (asciiBibtex(paper.title).match(/[A-Za-z]{3,}/) || ['paper'])[0].toLowerCase();
  return first + paper.year + word;
}

function citeVenueName(paper) {
  return paper.venue || (paper.arxiv_url ? 'arXiv' : '');
}

function buildBibTeX(paper) {
  if (paper.bibtex) return paper.bibtex;
  var fields = [['author', paper.authors.map(function(a) { return a.name; }).join(' and ')], ['title', '{' + paper.title + '}']];
  if (paper.venue) fields.push(['booktitle', paper.venue]);
  else if (paper.arxiv_id) fields.push(['eprint', paper.arxiv_id], ['archivePrefix', 'arXiv']);
  fields.push(['year', paper.year]);
  if (paper.doi) fields.push(['doi', paper.doi]);
  if (!paper.venue && paper.arxiv_url) fields.push(['url', paper.arxiv_url]);
  var width = Math.max.apply(null, fields.map(function(f) { return f[0].length; }));
  var body = fields.map(function(f) { return '  ' + f[0] + new Array(width - f[0].length + 1).join(' ') + ' = {' + f[1] + '}'; }).join(',\n');
  return asciiBibtex('@' + (paper.venue ? 'inproceedings' : 'misc') + '{' + citationKey(paper) + ',\n' + body + '\n}');
}

function buildAPA(paper) {
  var names = paper.authors.map(function(a) { return lastInitials(a.name); });
  var authors = names.length === 1 ? names[0]
    : names.length <= 20 ? names.slice(0, -1).join(', ') + ', & ' + names[names.length - 1]
    : names.slice(0, 19).join(', ') + ', ... ' + names[names.length - 1];
  if (!paper.venue && paper.arxiv_url) {
    return authors + ' (' + paper.year + '). ' + paper.title + ' [Preprint]. arXiv. ' + paper.arxiv_url;
  }
  return authors + ' (' + paper.year + '). ' + paper.title + '.' + (paper.venue ? ' ' + paper.venue + '.' : '') +
    (paper.doi ? ' https://doi.org/' + paper.doi : '');
}

function buildRIS(paper) {
  var lines = [paper.venue ? 'TY  - CONF' : 'TY  - UNPB'];
  paper.authors.forEach(function(a) { lines.push('AU  - ' + lastFirst(a.name)); });
  lines.push('TI  - ' + paper.title);
  if (citeVenueName(paper)) lines.push('T2  - ' + citeVenueName(paper));
  lines.push('PY  - ' + paper.year);
  if (paper.doi) lines.push('DO  - ' + paper.doi);
  if (paper.arxiv_url) lines.push('UR  - ' + paper.arxiv_url);
  lines.push('ER  - ');
  return lines.join('\n');
}

function scholarSearchUrl(paper) {
  return 'https://scholar.google.com/scholar?q=' + encodeURIComponent('"' + paper.title + '"');
}

// The other ways to get a paper, in the More menu. Items without a source are left out.
function moreItems(paper) {
  var items = [];
  if (paper.pdfUrl) items.push({ label: 'Download PDF', href: paper.pdfUrl, download: true });
  if (paper.publisherUrl) items.push({ label: paper.publisherIsDoi ? 'Publisher page (DOI)' : 'Publisher page', href: paper.publisherUrl });
  if (paper.arxiv_url) items.push({ label: 'arXiv version', href: paper.arxiv_url });
  if (paper.slidesUrl) items.push({ label: 'Slides', href: paper.slidesUrl });
  if (paper.talkUrl) items.push({ label: 'Talk recording', href: paper.talkUrl });
  if (paper.videoUrl) items.push({ label: 'Video', href: paper.videoUrl });
  items.push({ label: 'Search Google Scholar', href: scholarSearchUrl(paper) });
  return items;
}

// The primary way to open the paper: the hosted PDF, else arXiv, else the publisher
function openLink(paper) {
  if (paper.pdfUrl) return { label: 'PDF', href: paper.pdfUrl, name: 'PDF of ' + paper.title + ', opens in a new tab' };
  if (paper.arxiv_url) return { label: 'arXiv', href: paper.arxiv_url, name: paper.title + ' on arXiv, opens in a new tab' };
  if (paper.publisherUrl) return { label: 'Paper', href: paper.publisherUrl, name: paper.title + ' on the publisher’s site, opens in a new tab' };
  return null;
}

// Keeps Tab inside a dialog
function trapTab(e, container) {
  if (e.key !== 'Tab' || !container) return;
  var focusable = container.querySelectorAll('button:not([disabled]), a[href], select, input, [tabindex="0"]');
  if (!focusable.length) return;
  var first = focusable[0], last = focusable[focusable.length - 1];
  if (e.shiftKey && (document.activeElement === first || document.activeElement === container.querySelector('[tabindex="-1"]'))) {
    e.preventDefault(); last.focus();
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault(); first.focus();
  }
}

// ── Menu (desktop) and sheet (phone) ────────────────────────
// A menu button's popup: role=menu under the button on desktop; a modal
// bottom sheet on phones. Arrow keys move between items; Esc closes and returns
// focus to the button (the parent does that in onClose).
class PaperMenu extends React.Component {
  constructor(props) {
    super(props);
    this.ref = React.createRef();
    this.titleRef = React.createRef();
    this.onKeyDown = this.onKeyDown.bind(this);
    this.onDocClick = this.onDocClick.bind(this);
  }

  componentDidMount() {
    if (this.props.phone) {
      document.body.style.overflow = 'hidden';
      if (this.titleRef.current) this.titleRef.current.focus();
    } else {
      var first = this.ref.current && this.ref.current.querySelector('[role="menuitem"]');
      if (first) first.focus();
      document.addEventListener('mousedown', this.onDocClick);
    }
  }

  componentWillUnmount() {
    document.body.style.overflow = '';
    document.removeEventListener('mousedown', this.onDocClick);
  }

  onDocClick(e) {
    if (this.ref.current && !this.ref.current.contains(e.target) && !(this.props.anchor && this.props.anchor.contains(e.target))) {
      this.props.onClose(false);
    }
  }

  onKeyDown(e) {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); this.props.onClose(true); return; }
    if (this.props.phone) { trapTab(e, this.ref.current); return; }
    if (e.key === 'Tab') { this.props.onClose(false); return; }
    var items = Array.prototype.slice.call(this.ref.current.querySelectorAll('[role="menuitem"]'));
    var i = items.indexOf(document.activeElement);
    var next = null;
    if (e.key === 'ArrowDown') next = items[(i + 1) % items.length];
    if (e.key === 'ArrowUp') next = items[(i - 1 + items.length) % items.length];
    if (e.key === 'Home') next = items[0];
    if (e.key === 'End') next = items[items.length - 1];
    if (next) { e.preventDefault(); next.focus(); }
  }

  renderItem(item, i, phone) {
    var self = this;
    var role = phone ? undefined : 'menuitem';
    if (item.href) {
      return (
        <a key={i} className="menu-item" role={role} href={item.href} download={item.download ? '' : undefined}
          target={item.download ? undefined : '_blank'} rel="noopener"
          aria-label={item.download ? undefined : item.label + ' (opens in a new tab)'}
          onClick={function() { self.props.onClose(false); }}>
          {item.label}
        </a>
      );
    }
    return (
      <button key={i} type="button" className="menu-item" role={role} onClick={item.onSelect}>
        {item.label}
      </button>
    );
  }

  render() {
    var self = this;
    var p = this.props;
    if (p.phone) {
      // Portaled to <body>: the card's 3-D flip transform would otherwise
      // become the sheet's positioning frame instead of the viewport
      return ReactDOM.createPortal(
        <div className="sheet-overlay" onMouseDown={function(e) { if (e.target === e.currentTarget) p.onClose(true); }}>
          <div className="sheet" role="dialog" aria-modal="true" aria-labelledby={p.id + '-title'} ref={this.ref} onKeyDown={this.onKeyDown}>
            <div className="sheet-head">
              <h2 className="sheet-title" id={p.id + '-title'} tabIndex="-1" ref={this.titleRef}>{p.title}</h2>
              <button type="button" className="icon-btn" aria-label={'Close ' + p.title.toLowerCase()} onClick={function() { p.onClose(true); }}>
                <Icon name="x" className="icon-18" />
              </button>
            </div>
            <p className="sheet-sub">{p.paper.title} · {p.paper.venueShort ? p.paper.venueShort + ' ' + p.paper.year : p.paper.year}</p>
            <div>{p.items.map(function(item, i) { return self.renderItem(item, i, true); })}</div>
            {p.confirm && <p className="confirm" role="status"><Icon name="check" />{p.confirm}</p>}
          </div>
        </div>,
        document.body
      );
    }
    return (
      <div className="menu" role="menu" id={p.id} aria-label={p.title} ref={this.ref} onKeyDown={this.onKeyDown}>
        {p.items.map(function(item, i) { return self.renderItem(item, i, false); })}
      </div>
    );
  }
}

// ── One paper ──────────────────────────────────────────────
class PaperItem extends React.Component {
  constructor(props) {
    super(props);
    this.state = { flipped: false, menu: null, confirm: null };
    this.citeBtn = { front: React.createRef(), back: React.createRef() };
    this.moreBtn = { front: React.createRef(), back: React.createRef() };
    this.takeawayBtn = { front: React.createRef(), phone: React.createRef() };
    this.backBtn = { desktop: React.createRef(), phone: React.createRef() };
    this.titleRef = React.createRef();
    this.flip = this.flip.bind(this);
    this.onKeyDown = this.onKeyDown.bind(this);
  }

  componentWillUnmount() {
    clearTimeout(this.confirmTimer);
  }

  focusTitle() {
    if (this.titleRef.current) this.titleRef.current.focus({ preventScroll: true });
  }

  visible(el) {
    return el && el.offsetParent !== null;
  }

  flip(on) {
    var self = this;
    this.setState({ flipped: on, menu: null }, function() {
      // Focus moves to the control that turns the card back, on whichever side shows
      var refs = on ? [self.backBtn.desktop, self.backBtn.phone] : [self.takeawayBtn.front, self.takeawayBtn.phone];
      var target = refs.map(function(r) { return r.current; }).filter(function(el) { return self.visible(el); })[0];
      if (target) target.focus({ preventScroll: true });
    });
  }

  onKeyDown(e) {
    if (e.key === 'Escape' && this.state.flipped && !this.state.menu) {
      e.preventDefault();
      this.flip(false);
    }
  }

  openMenu(kind, face) {
    this.setState({ menu: this.state.menu && this.state.menu.kind === kind ? null : { kind: kind, face: face }, confirm: null });
  }

  closeMenu(returnFocus) {
    var menu = this.state.menu;
    this.setState({ menu: null });
    if (returnFocus && menu) {
      var ref = (menu.kind === 'cite' ? this.citeBtn : this.moreBtn)[menu.face];
      if (ref.current) ref.current.focus();
    }
  }

  confirm(text, keepSheetOpen) {
    var self = this;
    var menu = this.state.menu;
    this.setState({ confirm: text, menu: keepSheetOpen ? menu : null }, function() {
      if (!keepSheetOpen && menu) {
        var ref = (menu.kind === 'cite' ? self.citeBtn : self.moreBtn)[menu.face];
        if (ref.current) ref.current.focus();
      }
    });
    clearTimeout(this.confirmTimer);
    this.confirmTimer = setTimeout(function() { self.setState({ confirm: null }); }, 3000);
  }

  copy(text, message) {
    var self = this;
    var phone = this.props.phone;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function() { self.confirm(message, phone); }, function() {
        self.confirm('Couldn’t copy. Your browser blocked the clipboard.', phone);
      });
    }
  }

  downloadRIS() {
    var paper = this.props.paper;
    var blob = new Blob([buildRIS(paper)], { type: 'application/x-research-info-systems' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = citationKey(paper) + '.ris';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function() { URL.revokeObjectURL(url); }, 1000);
    this.confirm('RIS file downloaded.', this.props.phone);
  }

  citeItems() {
    var self = this;
    var paper = this.props.paper;
    return [
      { label: 'Copy BibTeX', onSelect: function() { self.copy(buildBibTeX(paper), 'BibTeX copied.'); } },
      { label: 'Copy APA citation', onSelect: function() { self.copy(buildAPA(paper), 'APA citation copied.'); } },
      { label: 'Download RIS file', onSelect: function() { self.downloadRIS(); } }
    ];
  }

  renderMenuButton(kind, label, face) {
    var self = this;
    var menu = this.state.menu;
    var open = !!(menu && menu.kind === kind && menu.face === face);
    var refs = kind === 'cite' ? this.citeBtn : this.moreBtn;
    var id = 'paper-' + this.props.paper.id + '-' + kind;
    return (
      <div className="menu-wrap">
        <button type="button" className="btn" ref={refs[face]} aria-haspopup={this.props.phone ? 'dialog' : 'menu'}
          aria-expanded={open} aria-controls={open && !this.props.phone ? id : undefined}
          onClick={function() { self.openMenu(kind, face); }}>
          {label}<Icon name={open && !this.props.phone ? 'chevron-up' : 'chevron-down'} />
        </button>
        {open && (
          <PaperMenu id={id} phone={this.props.phone} paper={this.props.paper}
            title={kind === 'cite' ? 'Cite this paper' : 'Other ways to get this paper'}
            items={kind === 'cite' ? this.citeItems() : moreItems(this.props.paper)}
            anchor={refs[face].current} confirm={this.props.phone ? this.state.confirm : null}
            onClose={function(returnFocus) { self.closeMenu(returnFocus); }} />
        )}
      </div>
    );
  }

  renderActions(face) {
    var self = this;
    var paper = this.props.paper;
    var link = openLink(paper);
    return (
      <div className="paper-actions">
        {link && (
          <a className="btn" href={link.href} target="_blank" rel="noopener" aria-label={link.name}>
            {link.label}<Icon name="arrow-up-right" />
          </a>
        )}
        {this.renderMenuButton('cite', 'Cite', face)}
        {this.renderMenuButton('more', 'More', face)}
        {paper.summary && face === 'front' && (
          <span className="takeaway-slot">
            <button type="button" className="text-btn" ref={this.takeawayBtn.front} aria-expanded={false}
              onClick={function() { self.flip(true); }}>
              Takeaway
            </button>
          </span>
        )}
        {face === 'back' && (
          <span className="takeaway-slot">
            <button type="button" className="text-btn" ref={this.backBtn.desktop} onClick={function() { self.flip(false); }}>
              Back to details
            </button>
          </span>
        )}
      </div>
    );
  }

  renderConfirm() {
    if (!this.state.confirm || this.props.phone) return null;
    return <p className="confirm" role="status"><Icon name="check" />{this.state.confirm}</p>;
  }

  render() {
    var self = this;
    var paper = this.props.paper;
    var flipped = this.state.flipped;
    var hiddenFront = flipped ? { inert: '', 'aria-hidden': 'true' } : {};
    var hiddenBack = flipped ? {} : { inert: '', 'aria-hidden': 'true' };
    var TitleTag = this.props.headingLevel || 'h4';
    var badges = (paper.awards || []).map(function(a) { return { label: a.body, status: false }; });
    if (paper.status === 'preprint') badges.push({ label: 'Pre-print', status: true });
    if (paper.status === 'camera_ready') badges.push({ label: 'Camera-ready, not yet published', status: true });

    return (
      <article id={paper.anchor} aria-labelledby={'paper-' + paper.id + '-title'} onKeyDown={this.onKeyDown}
        className={'paper' + (flipped ? ' is-flipped' : '') + (this.state.menu && !this.props.phone ? ' has-menu' : '') + (this.props.highlighted ? ' is-highlighted' : '')}>
        <div className="paper-flip">
          <div className="paper-face paper-front" {...hiddenFront}>
            {paper.thumbnail
              ? <img className="paper-thumb" src={paper.thumbnail} srcSet={paper.thumbnailSrcset || undefined} sizes="150px" alt="" loading="lazy" decoding="async" width="150" height="150" />
              : <span className="paper-thumb paper-thumb-empty" aria-hidden="true"></span>}
            <div className="paper-body">
              {badges.length > 0 && (
                <div className="badges">
                  {badges.map(function(b, i) {
                    return <span key={i} className={'badge' + (b.status ? ' badge-status' : '')}>{b.label}</span>;
                  })}
                </div>
              )}
              <TitleTag className="paper-title" id={'paper-' + paper.id + '-title'} tabIndex="-1" ref={this.titleRef}>{paper.title}</TitleTag>
              <p className="paper-authors">{paper.authors.map(function(a) { return a.name; }).join(', ')}</p>
              <p className="paper-venue">{venueLine(paper)}</p>
              {paper.summary && (
                <div className="takeaway-line">
                  <button type="button" className="text-btn" style={{ paddingLeft: 0 }} ref={this.takeawayBtn.phone} aria-expanded={false}
                    onClick={function() { self.flip(true); }}>
                    Takeaway
                  </button>
                </div>
              )}
              {this.renderActions('front')}
              {!flipped && this.renderConfirm()}
            </div>
          </div>
          {paper.summary && (
            <div className="paper-face paper-back" {...hiddenBack}>
              <p className="takeaway-label">Takeaway</p>
              <p className="takeaway-text">{paper.summary}</p>
              <p className="takeaway-source">{shortTitle(paper)} · {paper.venueShort ? paper.venueShort + ' ' + paper.year : paper.year}</p>
              <div className="takeaway-line">
                <button type="button" className="text-btn" style={{ paddingLeft: 0 }} ref={this.backBtn.phone} onClick={function() { self.flip(false); }}>
                  Back to details
                </button>
              </div>
              {this.renderActions('back')}
              {flipped && this.renderConfirm()}
            </div>
          )}
        </div>
      </article>
    );
  }
}

// ── The list ───────────────────────────────────────────────
class Publications extends React.Component {
  constructor(props) {
    super(props);
    this.state = Object.assign(this.stateFromUrl(), {
      panelOpen: false,
      sheetOpen: false,
      phone: typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(PHONE_QUERY).matches : false,
      highlight: null,
      announced: ''
    });
    this.itemRefs = {};
    this.searchRef = React.createRef();
    this.panelRef = React.createRef();
    this.panelBtnRef = React.createRef();
    this.sheetRef = React.createRef();
    this.sheetTitleRef = React.createRef();
    this.sheetBtnRef = React.createRef();
    this.resultsRef = React.createRef();
    this.onPopState = this.onPopState.bind(this);
    this.onReveal = this.onReveal.bind(this);
    this.onAwards = this.onAwards.bind(this);
    this.onAuthor = this.onAuthor.bind(this);
    this.onDocMouseDown = this.onDocMouseDown.bind(this);
    this.onMedia = this.onMedia.bind(this);
  }

  // ── URL state ──
  stateFromUrl() {
    var params = new URLSearchParams(window.location.search);
    var topics = this.props.topics, methods = this.props.methods;
    var pick = function(value, labels) {
      var slugs = String(value || '').split(',').filter(Boolean);
      return labels.filter(function(l) { return slugs.indexOf(pubsSlug(l)) !== -1; });
    };
    var state = {
      query: params.get('q') || '',
      topics: pick(params.get('topic'), topics),
      methods: pick(params.get('method'), methods),
      award: params.get('award') === '1',
      author: this.knownAuthor(params.get('author')),
      year: /^\d{4}$/.test(params.get('year') || '') ? parseInt(params.get('year'), 10) : null,
      sort: params.get('sort') === 'downloads' ? 'downloads' : 'newest',
      showAll: params.get('all') === '1' || params.get('view') === 'all' || parseInt(params.get('page') || '1', 10) > 1,
      preprints: params.get('preprints') === 'on' || params.get('status') === 'preprint'
    };
    // Older links: ?tag=award-winning and ?tag=<topic slug>
    var tag = params.get('tag');
    if (tag === 'award-winning') state.award = true;
    else if (tag) state.topics = state.topics.concat(pick(tag, topics).filter(function(t) { return state.topics.indexOf(t) === -1; }));
    return state;
  }

  // An author slug from the URL ("isadora-krsek"), if some paper has that author
  knownAuthor(slug) {
    return slug && this.props.papers.some(function(p) { return hasAuthor(p, slug); }) ? slug : null;
  }

  authorName(slug) {
    var name = null;
    this.props.papers.some(function(p) {
      var match = p.authors.filter(function(a) { return pubsSlug(a.name) === slug; })[0];
      if (match) name = match.name;
      return !!match;
    });
    return name;
  }

  queryString(s) {
    var params = new URLSearchParams();
    if (s.query.trim()) params.set('q', s.query.trim());
    if (s.topics.length) params.set('topic', s.topics.map(pubsSlug).join(','));
    if (s.methods.length) params.set('method', s.methods.map(pubsSlug).join(','));
    if (s.award) params.set('award', '1');
    if (s.author) params.set('author', s.author);
    if (s.year) params.set('year', String(s.year));
    if (s.sort === 'downloads') params.set('sort', 'downloads');
    if (s.showAll) params.set('all', '1');
    if (s.preprints) params.set('preprints', 'on');
    var q = params.toString();
    return q ? '?' + q : '';
  }

  syncUrl(push, hash) {
    // A paper's hash always lives on /publications, where its card is
    var path = hash || window.location.pathname === '/' ? '/publications' : window.location.pathname;
    var url = path + this.queryString(this.state) + (hash || '');
    if (url === window.location.pathname + window.location.search + window.location.hash) return;
    if (push) window.history.pushState({}, '', url);
    else window.history.replaceState(window.history.state, '', url);
  }

  // Deliberate changes push a history entry so Back walks them; typing replaces
  update(change, push) {
    var self = this;
    this.setState(change, function() { self.syncUrl(push); });
  }

  // ── Lifecycle ──
  componentDidMount() {
    window.addEventListener('popstate', this.onPopState);
    window.addEventListener('publications:reveal', this.onReveal);
    window.addEventListener('publications:awards', this.onAwards);
    window.addEventListener('publications:author', this.onAuthor);
    document.addEventListener('mousedown', this.onDocMouseDown);
    if (window.matchMedia) {
      this.media = window.matchMedia(PHONE_QUERY);
      if (this.media.addEventListener) this.media.addEventListener('change', this.onMedia);
      else this.media.addListener(this.onMedia);
    }
    // A paper anchor in the address (/publications#privy-chi-2026) opens that card
    var hash = window.location.hash.slice(1);
    if (hash && this.props.papers.some(function(p) { return p.anchor === hash; })) this.reveal(hash, false);
  }

  componentWillUnmount() {
    window.removeEventListener('popstate', this.onPopState);
    window.removeEventListener('publications:reveal', this.onReveal);
    window.removeEventListener('publications:awards', this.onAwards);
    window.removeEventListener('publications:author', this.onAuthor);
    document.removeEventListener('mousedown', this.onDocMouseDown);
    if (this.media) {
      if (this.media.removeEventListener) this.media.removeEventListener('change', this.onMedia);
      else this.media.removeListener(this.onMedia);
    }
    clearTimeout(this.announceTimer);
    clearTimeout(this.highlightTimer);
  }

  componentDidUpdate(prevProps, prevState) {
    // The count is announced once typing pauses, not on every keystroke
    var self = this;
    var text = this.countText(this.compute());
    if (text !== this.lastCountText) {
      this.lastCountText = text;
      clearTimeout(this.announceTimer);
      this.announceTimer = setTimeout(function() { self.setState({ announced: text }); }, 300);
    }
    if (prevState.sheetOpen !== this.state.sheetOpen) document.body.style.overflow = this.state.sheetOpen ? 'hidden' : '';
  }

  onMedia(e) {
    this.setState({ phone: e.matches, panelOpen: false, sheetOpen: false });
  }

  onPopState() {
    var hash = window.location.hash.slice(1);
    this.setState(this.stateFromUrl());
    if (hash && this.props.papers.some(function(p) { return p.anchor === hash; })) this.reveal(hash, false);
  }

  onDocMouseDown(e) {
    if (!this.state.panelOpen) return;
    var inPanel = this.panelRef.current && this.panelRef.current.contains(e.target);
    var onButton = this.panelBtnRef.current && this.panelBtnRef.current.contains(e.target);
    if (!inPanel && !onButton) this.setState({ panelOpen: false });
  }

  // ── Reveal a paper (from a research-direction link or an anchor URL) ──
  onReveal(e) {
    this.reveal(e.detail.anchor, true);
  }

  // Clears search and filters, shows the paper (all papers if it's past the
  // first 25), scrolls to its card, focuses its title and highlights it for 2 s.
  reveal(anchor, push) {
    var self = this;
    var paper = this.props.papers.filter(function(p) { return p.anchor === anchor; })[0];
    if (!paper) return;
    var preprints = paper.status === 'preprint';
    var ordered = this.props.papers.filter(function(p) { return preprints || p.status !== 'preprint'; }).slice().sort(newestFirst);
    var index = ordered.indexOf(paper);
    this.setState({
      query: '', topics: [], methods: [], award: false, author: null, year: null, sort: 'newest',
      preprints: preprints, showAll: index >= PUBS_PAGE, panelOpen: false, sheetOpen: false, highlight: paper.id
    }, function() {
      self.syncUrl(push, '#' + anchor);
      var item = self.itemRefs[paper.id];
      var el = document.getElementById(anchor);
      if (el) el.scrollIntoView({ block: 'start', behavior: push ? 'smooth' : 'auto' });
      if (item) item.focusTitle();
      clearTimeout(self.highlightTimer);
      self.highlightTimer = setTimeout(function() { self.setState({ highlight: null }); }, 2000);
    });
  }

  // "See all award-winning papers": only the Award-winning filter on
  onAwards() {
    this.showOnly({ award: true });
  }

  // A student's "N papers" link: only that author's papers
  onAuthor(e) {
    var slug = this.knownAuthor(e.detail.author);
    if (slug) this.showOnly({ author: slug });
  }

  // Replaces search and filters with one filter, then scrolls to the list
  showOnly(filter) {
    var self = this;
    var change = Object.assign({ query: '', topics: [], methods: [], award: false, author: null, year: null, showAll: false }, filter);
    this.setState(change, function() {
      self.syncUrl(true);
      var section = document.getElementById('publications');
      if (section) {
        var header = document.querySelector('.site-header');
        var top = section.getBoundingClientRect().top + window.pageYOffset - (header ? header.offsetHeight : 0);
        window.scrollTo({ top: top, behavior: 'smooth' });
      }
    });
  }

  // ── Filtering ──
  scope() {
    var preprints = this.state.preprints;
    return this.props.papers.filter(function(p) { return preprints || p.status !== 'preprint'; });
  }

  filterCount(s) {
    return s.topics.length + s.methods.length + (s.award ? 1 : 0) + (s.author ? 1 : 0) + (s.year ? 1 : 0) + (s.preprints ? 1 : 0);
  }

  compute() {
    var s = this.state;
    var scope = this.scope();
    var filtered = scope.filter(function(p) {
      if (s.topics.length && !hasAnyTag(p, s.topics)) return false;
      if (s.methods.length && !hasAnyTag(p, s.methods)) return false;
      if (s.award && !(p.awards && p.awards.length)) return false;
      if (s.author && !hasAuthor(p, s.author)) return false;
      if (s.year && p.year !== s.year) return false;
      return true;
    });
    var searching = !!s.query.trim();
    var ranked = searching
      ? PaperSearch.rank(filtered, s.query, scope)
      : filtered.slice().sort(newestFirst).map(function(p) { return { paper: p, group: null }; });
    // Sort only reorders; it never drops a match
    if (s.sort === 'downloads') {
      ranked = ranked.slice().sort(function(a, b) { return mostDownloadedFirst(a.paper, b.paper); });
    }
    var shown = s.showAll ? ranked : ranked.slice(0, PUBS_PAGE);
    return { scope: scope, ranked: ranked, shown: shown, searching: searching };
  }

  countText(result) {
    var total = result.ranked.length;
    if (total === 0) return '0 of ' + plural(result.scope.length, 'paper');
    return plural(total, 'paper') + ' · showing 1–' + result.shown.length;
  }

  // ── Actions ──
  toggleIn(list, label) {
    return list.indexOf(label) === -1 ? list.concat([label]) : list.filter(function(l) { return l !== label; });
  }

  clearFilters() {
    this.update({ topics: [], methods: [], award: false, author: null, year: null, preprints: false }, true);
  }

  closePanel(returnFocus) {
    this.setState({ panelOpen: false });
    if (returnFocus && this.panelBtnRef.current) this.panelBtnRef.current.focus();
  }

  openSheet() {
    var self = this;
    this.setState({ sheetOpen: true }, function() { if (self.sheetTitleRef.current) self.sheetTitleRef.current.focus(); });
  }

  closeSheet() {
    this.setState({ sheetOpen: false });
    if (this.sheetBtnRef.current) this.sheetBtnRef.current.focus();
  }

  setShowAll(on) {
    var self = this;
    this.update({ showAll: on }, true);
    if (!on && this.resultsRef.current && this.resultsRef.current.getBoundingClientRect().top < 0) {
      setTimeout(function() { self.resultsRef.current.scrollIntoView({ block: 'start' }); }, 0);
    }
  }

  // ── Rendering helpers ──
  counts() {
    var scope = this.scope();
    var count = function(labels) {
      var out = {};
      labels.forEach(function(l) { out[l] = scope.filter(function(p) { return hasAnyTag(p, [l]); }).length; });
      return out;
    };
    var years = {};
    scope.forEach(function(p) { years[p.year] = true; });
    return {
      topics: count(this.props.topics),
      methods: count(this.props.methods),
      award: scope.filter(function(p) { return p.awards && p.awards.length; }).length,
      preprints: this.props.papers.filter(function(p) { return p.status === 'preprint'; }).length,
      years: Object.keys(years).map(Number).sort(function(a, b) { return b - a; })
    };
  }

  chip(label, count, pressed, onClick) {
    return (
      <button key={label} type="button" className="chip" aria-pressed={pressed} aria-label={label + ', ' + plural(count, 'paper')} onClick={onClick}>
        {pressed && <Icon name="check" />}
        {label}<span className="chip-count">{count}</span>
      </button>
    );
  }

  topicChips(counts) {
    var self = this;
    return this.props.topics.map(function(t) {
      return self.chip(t, counts.topics[t], self.state.topics.indexOf(t) !== -1, function() { self.update({ topics: self.toggleIn(self.state.topics, t), showAll: false }, true); });
    });
  }

  methodChips(counts) {
    var self = this;
    return this.props.methods.map(function(m) {
      return self.chip(m, counts.methods[m], self.state.methods.indexOf(m) !== -1, function() { self.update({ methods: self.toggleIn(self.state.methods, m), showAll: false }, true); });
    });
  }

  awardChip(counts) {
    var self = this;
    return this.chip('Award-winning', counts.award, this.state.award, function() { self.update({ award: !self.state.award, showAll: false }, true); });
  }

  yearSelect(counts, id) {
    var self = this;
    return (
      <div className="field">
        <label className="filter-group-title" htmlFor={id}>Year</label>
        <select id={id} className="select" value={this.state.year || ''}
          onChange={function(e) { self.update({ year: e.target.value ? parseInt(e.target.value, 10) : null, showAll: false }, true); }}>
          <option value="">Any year</option>
          {counts.years.map(function(y) { return <option key={y} value={y}>{y}</option>; })}
        </select>
      </div>
    );
  }

  preprintSwitch(counts) {
    var self = this;
    if (!counts.preprints && !this.state.preprints) return null;
    return (
      <button type="button" className="switch-row" role="switch" aria-checked={this.state.preprints}
        onClick={function() { self.update({ preprints: !self.state.preprints }, true); }}>
        <span>Include pre-prints ({counts.preprints})</span>
        <span className="switch" aria-hidden="true"></span>
      </button>
    );
  }

  // Removable chips for the filters that are on. On desktop the chip row above
  // already shows topics and Award-winning, so only the author (set from a
  // student's link) and More-filters filters repeat.
  appliedChips(all) {
    var self = this;
    var s = this.state;
    var chips = [];
    if (s.author) chips.push({ label: 'Author: ' + this.authorName(s.author), remove: function() { self.update({ author: null }, true); } });
    if (all) {
      s.topics.forEach(function(t) { chips.push({ label: t, remove: function() { self.update({ topics: self.toggleIn(s.topics, t) }, true); } }); });
      if (s.award) chips.push({ label: 'Award-winning', remove: function() { self.update({ award: false }, true); } });
    }
    s.methods.forEach(function(m) { chips.push({ label: m, remove: function() { self.update({ methods: self.toggleIn(s.methods, m) }, true); } }); });
    if (s.year) chips.push({ label: String(s.year), remove: function() { self.update({ year: null }, true); } });
    if (s.preprints) chips.push({ label: 'Pre-prints included', remove: function() { self.update({ preprints: false }, true); } });
    if (!chips.length) return null;
    return (
      <div className="applied">
        <span className="applied-label">Filters:</span>
        {chips.map(function(c) {
          return (
            <button key={c.label} type="button" className="applied-chip" aria-label={'Remove filter: ' + c.label} onClick={c.remove}>
              {c.label}<Icon name="x" />
            </button>
          );
        })}
      </div>
    );
  }

  renderToolbar(counts) {
    var self = this;
    var s = this.state;
    var phone = s.phone;
    var moreCount = s.methods.length + (s.year ? 1 : 0) + (s.preprints ? 1 : 0);
    var allCount = this.filterCount(s);
    var sortSelect = (
      <select id="pubs-sort" className="select" value={s.sort} aria-label={phone ? 'Sort' : undefined}
        onChange={function(e) { self.update({ sort: e.target.value }, true); }}>
        <option value="newest">Newest first</option>
        <option value="downloads">Most downloaded</option>
      </select>
    );
    return (
      <div>
        <div className="pubs-toolbar">
          <div className="field field-grow">
            <label className="field-label" htmlFor="pubs-search">Search publications</label>
            <div className="input-wrap">
              <Icon name="search" className="icon-18" />
              <input id="pubs-search" ref={this.searchRef} className="input" type="search" autoComplete="off"
                placeholder="Title, author, topic or year" value={s.query}
                aria-describedby="pubs-search-help"
                onChange={function(e) { self.update({ query: e.target.value, showAll: false }, false); }} />
              {s.query && (
                <button type="button" className="input-clear" aria-label="Clear search"
                  onClick={function() { self.update({ query: '' }, true); if (self.searchRef.current) self.searchRef.current.focus(); }}>
                  <Icon name="x" className="icon-18" />
                </button>
              )}
            </div>
            <span id="pubs-search-help" className="sr-only">Searches titles, authors, venues, topics, years and takeaways. Close spellings count.</span>
          </div>
          {!phone && (
            <div className="field field-sort">
              <label className="field-label" htmlFor="pubs-sort">Sort</label>
              {sortSelect}
            </div>
          )}
        </div>
        {phone ? (
          <div className="pubs-phone-row">
            <button type="button" className="btn" ref={this.sheetBtnRef} aria-haspopup="dialog" aria-expanded={s.sheetOpen}
              onClick={function() { self.openSheet(); }}>
              {allCount ? 'Filters · ' + allCount : 'Filters'}<Icon name="sliders" />
            </button>
            {sortSelect}
          </div>
        ) : (
          <div className="chip-row" role="group" aria-labelledby="pubs-topic-label">
            <span className="chip-row-label" id="pubs-topic-label">Topic</span>
            {this.topicChips(counts)}
            <span className="chip-divider" aria-hidden="true"></span>
            {this.awardChip(counts)}
            <div className="more-filters">
              <button type="button" className="btn" ref={this.panelBtnRef} aria-expanded={s.panelOpen} aria-controls="pubs-more-filters"
                onClick={function() { self.setState({ panelOpen: !s.panelOpen }); }}>
                {moreCount ? 'More filters · ' + moreCount : 'More filters'}<Icon name={s.panelOpen ? 'chevron-up' : 'chevron-down'} />
              </button>
              {s.panelOpen && (
                <div className="filters-panel" id="pubs-more-filters" ref={this.panelRef} role="group" aria-label="More filters"
                  onKeyDown={function(e) { if (e.key === 'Escape') { e.preventDefault(); self.closePanel(true); } }}>
                  <div className="filter-group" role="group" aria-labelledby="pubs-method-label">
                    <span className="filter-group-title" id="pubs-method-label">Method</span>
                    <div className="chip-set">{this.methodChips(counts)}</div>
                  </div>
                  {this.yearSelect(counts, 'pubs-year')}
                  {this.preprintSwitch(counts)}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  renderSheet(counts, result) {
    var self = this;
    var s = this.state;
    var total = result.ranked.length;
    return (
      <div className="sheet-overlay" onMouseDown={function(e) { if (e.target === e.currentTarget) self.closeSheet(); }}>
        <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="pubs-sheet-title" ref={this.sheetRef}
          onKeyDown={function(e) { if (e.key === 'Escape') { e.preventDefault(); self.closeSheet(); } else trapTab(e, self.sheetRef.current); }}>
          <div className="sheet-head">
            <h2 className="sheet-title" id="pubs-sheet-title" tabIndex="-1" ref={this.sheetTitleRef}>Filters</h2>
            <button type="button" className="icon-btn" aria-label="Close filters" onClick={function() { self.closeSheet(); }}>
              <Icon name="x" className="icon-18" />
            </button>
          </div>
          <div className="filter-group" role="group" aria-labelledby="sheet-topic-label">
            <span className="filter-group-title" id="sheet-topic-label">Topic</span>
            <div className="chip-set">{this.topicChips(counts)}</div>
          </div>
          <div className="filter-group" role="group" aria-labelledby="sheet-method-label">
            <span className="filter-group-title" id="sheet-method-label">Method</span>
            <div className="chip-set">{this.methodChips(counts)}</div>
          </div>
          {this.yearSelect(counts, 'sheet-year')}
          <div className="filter-group" role="group" aria-labelledby="sheet-only-label">
            <span className="filter-group-title" id="sheet-only-label">Show only</span>
            <div className="chip-set">{this.awardChip(counts)}</div>
          </div>
          {this.preprintSwitch(counts)}
          <div className="sheet-actions">
            <button type="button" className="btn" onClick={function() { self.clearFilters(); }}>Clear filters</button>
            <button type="button" className="btn btn-primary" onClick={function() { self.closeSheet(); }}>
              {'Show ' + plural(total, 'paper')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  renderEmpty(result) {
    var self = this;
    var s = this.state;
    var names = s.topics.concat(s.methods, s.award ? ['Award-winning papers'] : [], s.author ? ['papers by ' + this.authorName(s.author)] : [], s.year ? [String(s.year)] : []);
    var filtered = this.filterCount(s) > 0;
    var where = names.length ? ' in ' + names.join(', ') : '';
    var title = s.query.trim() ? 'No papers match “' + s.query.trim() + '”' + where + '.' : 'No papers match these filters.';
    return (
      <div className="state-card">
        <h3 className="state-title">{title}</h3>
        <p className="state-body">
          {s.query.trim()
            ? 'Try different or fewer words.'
            : 'Remove a filter to see more papers.'}
        </p>
        <div className="state-actions">
          {filtered && (
            <button type="button" className="btn btn-primary" onClick={function() { self.clearFilters(); }}>
              {s.query.trim() ? 'Search all topics' : 'Clear filters'}
            </button>
          )}
          {s.query.trim() && (
            <button type="button" className="btn" onClick={function() { self.update({ query: '' }, true); if (self.searchRef.current) self.searchRef.current.focus(); }}>
              Clear search
            </button>
          )}
        </div>
      </div>
    );
  }

  renderItem(entry, headingLevel) {
    var self = this;
    var paper = entry.paper;
    return (
      <PaperItem key={paper.id} paper={paper} phone={this.state.phone} headingLevel={headingLevel}
        highlighted={this.state.highlight === paper.id}
        ref={function(el) { if (el) self.itemRefs[paper.id] = el; else delete self.itemRefs[paper.id]; }} />
    );
  }

  // Newest first: year headings. A search or Most downloaded: one list, with
  // typo matches under their own label.
  renderList(result) {
    var self = this;
    var s = this.state;
    if (s.sort === 'newest' && !result.searching) {
      var groups = [];
      result.shown.forEach(function(entry) {
        var last = groups[groups.length - 1];
        if (!last || last.year !== entry.paper.year) groups.push(last = { year: entry.paper.year, entries: [] });
        last.entries.push(entry);
      });
      return groups.map(function(g) {
        return (
          <section key={g.year} aria-labelledby={'year-' + g.year}>
            <h3 className="year-heading" id={'year-' + g.year}>{g.year}</h3>
            {g.entries.map(function(e) { return self.renderItem(e, 'h4'); })}
          </section>
        );
      });
    }
    var exact = [], close = [];
    result.shown.forEach(function(e) { (e.group === 'close' && s.sort === 'newest' ? close : exact).push(e); });
    return (
      <div>
        {exact.length > 0 && (
          <section aria-label={result.searching ? 'Search results' : 'Most downloaded first'}>
            {exact.map(function(e) { return self.renderItem(e, 'h3'); })}
          </section>
        )}
        {close.length > 0 && (
          <section aria-labelledby="pubs-close-label">
            <h3 className="group-heading" id="pubs-close-label">Close matches for {'“' + s.query.trim() + '”'}</h3>
            {close.map(function(e) { return self.renderItem(e, 'h4'); })}
          </section>
        )}
      </div>
    );
  }

  render() {
    var self = this;
    var s = this.state;
    var counts = this.counts();
    var result = this.compute();
    var total = result.ranked.length;
    var filtered = this.filterCount(s) > 0;
    var canShowAll = total > PUBS_PAGE;
    return (
      <div className="pubs">
        {this.renderToolbar(counts)}
        <div className="results-bar" ref={this.resultsRef}>
          <span className="results-count">{this.countText(result)}</span>
          <span>
            {canShowAll && (
              <button type="button" className="link-strong" onClick={function() { self.setShowAll(!s.showAll); }}>
                {s.showAll ? 'Show first ' + PUBS_PAGE : 'Show all ' + total}
              </button>
            )}
            {canShowAll && filtered && <span aria-hidden="true">{' '}</span>}
            {filtered && (
              <button type="button" className="link-strong" onClick={function() { self.clearFilters(); }}>Clear filters</button>
            )}
          </span>
        </div>
        <p className="sr-only" role="status" aria-live="polite">{s.announced}</p>
        {this.appliedChips(s.phone || total === 0)}
        {total === 0 ? this.renderEmpty(result) : (
          <div className="pubs-list">
            {this.renderList(result)}
            {canShowAll && !s.showAll && (
              <div className="show-all-row">
                <button type="button" className="btn" onClick={function() { self.setShowAll(true); }}>
                  {'Show all ' + total + ' papers'}
                </button>
              </div>
            )}
          </div>
        )}
        {s.sheetOpen && this.renderSheet(counts, result)}
      </div>
    );
  }
}
