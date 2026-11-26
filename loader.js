// Preloader: counts 01 → 100 while the page loads, then fades out over the finished
// layout and lets intro.js play. The count follows what has actually loaded (images and
// web fonts), eased so it never jumps or runs backwards, and takes at least ~0.7s.
// The scene stays hidden behind it (see the inline styles in <head>), so the items
// are never seen at the top-left corner before scroll.js has placed them.
(function () {
  'use strict';

  var root = document.documentElement;
  var loader = document.getElementById('loader');
  var num = document.getElementById('loader-num');
  if (!loader || !root.classList.contains('loading')) return;

  var MAX_STEP = 2.5;   // most the counter moves per frame
  var MIN_STEP = 0.35;  // least, while there is still loaded progress to show
  var FONT_WEIGHT = 4;  // fonts count as this many images

  var shown = 1;
  var fontsDone = false;
  var pageLoaded = false;
  var finished = false;

  // The counter's own font: show the digits once Geist is in (or soon anyway)
  function showDigits() { root.classList.remove('loader-font'); }
  if (document.fonts && document.fonts.load) {
    document.fonts.load('64px "Geist"').then(showDigits, showDigits);
  }
  setTimeout(showDigits, 600);

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () { fontsDone = true; });
  } else {
    fontsDone = true;
  }

  // Once everything is in, decode the pictures too, so the big ones (iPad, photos)
  // aren't decoded mid-scroll the first time they come into view
  window.addEventListener('load', function () {
    var jobs = [];
    for (var i = 0; i < document.images.length; i++) {
      var img = document.images[i];
      if (img.loading !== 'lazy' && img.decode) jobs.push(img.decode().catch(function () {}));
    }
    var decoded = Promise.all(jobs);
    var cap = new Promise(function (r) { setTimeout(r, 3000); });
    Promise.race([decoded, cap]).then(function () { pageLoaded = true; });
  });
  // A stuck request shouldn't keep the page hidden
  setTimeout(function () { pageLoaded = true; }, 10000);

  function target() {
    if (pageLoaded) return 100;
    var imgs = document.images;
    var total = FONT_WEIGHT;
    var done = fontsDone ? FONT_WEIGHT : 0;
    for (var i = 0; i < imgs.length; i++) {
      if (imgs[i].loading === 'lazy') continue;
      total++;
      if (imgs[i].complete) done++;
    }
    var t = (done / total) * 100;
    // Until the HTML is parsed the list of images is still growing
    if (document.readyState === 'loading') t = Math.min(t, 25);
    return Math.min(t, 99);
  }

  function render() {
    var n = Math.max(1, Math.floor(shown));
    num.textContent = n < 10 ? '0' + n : String(n);
  }

  function tick() {
    var t = target();
    if (shown < t) {
      shown += Math.min(MAX_STEP, Math.max(MIN_STEP, (t - shown) * 0.12));
      if (shown > t) shown = t;
      render();
    }
    if (shown >= 100) { setTimeout(finish, 150); return; }
    requestAnimationFrame(tick);
  }

  function finish() {
    if (finished) return;
    finished = true;
    root.classList.add('loader-out');
    if (window.siteReady && window.siteReady.resolve) window.siteReady.resolve();
    setTimeout(function () {
      root.classList.remove('loading', 'loader-out', 'loader-font');
      loader.remove();
    }, 550);
    // If the entrance never plays, show the first screen anyway
    setTimeout(function () { root.classList.remove('reveal', 'reveal-go'); }, 6000);
  }

  render();
  requestAnimationFrame(tick);
})();
