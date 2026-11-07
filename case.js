// Case popup: the phone card opens the focusapp case (Figma "Case 01").
// Closes with the cross, Esc, a click on the dimmed page around the panel, or the
// browser's Back button (the case has its own #focusapp address, so it can be linked).
(function () {
  'use strict';

  var dialog = document.getElementById('case-focusapp');
  var card = document.getElementById('phone');
  if (!dialog || !card) return;

  var panel = dialog.querySelector('.case__panel');
  var closeBtn = dialog.querySelector('.case__close');
  var HASH = '#focusapp';
  var lastFocus = null;

  // The case's home screen is the phone card itself, copied before anything turns it
  // (a static picture: no ids, no drum, not part of the scroll scene)
  var home = dialog.querySelector('[data-case-home]');
  var copy = card.cloneNode(true);
  copy.removeAttribute('id');
  copy.removeAttribute('tabindex');
  copy.classList.remove('item', 'card');
  copy.setAttribute('role', 'img');
  copy.setAttribute('aria-label', 'Главный экран focusapp');
  var copyEye = copy.querySelector('.phone__case');
  if (copyEye) copyEye.remove();
  copy.querySelectorAll('[tabindex], [role="slider"]').forEach(function (el) {
    el.removeAttribute('tabindex');
    el.removeAttribute('role');
  });
  home.appendChild(copy);

  // Wide blocks keep their Figma size and shrink to fit narrow screens. The width is
  // measured, not taken from the design: on phones the pair of screens stacks (CSS)
  // and then needs no shrinking.
  function fit() {
    var room = panel.clientWidth - 32;
    // Scaled with `scale`, not `zoom`: WebKit (Safari, Arc on iPhone) zooms text and
    // container units inside differently, which broke the reward badge. `scale`
    // leaves the layout box alone, so the margins are set to match by hand.
    dialog.querySelectorAll('.case__fit').forEach(function (block) {
      block.style.scale = '';
      block.style.margin = '';
      var w = block.offsetWidth;
      if (w <= room) return;
      var k = room / w, h = block.offsetHeight;
      var cs = getComputedStyle(block);
      var mt = parseFloat(cs.marginTop) || 0;
      var mb = parseFloat(cs.marginBottom) || 0;
      var side = (block.parentNode.clientWidth - w) / 2;
      block.style.transformOrigin = '50% 0';
      block.style.scale = String(k);
      block.style.margin = (mt * k) + 'px ' + side + 'px ' + (mb * k - h * (1 - k)) + 'px';
    });
  }

  function open(fromHistory) {
    if (!dialog.hidden) return;
    lastFocus = document.activeElement;
    dialog.hidden = false;
    document.documentElement.classList.add('case-open');
    dialog.scrollTop = 0;
    fit();
    if (reveal) reveal.arm();
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        dialog.classList.add('is-open');
        if (reveal) reveal.play();
      });
    });
    closeBtn.focus({ preventScroll: true });
    if (!fromHistory && location.hash !== HASH) history.pushState(null, '', HASH);
  }

  function close(fromHistory) {
    if (dialog.hidden) return;
    dialog.classList.remove('is-open');
    document.documentElement.classList.remove('case-open');
    setTimeout(function () {
      dialog.hidden = true;
      if (reveal) reveal.reset(); // plays again next time the case opens
    }, 350);
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
    if (!fromHistory && location.hash === HASH) history.back();
  }

  // Open from the eye button next to the phone card
  var eye = card.querySelector('.phone__case');
  if (eye) eye.addEventListener('click', function () { open(); });
  if (eye) eyeLife(eye);

  closeBtn.addEventListener('click', function () { close(); });
  dialog.addEventListener('click', function (e) {
    if (!panel.contains(e.target)) close();
  });
  dialog.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') close();
    // keep Tab inside the dialog: the cross is its only control
    if (e.key === 'Tab') {
      e.preventDefault();
      closeBtn.focus();
    }
  });

  // ---------- Particle stream: dots born on a centre column drift outwards ----------
  // Drawn on a transparent canvas of W × H css px; used by the timer block and by the
  // timer phone screen. fieldShare: the part of them scattered as the sparse field.
  function particleStream(canvas, W, H, N, fieldShare) {
    fieldShare = fieldShare || 0.2;
    var ctx = canvas.getContext('2d');
    var parts = [];

    // A particle is born on the centre line — most of them near the middle, like the
    // dense column in the design — and drifts outwards, fading as it goes
    function gauss() { return (Math.random() + Math.random() + Math.random() - 1.5) / 1.5; }
    // The sparse field around the column: born anywhere, they still move away from
    // the centre line, just slower.
    function spawn(p, age) {
      var field = Math.random() < fieldShare;
      p.x = field ? Math.random() * W : W / 2 + gauss() * 6;
      p.y = H / 2 + gauss() * H * (field ? 0.75 : 0.42);
      var dir = p.x < W / 2 || (!field && Math.random() < 0.5) ? -1 : 1;
      // most stay close and slow, keeping the bright column; a few fly out fast
      var speed = field ? 3 + Math.random() * 10 : 2 + Math.pow(Math.random(), 2.6) * 80; // px/s
      p.vx = dir * speed;
      p.vy = gauss() * 5;
      p.life = 3 + Math.random() * 5;
      p.age = age || 0;
      p.r = 0.55 + Math.random() * Math.random() * 1.1;
      p.a = 0.45 + Math.random() * 0.55;
    }
    for (var i = 0; i < N; i++) {
      var p = {};
      spawn(p, Math.random() * 8); // already mid-flight, so it starts full
      parts.push(p);
    }

    function size() {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = W * dpr;
      canvas.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function draw(dt) {
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#fff';
      for (var i = 0; i < N; i++) {
        var p = parts[i];
        p.age += dt;
        if (p.age >= p.life) spawn(p);
        var x = p.x + p.vx * p.age;
        var y = p.y + p.vy * p.age;
        var t = p.age / p.life;
        // fade in quickly, out slowly; dimmer as it leaves the column
        ctx.globalAlpha = p.a * Math.min(1, t * 8) * (1 - t);
        ctx.beginPath();
        ctx.arc(x, y, p.r, 0, 6.2832);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    size();
    draw(0);
    window.addEventListener('resize', size);
    return { draw: draw };
  }

  // Runs onFrame(dt, now) every frame while the case is open and el is on screen
  function whileVisible(el, onFrame, onStart) {
    var visible = false, frame = 0, last = 0;
    function loop(now) {
      var dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      onFrame(dt, now);
      frame = requestAnimationFrame(loop);
    }
    function run() {
      cancelAnimationFrame(frame);
      if (!visible || dialog.hidden) return;
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      last = 0;
      if (onStart) onStart(performance.now());
      frame = requestAnimationFrame(loop);
    }
    new IntersectionObserver(function (entries) {
      visible = entries[0].isIntersecting;
      run();
    }, { root: dialog }).observe(el);
    dialog.addEventListener('transitionend', run);
  }

  // A focus clock in el: [data-left] counts down (hh mm ss spans), [data-elapsed]
  // counts up. 24:15 gone + 05:45 left, as in the design; it starts over at the end.
  function focusClock(el) {
    var leftEl = el.querySelectorAll('[data-left] > span');
    var elapsedEl = el.querySelector('[data-elapsed]');
    var SESSION = 30 * 60, START = 24 * 60 + 15;
    var tick = START, clockStart = 0;

    function two(n) { return (n < 10 ? '0' : '') + n; }
    function show(elapsed) {
      var left = SESSION - elapsed;
      leftEl[0].textContent = two(Math.floor(left / 3600));
      leftEl[1].textContent = two(Math.floor(left / 60) % 60);
      leftEl[2].textContent = two(left % 60);
      elapsedEl.textContent = two(Math.floor(elapsed / 3600)) + ':' + two(Math.floor(elapsed / 60) % 60) + ':' + two(elapsed % 60);
    }
    show(START);
    return {
      resume: function (now) { clockStart = now - (tick - START) * 1000; },
      update: function (now) {
        var elapsed = START + Math.floor((now - clockStart) / 1000);
        if (elapsed >= SESSION) { clockStart = now; elapsed = START; }
        if (elapsed !== tick) { tick = elapsed; show(elapsed); }
      }
    };
  }

  // ---------- Focus timer: the clock runs, particles stream out of the centre ----------
  (function timer() {
    var block = dialog.querySelector('.case__timer');
    // The canvas is wider and taller than the block (see .case__particles), so the
    // stream spreads out freely and fades instead of stopping at a frame
    var stream = particleStream(block.querySelector('canvas'), 870, 746, 2200, 0.32);
    var clock = focusClock(block);
    whileVisible(block, function (dt, now) {
      stream.draw(dt);
      clock.update(now);
    }, clock.resume);
  })();

  // ---------- Timer phone screen: the same stream and a running clock ----------
  (function timerScreen() {
    var canvas = dialog.querySelector('.cp__particles');
    if (!canvas) return;
    var phone = canvas.closest('.cp');
    var stream = particleStream(canvas, 244, 528, 900);
    var clock = focusClock(phone.querySelector('.cp__clock'));
    whileVisible(phone, function (dt, now) {
      stream.draw(dt);
      clock.update(now);
    }, clock.resume);
  })();

  // ---------- Dashed grids drawn once when scrolled to (icons, reward) ----------
  // The pictures are swapped for their inline SVG so each dashed line can be revealed;
  // CSS does the drawing (.is-armed → .is-drawn): lines first, then what sits on them.
  var GRIDS_STILL = !window.fetch || window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function inlineSvg(img) {
    return fetch(img.src).then(function (r) { return r.text(); }).then(function (text) {
      var holder = document.createElement('div');
      holder.innerHTML = text;
      var svg = holder.querySelector('svg');
      if (!svg) throw new Error('no svg');
      svg.removeAttribute('style');
      svg.setAttribute('aria-hidden', 'true');
      img.replaceWith(svg);
      return svg;
    });
  }

  function drawOnArrival(block) {
    block.classList.add('is-armed');
    var watch = new IntersectionObserver(function (entries) {
      if (!entries[0].isIntersecting) return;
      watch.disconnect(); // once
      requestAnimationFrame(function () { block.classList.add('is-drawn'); });
    }, { root: dialog, threshold: 0.4 });
    watch.observe(block);
  }

  (function iconsGrid() {
    var block = dialog.querySelector('.case__icons');
    var img = block && block.querySelector('img');
    if (!img || GRIDS_STILL) return;
    var label = img.alt;
    inlineSvg(img).then(function (svg) {
      svg.removeAttribute('aria-hidden');
      svg.setAttribute('role', 'img');
      svg.setAttribute('aria-label', label);
      // The grid lines are the faint paths (opacity .2); vertical ones run along y
      var v = 0, h = 0, n = 0;
      svg.querySelectorAll('path[opacity="0.2"]').forEach(function (line) {
        var vertical = /^M[\d.]+ 0V/.test(line.getAttribute('d'));
        line.classList.add(vertical ? 'grid-v' : 'grid-h');
        line.style.setProperty('--i', vertical ? v++ : h++ + 2);
      });
      svg.querySelectorAll(':scope > g > g').forEach(function (icon) {
        icon.classList.add('grid-icon');
        icon.style.setProperty('--i', n++);
      });
      drawOnArrival(block);
    }).catch(function () {});
  })();

  (function rewardGrid() {
    var block = dialog.querySelector('.case__reward');
    if (!block || GRIDS_STILL) return;
    var a = block.querySelector('.case__reward-a img'); // turned −90°: horizontal lines
    var b = block.querySelector('.case__reward-b img'); // turned 180°: vertical lines
    Promise.all([inlineSvg(a), inlineSvg(b)]).then(function (svgs) {
      // in their own coordinates both are vertical lines; on screen the first set
      // draws from the left, the second (upside down) from the top
      svgs[0].querySelectorAll('path').forEach(function (line, k) {
        line.classList.add('grid-v');
        line.style.setProperty('--i', k + 2);
      });
      svgs[1].querySelectorAll('path').forEach(function (line, k) {
        line.classList.add('grid-up');
        line.style.setProperty('--i', k);
      });
      ['.case__reward-glow', '.case__reward-hex', '.case__reward-inner', '.case__reward-num', '.case__reward-token']
        .forEach(function (sel, k) {
          var el = block.querySelector(sel);
          el.classList.add('grid-icon');
          el.style.setProperty('--i', k < 4 ? 0 : 2); // the hexagon as one, the coin after
        });
      drawOnArrival(block);
    }).catch(function () {});
  })();

  // ---------- Confetti on the "Congrats!" screen: keeps drifting down while the
  // screen is in view and settles in a low heap at the bottom. Pieces appear at
  // every height, but mostly low, so the air is busiest near the heap and thins out
  // towards the top (no single wave falling as one block). ----------
  (function confetti() {
    var screen = dialog.querySelector('.cp__screen--done');
    var still = screen && screen.querySelector('.cp__confetti');
    if (!still || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    var W = 244, H = 528;
    var COLORS = ['#ffffff', '#dedede', '#e7e5f5', '#b5d1ff']; // the design's four
    var canvas = document.createElement('canvas');
    canvas.className = 'cp__confetti cp__confetti--live';
    canvas.setAttribute('aria-hidden', 'true');
    still.replaceWith(canvas);
    var ctx = canvas.getContext('2d');
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    var STEP = 3;                                   // heap columns, px
    var heap = new Float32Array(Math.ceil(W / STEP)); // heap height per column
    var falling = [], resting = [];
    var RATE = 24;          // pieces a second
    var HEAP_MAX = 16;      // px; the heap stays under the buttons
    var REST_MAX = 220;     // older pieces in the heap fade away beyond this
    var last = 0, frame = 0, running = false, visible = false, carry = 0;

    function piece() {
      return {
        x: Math.random() * W,
        // mostly low: r^1.8 is usually small, so 1 − it is usually near the bottom
        y: -10 + H * 0.85 * (1 - Math.pow(Math.random(), 1.8)),
        o: 0,                               // fades in where it appears
        vx: (Math.random() - 0.5) * 30,
        vy: 15 + Math.random() * 30,
        w: 2 + Math.random() * 1.6,
        h: 5 + Math.random() * 4,
        a: Math.random() * 6.28,           // angle
        va: (Math.random() - 0.5) * 9,     // spin
        flip: Math.random() * 6.28,        // 3D tumble, drawn as a squash
        vf: 4 + Math.random() * 8,
        sway: Math.random() * 6.28,
        c: COLORS[Math.floor(Math.random() * COLORS.length)]
      };
    }

    function drawPiece(p, squash) {
      ctx.save();
      ctx.globalAlpha = p.o;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.a);
      ctx.scale(1, squash);
      ctx.fillStyle = p.c;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    }

    function land(p) {
      // lies down on the heap: mostly flat, a little askew
      var col = Math.max(0, Math.min(heap.length - 1, Math.floor(p.x / STEP)));
      var top = H - heap[col];
      p.a = Math.PI / 2 + (Math.random() - 0.5) * 0.9;
      p.y = top - p.w / 2;
      var span = Math.ceil(p.h / 2 / STEP);
      for (var k = col - span; k <= col + span; k++) {
        if (k >= 0 && k < heap.length) heap[k] = Math.min(HEAP_MAX, Math.max(heap[k], H - p.y + p.w * 0.12));
      }
      p.o = 1;
      resting.push(p);
      if (resting.length > REST_MAX) resting[resting.length - REST_MAX - 1].fade = true;
    }

    function loop(now) {
      var dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
      last = now;
      // a steady trickle while the screen is in view
      if (visible) {
        carry += dt * RATE;
        while (carry >= 1) { falling.push(piece()); carry -= 1; }
      }
      ctx.clearRect(0, 0, W, H);
      for (var r = resting.length - 1; r >= 0; r--) {
        var q = resting[r];
        if (q.fade && (q.o -= dt) <= 0) { resting.splice(r, 1); continue; }
        drawPiece(q, 1);
      }
      for (var j = falling.length - 1; j >= 0; j--) {
        var p = falling[j];
        p.o = Math.min(1, p.o + dt * 2.5);
        p.vy = Math.min(p.vy + 90 * dt, 70);           // gravity with air drag
        p.sway += dt * 3;
        p.x += (p.vx + Math.sin(p.sway) * 18) * dt;
        p.y += p.vy * dt;
        p.a += p.va * dt;
        p.flip += p.vf * dt;
        var col = Math.max(0, Math.min(heap.length - 1, Math.floor(p.x / STEP)));
        if (p.y >= H - heap[col] - 1) {
          falling.splice(j, 1);
          land(p);
          continue;
        }
        drawPiece(p, Math.abs(Math.cos(p.flip)) * 0.85 + 0.15);
      }
      if (falling.length || visible) frame = requestAnimationFrame(loop);
      else running = false;
    }

    function start() {
      if (running) return;
      running = true;
      last = 0;
      frame = requestAnimationFrame(loop);
    }

    new IntersectionObserver(function (entries) {
      visible = entries[0].isIntersecting;
      if (visible) start();
    }, { root: dialog, threshold: 0.25 }).observe(screen);
  })();

  // ---------- Entrance, as on the home screen: text rises out of a blur line by line,
  // pictures rise and sharpen. The head plays as the case opens; everything below
  // as it scrolls into view. Once per opening. ----------
  var reveal = (function () {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
    var LINE_GAP = 70; // ms between lines
    var texts = [].slice.call(dialog.querySelectorAll('.case__app, .case__title, .case__text'));
    var blocks = [].slice.call(dialog.querySelectorAll('.case__home, .case__timer, .case__pair'));
    var words = [];
    var watch = null;

    // every word in its own span (its text nodes only, so <br> breaks stay)
    texts.forEach(function (el) {
      var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
      var nodes = [];
      while (walker.nextNode()) nodes.push(walker.currentNode);
      nodes.forEach(function (node) {
        var frag = document.createDocumentFragment();
        node.nodeValue.split(/(\s+)/).forEach(function (part) {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
          var w = document.createElement('span');
          w.className = 'cr-w';
          w.textContent = part;
          frag.appendChild(w);
          words.push(w);
        });
        node.parentNode.replaceChild(frag, node);
      });
    });

    // delays by line within each piece of text (lines measured where they wrapped)
    function lineDelays(el, startAt) {
      var top = null, line = -1;
      el.querySelectorAll('.cr-w').forEach(function (w) {
        var t = Math.round(w.getBoundingClientRect().top);
        if (top === null || Math.abs(t - top) > 4) { line++; top = t; }
        w.style.transitionDelay = startAt + line * LINE_GAP + 'ms';
      });
      return line + 1;
    }

    function show(el) { el.classList.add('is-in'); }

    // Armed for good while the case is hidden: when it opens, the first style the
    // words get is already "hidden", so their fade has a start to run from (armed
    // after unhiding, Chrome could take the shown state as the start and skip it)
    dialog.classList.add('cr-armed');

    return {
      arm: function () {
        // the head runs as one sequence: app name, title, text
        var head = [].slice.call(dialog.querySelectorAll('.case__head > *'));
        var at = 250;
        head.forEach(function (el) { at += lineDelays(el, at) * LINE_GAP; });
        texts.forEach(function (el) { if (head.indexOf(el) < 0) lineDelays(el, 0); });
        dialog.querySelector('.case__home').style.transitionDelay = at - 100 + 'ms';
      },
      play: function () {
        dialog.querySelectorAll('.case__head > *').forEach(show);
        watch = new IntersectionObserver(function (entries) {
          entries.forEach(function (en) {
            if (!en.isIntersecting) return;
            show(en.target);
            watch.unobserve(en.target);
          });
        }, { root: dialog, threshold: 0.2 });
        texts.concat(blocks).forEach(function (el) {
          if (!el.classList.contains('is-in')) watch.observe(el);
        });
      },
      reset: function () {
        if (watch) watch.disconnect();
        texts.concat(blocks).forEach(function (el) { el.classList.remove('is-in'); });
      }
    };
  })();

  window.addEventListener('popstate', function () {
    if (location.hash === HASH) open(true);
    else close(true);
  });
  window.addEventListener('resize', function () { if (!dialog.hidden) fit(); });

  if (location.hash === HASH) open(true);
})();

/* The eye on the focusapp button looks left and right and blinks, like the
   reference: the upper lid drops onto the lower one (a single bottom arc),
   and most gaze shifts happen behind a blink. */
function eyeLife(btn) {
  var lid = btn.querySelector('.eye__lid');
  var clip = btn.querySelector('.eye__in');
  var pupil = btn.querySelector('.eye__pupil');
  if (!lid || !pupil) return;
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  // s = 0 open, 1 shut; the top curve's y goes 19 → 37 (onto the lower lid)
  function shape(s) {
    var t = (19 + 18 * s).toFixed(2);
    return 'M13 28C13 28 19.94 ' + t + ' 28.5 ' + t + 'C37.06 ' + t + ' 44 28 44 28' +
           'C44 28 37.06 37 28.5 37C19.94 37 13 28 13 28Z';
  }
  // Pupil x offset (px) and whether the move hides behind a blink; hold in ms
  var steps = [
    { x: -3.2, blink: true,  hold: 1300 },
    { x:  3.2, blink: false, hold: 1500 },
    { x:  0,   blink: true,  hold: 1900 },
    { x:  3.2, blink: true,  hold: 1100 },
    { x: -3.2, blink: false, hold: 1400 },
    { x:  0,   blink: false, hold: 600 },
    { x:  0,   blink: true,  hold: 2200 }
  ];
  var BLINK = 340, MOVE = 380;
  var ease = function (k) { return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; };

  var x = 0, from = 0, to = 0, i = -1, phaseStart = 0, phaseEnd = 0, blinking = false;
  var visible = false, raf = 0, last = 0;

  function next(now) {
    i = (i + 1) % steps.length;
    var st = steps[i];
    from = x; to = st.x; blinking = st.blink;
    phaseStart = now;
    phaseEnd = now + (blinking ? BLINK : MOVE) + st.hold;
  }
  function frame(now) {
    raf = 0;
    if (!visible) return;
    if (!last) next(now);
    last = now;
    if (now >= phaseEnd) next(now);
    var st = steps[i], e = now - phaseStart, s = 0;
    if (blinking) {
      // shut fast, open a bit slower; the pupil jumps while the lid is down
      var k = Math.min(e / BLINK, 1);
      s = k < 0.4 ? ease(k / 0.4) : 1 - ease((k - 0.4) / 0.6);
      x = from + (to - from) * ease(Math.min(Math.max((k - 0.15) / 0.55, 0), 1));
    } else {
      x = from + (to - from) * ease(Math.min(e / MOVE, 1));
    }
    var d = shape(s);
    lid.setAttribute('d', d);
    clip.setAttribute('d', d);
    pupil.setAttribute('transform', 'translate(' + x.toFixed(2) + ' 0)');
    raf = requestAnimationFrame(frame);
  }
  new IntersectionObserver(function (en) {
    visible = en[0].isIntersecting;
    if (visible && !raf) { last = 0; raf = requestAnimationFrame(frame); }
  }).observe(btn);
}

