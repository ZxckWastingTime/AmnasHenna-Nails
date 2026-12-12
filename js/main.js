(function () {
  'use strict';

  var html = document.documentElement;
  html.classList.add('js');

  // ---------- Motion switch ----------
  // The site owner asked to see every effect, so the system "reduce motion" setting is NOT
  // respected by default (this PC has it on, which used to hide the effects).
  // Set to true to respect it: scroll reveals, parallax, tilt, magnet and cursor effects then
  // switch off for visitors who have "reduce motion" on.
  var RESPECT_REDUCED_MOTION = false;
  var reduceMotion = RESPECT_REDUCED_MOTION &&
                     window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduceMotion) html.classList.add('reduce-motion');

  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;   // mouse/trackpad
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

  // ---------- Background crossfade per section ----------
  var bgLayers = {};
  document.querySelectorAll('.page-bg-layer').forEach(function (layer) {
    bgLayers[layer.getAttribute('data-bg')] = layer;
  });
  var activeBg = null;

  function setBg(name) {
    if (name === activeBg || !bgLayers[name]) return;
    if (activeBg && bgLayers[activeBg]) bgLayers[activeBg].classList.remove('active');
    bgLayers[name].classList.add('active');
    activeBg = name;
  }

  setBg('home');

  if (hasIO) {
    // A thin band across the middle of the screen decides which section is "current"
    var bgObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) setBg(entry.target.getAttribute('data-bg'));
      });
    }, { rootMargin: '-45% 0px -45% 0px', threshold: 0 });

    document.querySelectorAll('section[data-bg]').forEach(function (section) {
      bgObserver.observe(section);
    });
  }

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

  // ---------- Scroll reveals, one at a time ----------
  // Text blocks fade/slide in and photos open with the curtain reveal. When several come into view
  // at the same moment (e.g. scrolling fast), they wait in a queue and reveal one after another,
  // top to bottom, instead of all at once. Decorations draw in on their own, outside the queue.
  var photoEls = document.querySelectorAll('.photo');
  var revealEls = document.querySelectorAll('.reveal, .photo');
  var revealQueue = [];
  var revealTimer = null;

  function markRevealed(el) {
    // After the curtain finishes, mark it so hover and tilt respond instantly
    setTimeout(function () { el.classList.add('revealed'); }, 1500);
  }

  function revealNow(el) {
    if (el.classList.contains('photo')) {
      el.classList.add('is-in');
      markRevealed(el);
    } else {
      el.classList.add('visible');
    }
  }

  function pumpQueue() {
    revealTimer = null;
    // Anything already scrolled past (above the screen) is shown at once, without using a turn
    while (revealQueue.length && revealQueue[0].getBoundingClientRect().bottom < 0) {
      revealNow(revealQueue.shift());
    }
    if (!revealQueue.length) return;
    revealNow(revealQueue.shift());
    if (revealQueue.length) {
      // The longer the line, the shorter the wait, so fast scrolling never lags far behind
      var gap = revealQueue.length > 6 ? 70 : revealQueue.length > 3 ? 100 : 140;
      revealTimer = setTimeout(pumpQueue, gap);
    }
  }

  function enqueueReveal(el) {
    revealQueue.push(el);
    // keep the line in page order (top to bottom)
    revealQueue.sort(function (a, b) {
      return (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) ? -1 : 1;
    });
    if (!revealTimer) revealTimer = setTimeout(pumpQueue, 0);
  }

  if (hasIO && !reduceMotion) {
    var revealObserver = new IntersectionObserver(function (entries, observer) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        observer.unobserve(entry.target);
        if (entry.target.classList.contains('deco')) {
          revealNow(entry.target);          // decorations don't wait their turn
        } else {
          enqueueReveal(entry.target);
        }
      });
    }, { threshold: 0.15, rootMargin: '0px 0px -40px 0px' });

    revealEls.forEach(function (el) { revealObserver.observe(el); });

    // Items jumped over entirely (fast scroll or a menu jump) never "enter" the screen, so they'd
    // stay hidden. Show anything that is already above the screen at once, so scrolling back up
    // never finds blank spots.
    var sweepQueued = false;
    window.addEventListener('scroll', function () {
      if (sweepQueued) return;
      sweepQueued = true;
      setTimeout(function () {
        sweepQueued = false;
        revealEls.forEach(function (el) {
          if (el.classList.contains('visible') || el.classList.contains('is-in')) return;
          if (el.getBoundingClientRect().bottom < 0) {
            revealObserver.unobserve(el);
            revealNow(el);
          }
        });
      }, 200);
    }, { passive: true });
  } else {
    revealEls.forEach(function (el) { el.classList.add('visible', 'is-in', 'revealed'); });
  }

  // ---------- Parallax fallback ----------
  // Modern browsers run the parallax in CSS (animation-timeline). Older ones get this light JS version.
  var nativeParallax = window.CSS && CSS.supports && CSS.supports('animation-timeline: view()');

  if (!nativeParallax && !reduceMotion) {
    var frames = Array.prototype.slice.call(document.querySelectorAll('.frame'));
    var onScreen = new Set();
    var parallaxQueued = false;

    function updateParallax() {
      parallaxQueued = false;
      var vh = window.innerHeight;
      onScreen.forEach(function (frame) {
        var r = frame.getBoundingClientRect();
        var progress = Math.max(0, Math.min(1, (vh - r.top) / (vh + r.height)));
        var img = frame.querySelector('img');
        if (img) img.style.translate = '0 ' + (progress * 12 - 6).toFixed(2) + '%';   // placeholder frames have no img
      });
    }
    function queueParallax() {
      if (!parallaxQueued) { parallaxQueued = true; requestAnimationFrame(updateParallax); }
    }

    if (hasIO) {
      var parallaxObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) onScreen.add(entry.target); else onScreen.delete(entry.target);
        });
        queueParallax();
      });
      frames.forEach(function (f) { parallaxObserver.observe(f); });
    } else {
      frames.forEach(function (f) { onScreen.add(f); });
    }

    window.addEventListener('scroll', queueParallax, { passive: true });
    window.addEventListener('resize', queueParallax);
    queueParallax();
  }

  // ---------- Photo tilt + sheen (mouse only) ----------
  // A gentle 4-degree turn toward the cursor, with a soft light that follows it.
  if (finePointer && !reduceMotion) {
    var MAX_TILT = 4;

    photoEls.forEach(function (photo) {
      var frame = photo.querySelector('.frame');

      photo.addEventListener('pointermove', function (e) {
        if (e.pointerType !== 'mouse') return;
        var r = frame.getBoundingClientRect();
        var px = Math.max(-0.5, Math.min(0.5, (e.clientX - r.left) / r.width - 0.5));
        var py = Math.max(-0.5, Math.min(0.5, (e.clientY - r.top) / r.height - 0.5));
        // CSS: positive rotateY pushes the right edge away, positive rotateX pushes the top away,
        // so flip the signs to bring the edge nearest the cursor forward.
        frame.style.setProperty('--ry', (-px * 2 * MAX_TILT).toFixed(2) + 'deg');
        frame.style.setProperty('--rx', (py * 2 * MAX_TILT).toFixed(2) + 'deg');
        frame.style.setProperty('--mx', ((px + 0.5) * 100).toFixed(1) + '%');
        frame.style.setProperty('--my', ((py + 0.5) * 100).toFixed(1) + '%');
      });

      photo.addEventListener('pointerleave', function () {
        frame.style.setProperty('--rx', '0deg');
        frame.style.setProperty('--ry', '0deg');
      });
    });
  }

  // ---------- "View" cursor over gallery photos (mouse only) ----------
  var viewCursor = document.querySelector('.view-cursor');

  if (finePointer && viewCursor) {
    html.classList.add('has-view-cursor');
    var curX = 0, curY = 0, targetX = 0, targetY = 0, cursorRunning = false;
    var EASE = reduceMotion ? 1 : 0.18;

    function stepCursor() {
      curX += (targetX - curX) * EASE;
      curY += (targetY - curY) * EASE;
      viewCursor.style.translate = curX.toFixed(1) + 'px ' + curY.toFixed(1) + 'px';
      if (Math.abs(targetX - curX) > 0.3 || Math.abs(targetY - curY) > 0.3) {
        requestAnimationFrame(stepCursor);
      } else {
        cursorRunning = false;
      }
    }

    document.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      targetX = e.clientX;
      targetY = e.clientY;
      if (!viewCursor.classList.contains('on')) { curX = targetX; curY = targetY; }  // no fly-in when hidden
      if (!cursorRunning) { cursorRunning = true; requestAnimationFrame(stepCursor); }
    }, { passive: true });

    document.querySelectorAll('.shot').forEach(function (shot) {
      shot.addEventListener('pointerenter', function (e) {
        if (e.pointerType === 'mouse') viewCursor.classList.add('on');
      });
      shot.addEventListener('pointerleave', function () { viewCursor.classList.remove('on'); });
    });
  }

  // ---------- Magnetic buttons (mouse only; touch screens are skipped) ----------
  var magnets = document.querySelectorAll('.btn, .nav-cta, .nav-toggle, .book-link, .to-top-btn, .lightbox button');
  magnets.forEach(function (el) { el.classList.add('magnet'); });

  function resetMagnet(el) {
    el.classList.remove('following');
    el.style.translate = '';
    el.style.scale = '';
    delete el.dataset.magnetOn;
  }

  if (finePointer && !reduceMotion) {
    var mouseX = 0, mouseY = 0, frameQueued = false;
    var PULL = 0.3;       // fraction of the distance to the cursor the button moves
    var MAX_PULL = 10;    // px cap: a gentle nudge, not a jump
    var MARGIN = 40;      // px beyond the button edge where the pull starts (short range)

    function updateMagnets() {
      frameQueued = false;

      // Find the single button nearest the cursor that is inside its range
      var nearest = null, nearestDist = Infinity, nearestStrength = 0, nearestDx = 0, nearestDy = 0;
      magnets.forEach(function (el) {
        var r = el.getBoundingClientRect();
        if (r.width === 0 && r.height === 0) return;   // hidden (e.g. lightbox closed)

        var cx = r.left + r.width / 2;
        var cy = r.top + r.height / 2;
        var dx = mouseX - cx;
        var dy = mouseY - cy;
        var dist = Math.sqrt(dx * dx + dy * dy);
        var radius = Math.max(r.width, r.height) / 2 + MARGIN;

        if (dist < radius && dist < nearestDist) {
          nearest = el;
          nearestDist = dist;
          nearestStrength = 1 - dist / radius;          // stronger when closer
          nearestDx = dx;
          nearestDy = dy;
        }
      });

      magnets.forEach(function (el) {
        if (el === nearest) {
          var x = Math.max(-MAX_PULL, Math.min(MAX_PULL, nearestDx * PULL * nearestStrength));
          var y = Math.max(-MAX_PULL, Math.min(MAX_PULL, nearestDy * PULL * nearestStrength));
          el.classList.add('following');
          el.style.translate = x.toFixed(2) + 'px ' + y.toFixed(2) + 'px';
          el.style.scale = (1 + 0.03 * nearestStrength).toFixed(3);
          el.dataset.magnetOn = '1';
        } else if (el.dataset.magnetOn) {
          resetMagnet(el);                                // CSS snap-back plays
        }
      });
    }

    document.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      mouseX = e.clientX;
      mouseY = e.clientY;
      if (!frameQueued) {
        frameQueued = true;
        requestAnimationFrame(updateMagnets);
      }
    }, { passive: true });

    // Leaving the window entirely resets every button
    html.addEventListener('mouseleave', function () {
      magnets.forEach(resetMagnet);
    });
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
    if (viewCursor) viewCursor.classList.remove('on');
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
