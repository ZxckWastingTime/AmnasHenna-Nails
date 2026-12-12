(function () {
  'use strict';

  var html = document.documentElement;
  html.classList.add('js');

  // ---------- Motion switch ----------
  // The site owner asked to see every effect, so the system "reduce motion" setting is NOT
  // respected by default (this PC has it on, which used to hide the effects).
  // Set to true to respect it: scroll reveals and smooth scrolling then switch off for
  // visitors who have "reduce motion" on.
  var RESPECT_REDUCED_MOTION = false;
  var reduceMotion = RESPECT_REDUCED_MOTION &&
                     window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduceMotion) html.classList.add('reduce-motion');

  var hasIO = 'IntersectionObserver' in window;

  // Footer year
  var year = document.getElementById('year');
  if (year) year.textContent = new Date().getFullYear();

  // ---------- Mobile menu ----------
  var toggle = document.querySelector('.nav-toggle');
  var nav = document.getElementById('site-nav');

  function setMenu(open) {
    nav.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  }

  toggle.addEventListener('click', function () {
    setMenu(!nav.classList.contains('open'));
  });

  // Close the menu after tapping a link
  nav.querySelectorAll('a').forEach(function (link) {
    link.addEventListener('click', function () { setMenu(false); });
  });

  // ---------- Smooth scrolling for in-page links (menu, "Book now", logo, back to top) ----------
  // Done in JS on purpose: browsers skip CSS smooth scrolling when Windows "animation effects"
  // are off, which made the menu jump instantly. This glides with a soft ease-in-out instead.
  var scrollAnim = null;

  function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  function stopScrollAnim() {
    if (scrollAnim) { cancelAnimationFrame(scrollAnim); scrollAnim = null; }
    html.style.scrollBehavior = '';
  }

  function smoothScrollTo(targetY) {
    stopScrollAnim();
    var startY = window.pageYOffset;
    var distance = targetY - startY;
    var duration = Math.min(1400, Math.max(650, Math.abs(distance) * 0.45));   // longer trips take a bit longer
    var startTime = null;
    html.style.scrollBehavior = 'auto';   // stop CSS from fighting the animation

    function step(now) {
      if (startTime === null) startTime = now;
      var t = Math.min(1, (now - startTime) / duration);
      window.scrollTo(0, startY + distance * easeInOutCubic(t));
      if (t < 1) { scrollAnim = requestAnimationFrame(step); } else { scrollAnim = null; html.style.scrollBehavior = ''; }
    }
    scrollAnim = requestAnimationFrame(step);
  }

  document.querySelectorAll('a[href^="#"]').forEach(function (link) {
    link.addEventListener('click', function (e) {
      var hash = link.getAttribute('href');
      if (hash.length < 2) return;                    // "#" placeholder links do nothing special
      var target = document.querySelector(hash);
      if (!target) return;
      e.preventDefault();
      var margin = parseFloat(getComputedStyle(target).scrollMarginTop) || 0;
      var y = Math.max(0, target.getBoundingClientRect().top + window.pageYOffset - margin);
      if (reduceMotion) { window.scrollTo(0, y); } else { smoothScrollTo(y); }
      if (history.replaceState) history.replaceState(null, '', hash);
    });
  });

  // If the visitor scrolls by themselves mid-glide, let them take over
  ['wheel', 'touchstart'].forEach(function (type) {
    window.addEventListener(type, stopScrollAnim, { passive: true });
  });

  // ---------- Highlight the current section in the menu ----------
  var navLinks = {};
  nav.querySelectorAll('a[href^="#"]').forEach(function (a) {
    navLinks[a.getAttribute('href').slice(1)] = a;
  });

  if (hasIO) {
    var navObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        Object.keys(navLinks).forEach(function (id) {
          navLinks[id].classList.toggle('active', id === entry.target.id);
        });
      });
    }, { rootMargin: '-45% 0px -45% 0px', threshold: 0 });

    document.querySelectorAll('main section[id]').forEach(function (section) {
      navObserver.observe(section);
    });
  }

  // ---------- Scroll reveals: a short fade and rise as each block enters ----------
  var revealEls = document.querySelectorAll('.reveal');

  if (hasIO && !reduceMotion) {
    var revealObserver = new IntersectionObserver(function (entries, observer) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        observer.unobserve(entry.target);
        entry.target.classList.add('visible');
      });
    }, { threshold: 0.1, rootMargin: '0px 0px -40px 0px' });
    revealEls.forEach(function (el) { revealObserver.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add('visible'); });
  }

  // ---------- Mobile sticky "Book now" ----------
  // Shows once the hero has scrolled away, hides while the booking section is on screen.
  var stickyBook = document.getElementById('sticky-book');
  var heroVisible = true;
  var bookingVisible = false;

  var toTop = document.getElementById('to-top');

  function updateSticky() {
    stickyBook.classList.toggle('show', !heroVisible && !bookingVisible);
    toTop.classList.toggle('show', !heroVisible);   // back-to-top appears once the hero is gone
  }

  if (hasIO) {
    var stickyObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.target.id === 'home') heroVisible = entry.isIntersecting;
        if (entry.target.id === 'booking') bookingVisible = entry.isIntersecting;
      });
      updateSticky();
    }, { threshold: 0.2 });

    stickyObserver.observe(document.getElementById('home'));
    stickyObserver.observe(document.getElementById('booking'));
  }

  // ---------- Lightbox ----------
  // Where supported, the photo grows smoothly out of its spot in the gallery (View Transitions).
  // Elsewhere it fades in.
  var photos = Array.prototype.slice.call(document.querySelectorAll('.shot img'));
  var lb = document.getElementById('lightbox');
  var lbImg = lb.querySelector('img');
  var lbCaption = lb.querySelector('.lightbox-caption');
  var btnClose = lb.querySelector('.lightbox-close');
  var btnPrev = lb.querySelector('.lightbox-prev');
  var btnNext = lb.querySelector('.lightbox-next');
  var current = 0;
  var hideTimer = null;
  var canMorph = typeof document.startViewTransition === 'function' && !reduceMotion;

  function showPhoto(index) {
    current = (index + photos.length) % photos.length;
    var photo = photos[current];
    lbImg.src = photo.src;
    lbImg.alt = photo.alt;
    lbCaption.textContent = photo.getAttribute('data-caption') || photo.alt;
  }

  function openLightbox(index) {
    clearTimeout(hideTimer);
    var thumb = photos[(index + photos.length) % photos.length];

    if (canMorph) {
      thumb.style.viewTransitionName = 'photo';
      var t = document.startViewTransition(function () {
        thumb.style.viewTransitionName = '';
        showPhoto(index);
        lbImg.style.viewTransitionName = 'photo';
        lb.classList.add('instant');
        lb.hidden = false;
        lb.classList.add('open');
        document.body.classList.add('no-scroll');
        return lbImg.decode ? lbImg.decode().catch(function () {}) : undefined;
      });
      t.finished.finally(function () {
        lbImg.style.viewTransitionName = '';
        lb.classList.remove('instant');
      });
    } else {
      showPhoto(index);
      lb.hidden = false;
      document.body.classList.add('no-scroll');
      requestAnimationFrame(function () {
        requestAnimationFrame(function () { lb.classList.add('open'); });
      });
    }
    btnClose.focus();
  }

  function closeLightbox() {
    var thumb = photos[current];
    var shot = thumb.closest('.shot');

    if (canMorph) {
      lbImg.style.viewTransitionName = 'photo';
      var t = document.startViewTransition(function () {
        lbImg.style.viewTransitionName = '';
        thumb.style.viewTransitionName = 'photo';
        lb.classList.add('instant');
        lb.classList.remove('open');
        lb.hidden = true;
        document.body.classList.remove('no-scroll');
      });
      t.finished.finally(function () {
        thumb.style.viewTransitionName = '';
        lb.classList.remove('instant');
      });
    } else {
      lb.classList.remove('open');
      document.body.classList.remove('no-scroll');
      hideTimer = setTimeout(function () { lb.hidden = true; }, 300);
    }
    if (shot) shot.focus({ preventScroll: true });   // return focus to the photo
  }

  photos.forEach(function (img, i) {
    var shot = img.closest('.shot');
    shot.addEventListener('click', function () { openLightbox(i); });
    shot.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openLightbox(i);
      }
    });
  });

  btnClose.addEventListener('click', closeLightbox);
  btnPrev.addEventListener('click', function () { showPhoto(current - 1); });
  btnNext.addEventListener('click', function () { showPhoto(current + 1); });

  // Click the dark backdrop (not the photo) to close
  lb.addEventListener('click', function (e) {
    if (e.target === lb) closeLightbox();
  });

  document.addEventListener('keydown', function (e) {
    if (lb.hidden) return;
    if (e.key === 'Escape') closeLightbox();
    if (e.key === 'ArrowLeft') showPhoto(current - 1);
    if (e.key === 'ArrowRight') showPhoto(current + 1);
  });
})();
