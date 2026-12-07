// Behavior for the one-page site outside the publications list: the nav marks
// the section in view, section links scroll in place, /about-style URLs land
// on their section, the email Copy button, and research-direction links that
// open a paper's card in Publications (publications.js.jsx does the reveal).
(function() {
  'use strict';

  var SECTIONS = ['about', 'recruiting', 'students', 'publications'];

  function headerHeight() {
    var header = document.querySelector('.site-header');
    return header ? header.offsetHeight : 0;
  }

  function isSectionPath(path) {
    return path === '/' || SECTIONS.indexOf(path.slice(1)) !== -1;
  }

  function sectionOfPath(path) {
    return path === '/' ? 'about' : path.slice(1);
  }

  function scrollToSection(id, smooth) {
    var el = document.getElementById(id);
    if (!el) return;
    var top = id === 'about' ? 0 : el.getBoundingClientRect().top + window.pageYOffset - headerHeight();
    window.scrollTo({ top: Math.max(top, 0), behavior: smooth ? 'smooth' : 'auto' });
  }

  function currentSection() {
    var threshold = headerHeight() + 40;
    var current = SECTIONS[0];
    SECTIONS.forEach(function(id) {
      var el = document.getElementById(id);
      if (el && el.getBoundingClientRect().top <= threshold) current = id;
    });
    // At the very bottom the last section is current even if it's short
    if (window.innerHeight + window.pageYOffset >= document.documentElement.scrollHeight - 2) {
      current = SECTIONS[SECTIONS.length - 1];
    }
    return current;
  }

  // The address mirrors the section in view, keeping any publication filters.
  // A hash (a paper card or research direction) is left alone while the page
  // scrolls toward it, kept while its section is in view, and dropped once the
  // visitor scrolls away from that section.
  var reachedHash = null;
  function updateAddress(current) {
    if (!isSectionPath(location.pathname)) return;
    var target = location.hash && document.getElementById(location.hash.slice(1));
    var section = document.getElementById(current);
    var inView = !!(target && section && section.contains(target));
    if (inView) reachedHash = location.hash;
    else if (target && reachedHash !== location.hash) return;
    var url = '/' + current + location.search + (inView ? location.hash : '');
    if (url !== location.pathname + location.search + location.hash) {
      history.replaceState(history.state, '', url);
    }
  }

  var lastSection = null;
  function updateCurrent() {
    var current = currentSection();
    if (current !== lastSection) {
      lastSection = current;
      document.querySelectorAll('[data-section]').forEach(function(link) {
        if (link.getAttribute('data-section') === current) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
    }
    updateAddress(current);
  }

  function initSectionLinks() {
    document.addEventListener('click', function(e) {
      var link = e.target.closest && e.target.closest('a[data-section-link]');
      if (!link || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
      var id = sectionOfPath(link.getAttribute('href'));
      if (!document.getElementById(id)) return;
      e.preventDefault();
      history.pushState({}, '', '/' + id + location.search);
      scrollToSection(id, true);
    });

    window.addEventListener('popstate', function() {
      // Back from a link into Publications returns to exactly where the visitor
      // clicked (see initPaperLinks). The browser restores the same position;
      // it's set again after the list re-renders, which can nudge it.
      var saved = history.state && typeof history.state.scrollY === 'number' ? history.state.scrollY : null;
      if (saved !== null) {
        window.scrollTo(0, saved);
        requestAnimationFrame(function() { window.scrollTo(0, saved); });
      } else if (isSectionPath(location.pathname) && !location.hash) {
        scrollToSection(sectionOfPath(location.pathname), false);
      }
    });
  }

  // /about, /recruiting, /students and /publications land on their section.
  // Retries cover layout that settles after load, unless the visitor scrolls.
  function initLandingScroll() {
    var target = document.body.getAttribute('data-scroll-target');
    if (!target || location.hash) return;
    var userScrolled = false;
    ['wheel', 'touchstart', 'keydown'].forEach(function(type) {
      window.addEventListener(type, function() { userScrolled = true; }, { passive: true, once: true });
    });
    scrollToSection(target, false);
    [200, 600].forEach(function(delay) {
      setTimeout(function() { if (!userScrolled) scrollToSection(target, false); }, delay);
    });
  }

  function initCopyButtons() {
    document.querySelectorAll('[data-copy]').forEach(function(button) {
      var label = button.querySelector('.copy-label');
      var status = button.parentNode.querySelector('[data-copy-status]');
      var timer = null;
      button.addEventListener('click', function() {
        var text = button.getAttribute('data-copy');
        var done = function() {
          button.classList.add('is-copied');
          if (label) label.textContent = 'Copied';
          if (status) status.textContent = 'Email address copied';
          clearTimeout(timer);
          timer = setTimeout(function() {
            button.classList.remove('is-copied');
            if (label) label.textContent = 'Copy';
            if (status) status.textContent = '';
          }, 3000);
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(done, function() {});
        }
      });
    });
  }

  // Links into Publications: a research-direction paper link opens that
  // paper's card, the award link and a student's "N papers" link filter the
  // list. The scroll position is remembered in the current history entry
  // first, so Back returns to exactly where the visitor clicked. (Not as a
  // #direction hash: on Back, Chrome would scroll to that fragment after
  // restoring the position.)
  function initPaperLinks() {
    document.addEventListener('click', function(e) {
      var link = e.target.closest && e.target.closest('a[data-paper-link], a[data-award-link], a[data-author-link]');
      if (!link || !document.getElementById('publications')) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
      e.preventDefault();
      history.replaceState({ scrollY: window.pageYOffset }, '', location.href);
      if (link.hasAttribute('data-paper-link')) {
        window.dispatchEvent(new CustomEvent('publications:reveal', { detail: { anchor: link.getAttribute('data-paper-link') } }));
      } else if (link.hasAttribute('data-author-link')) {
        window.dispatchEvent(new CustomEvent('publications:author', { detail: { author: link.getAttribute('data-author-link') } }));
      } else {
        window.dispatchEvent(new CustomEvent('publications:awards'));
      }
    });
  }

  function init() {
    initSectionLinks();
    initLandingScroll();
    initCopyButtons();
    initPaperLinks();
    // Pages without the sections (the plain list, a missing paper) mark none
    if (!document.getElementById(SECTIONS[0])) return;
    updateCurrent();
    window.addEventListener('scroll', updateCurrent, { passive: true });
    window.addEventListener('resize', updateCurrent);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
