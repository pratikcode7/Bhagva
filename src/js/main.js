/* ---------------------------------------------------------------- content */
const CHAPTERS = 8;
const YEARS = ['1630', '1630', '1646', '1659', '1666', '1670', '1664', '1674', '1680'];
const FORTS = [
  { x: 60, y: 14, year: 1630, name: 'Shivneri Fort', place: 'Where the story starts', ch: 1, left: true, text: 'Shivaji was born here in 1630. He later grew up in Pune with his mother, Jijabai.' },
  { x: 42, y: 47, year: 1646, name: 'Torna Fort', place: 'An early win', ch: 2, left: true, text: 'He took this fort while still in his teens. It helped start the movement for self-rule.' },
  { x: 40, y: 67, year: 1659, name: 'Pratapgad', place: 'The turning point', ch: 3, text: 'Below this fort, Shivaji defeated the Bijapur general Afzal Khan.' },
  { x: 24, y: 90, year: 1664, name: 'Sindhudurg', place: 'A fort in the sea', ch: 6, text: 'Building began in 1664 on an island off the Konkan coast, to guard the sea.' },
  { x: 88, y: 9, year: 1666, name: 'Agra', place: 'Far to the north, off this map', ch: 4, left: true, text: 'He was held under guard at Aurangzeb’s court, then escaped and made his way home.' },
  { x: 56, y: 38, year: 1670, name: 'Sinhagad', place: 'The Lion Fort', ch: 5, text: 'Tanaji Malusare led the night attack that won this fort, and died in the fight.' },
  { x: 27, y: 55, year: 1674, name: 'Raigad', place: 'The capital', ch: 7, text: 'Shivaji was crowned Chhatrapati here on 6 June 1674.' },
];
const SEATS = [
  ['Peshwa', 'Prime minister. Ran the government.'],
  ['Amatya', 'Finance. Kept the kingdom’s accounts.'],
  ['Sachiv', 'Royal letters. Checked every order.'],
  ['Mantri', 'Records. Kept the king’s daily log.'],
  ['Senapati', 'Army chief. Led the soldiers.'],
  ['Sumant', 'Foreign affairs. Dealt with other states.'],
  ['Nyaya', 'Nyayadhish. The chief judge.'],
  ['Pandit', 'Panditrao. Religion and charity.'],
];

/* ------------------------------------------------------------------ set up */
const imgs = { portrait: $('#imgPortrait'), horse: $('#imgHorse'), dark: $('#imgDark'), sword: $('#imgSword'), face: $('#imgFace') };
const stage = $('#stage'), hero = $('#hero'), heroTxt = $('#heroTxt'), saga = $('#top'), intro = $('#intro');
const cards = $$('.chap'), cells = $$('#meter i');
const spineC = $('#spine');
let world = null, spine = null, opening = null, motion = false, introOn = false;
let shown = 0;                  // scene on screen now
let cut = null;                 // the sword cut in progress
let heroIn = 0, figIn = 1, doneCount = 0, sy = scrollY, vh = 1;
const pointer = { x: 0, y: 0, tx: 0, ty: 0 };

/* --- year counter */
const yearEl = $('#year');
yearEl.innerHTML = '<i></i>'.repeat(4);
const digits = $$('i', yearEl);
digits.forEach((d) => { d.innerHTML = Array.from({ length: 10 }, (_, n) => `<b>${n}</b>`).join(''); });
const setYear = (y) => digits.forEach((d, i) => { d.style.transform = `translateY(${-y[i] * 10}%)`; });
setYear('1630');

/* --- chapter dots */
const rail = $('#rail');
rail.innerHTML = cards.map((c, i) => `<a href="#chapter-${i + 1}" aria-label="Chapter ${i + 1}: ${$('h3', c).textContent}"></a>`).join('');
const dots = $$('a', rail);

/* --- split chapter text into words that light up */
const words = cards.map((c) => {
  const p = $('.card__txt', c);
  p.innerHTML = p.textContent.trim().split(/\s+/).map((w) => `<span class="w">${w}</span>`).join(' ');
  return $$('.w', p);
});

/* ------------------------------------------------------- scroll positions */
const HERO_HOLD = .6, CH = 1.5;
const sagaTop = () => saga.getBoundingClientRect().top + scrollY;
const chapterY = (n) => sagaTop() + (HERO_HOLD + (n - 1) * CH + (spine ? CH * .5 : .06)) * vh;

function sceneFor(y) {
  const s = (y - saga.offsetTop) / vh;
  if (s < HERO_HOLD * .62) return { n: 0, p: clamp(s / HERO_HOLD) };
  const k = clamp((s - HERO_HOLD) / CH, 0, CHAPTERS - .0001), n = Math.floor(k) + 1;
  return { n, p: clamp(k - (n - 1)) };
}

function setScene(n, instant) {
  const from = shown;
  shown = n;
  hero.classList.toggle('off', n > 0);
  $('#hint').classList.toggle('off', n > 0);
  cards.forEach((c, i) => c.classList.toggle('on', i + 1 === n));
  yearEl.classList.toggle('on', n > 0); rail.classList.toggle('on', n > 0);
  if (n > 0) setYear(YEARS[n]);
  dots.forEach((d, i) => (i + 1 === n ? d.setAttribute('aria-current', 'step') : d.removeAttribute('aria-current')));
  markNav();
  if (!world) return;
  if (spine) {
    const was = from > 0, now = n > 0;
    if (instant) { cut = null; Object.assign(world.st, { a: 0, b: 0, s: 1 }); Object.assign(spine.st, { s: 1, dir: 1, pulse: 0 }); spineC.style.visibility = now ? 'visible' : 'hidden'; return; }
    if (was === now) { if (now && n !== from) { spine.st.pulse = 1; sound.play('whoosh'); } return; }
    const ang = .62;
    cut = { from, to: n, t: 0 };
    Object.assign(world.st, { a: 0, b: now ? 1 : 0, s: 0, ang }); Object.assign(spine.st, { s: 0, dir: now ? 1 : -1, ang });
    spineC.style.visibility = 'visible'; sound.play('slash');
    return;
  }
  if (instant) { cut = null; Object.assign(world.st, { a: n, b: n, s: 1 }); return; }
  cut = { from, to: n, t: 0 };
  Object.assign(world.st, { a: from, b: n, s: 0, ang: (n % 2 ? .62 : -.62) + (n % 3) * .16 });
  figIn = 0;
  sound.play('slash');
}

function complete(n) {
  if (n <= doneCount) return;
  for (let i = doneCount; i < n; i++) { cells[i].classList.add('done'); dots[i].classList.add('done'); }
  doneCount = n;
  $('#meter').setAttribute('aria-valuenow', n); $('#meterTxt').textContent = `${n}/8`;
  sealEdges.forEach((e, i) => e.classList.toggle('on', i < n));
  if (motion && !introOn) { const r = cells[n - 1].getBoundingClientRect(); fx.burst(r.left + r.width / 2, r.top + 4, 16, .6); sound.play('coin'); }
}

/* ---------------------------------------------------------------- the loop */
let lastT = 0;
function loop(now) {
  requestAnimationFrame(loop);
  mixMusic();
  if (!motion) return;
  const t = now / 1000, dt = Math.min(.05, Math.max(0.001, t - lastT)); lastT = t;
  fx.draw(dt);
  sy += (scrollY - sy) * (1 - Math.exp(-dt * 11)); if (Math.abs(scrollY - sy) < .3) sy = scrollY;
  const inView = scrollY < saga.offsetTop + saga.offsetHeight;
  if (!inView) { complete(CHAPTERS); return; }
  if (introOn && !intro.classList.contains('burn')) return;

  const want = sceneFor(scrollY), near = sceneFor(sy);
  if (want.n !== shown && (!cut || cut.t > .62)) setScene(want.n);
  if (want.n > 1) complete(want.n - 1);
  if (want.n && want.p > .72) complete(want.n);
  cells.forEach((c, i) => { if (i >= doneCount) c.style.setProperty('--p', i + 1 === want.n ? clamp(want.p / .72).toFixed(3) : 0); });

  if (shown > 0 && near.n === shown) {
    const list = words[shown - 1], head = (spine ? ramp(near.p, .22, .46) : ramp(near.p, .04, .5)) * (list.length + 7);
    list.forEach((w, i) => w.style.setProperty('--o', (.28 + .72 * clamp((head - i) / 6)).toFixed(2)));
  }
  if (cut) {
    cut.t += dt / 1.0;
    world.st.s = Math.min(1, cut.t);
    if (spine) spine.st.s = world.st.s;
    if (cut.t >= 1) { cut = null; world.st.a = world.st.b; world.st.s = 1; if (spine) { Object.assign(world.st, { a: 0, b: 0 }); if (!shown) spineC.style.visibility = 'hidden'; } }
  }
  figIn += (1 - figIn) * (1 - Math.exp(-dt * 3));
  heroIn += ((introOn && !intro.classList.contains('burn') ? 0 : 1) - heroIn) * (1 - Math.exp(-dt * 2.4));
  pointer.x += (pointer.tx - pointer.x) * (1 - Math.exp(-dt * 4)); pointer.y += (pointer.ty - pointer.y) * (1 - Math.exp(-dt * 4));
  const dolly = near.n === shown ? near.p : (near.n > shown ? 1 : 0);
  Object.assign(world.st, { mx: pointer.x, my: pointer.y, hero: heroIn, fig: figIn, dolly: world.st.dolly + (dolly - world.st.dolly) * (1 - Math.exp(-dt * 5)) });
  const w = stage.clientWidth, h = stage.clientHeight, dpr = devicePixelRatio || 1;
  if (spine) {
    /* paint the panel pictures one at a time, so nothing stutters */
    if (!cut && shots.length && ++shotWait > 4) { const i = shots.shift(); shotWait = 0; spine.setArt(i, world.shot(i + 1, 960, 600)); }
    if (shown > 0 || cut) deep(t, dt, w, h, dpr);
    if (shown > 0 && !cut) return;
  }
  world.draw(t, w, h, dpr);
}

/* ------------------------------------------------------- the 3D chapters */
const shots = [0, 1, 2, 3, 4, 5, 6, 7];
let shotWait = 0, lastC = 0;
function deep(t, dt, w, h, dpr) {
  const st = spine.st, raw = clamp(((sy - saga.offsetTop) / vh - HERO_HOLD) / CH - .5, -.5, CHAPTERS - .5), at = clamp(Math.round(raw), 0, 7), u = raw - at;
  /* the scroll slows a little when a panel faces you, then swings on */
  st.c = at + Math.sign(u) * .5 * Math.min(1, Math.abs(u) * 2) ** 2;
  const v = Math.min(1, Math.abs(st.c - lastC) / dt * .42); lastC = st.c;
  st.vel += (v - st.vel) * (1 - Math.exp(-dt * (v > st.vel ? 10 : 3.2))); st.pulse *= Math.exp(-dt * 2.3);
  st.mx = pointer.x; st.my = pointer.y;
  spine.draw(t, w, h, dpr);
  const k = spine.corners;
  cards.forEach((c, i) => {
    const on = k && k.i === i && !cut, el = cardEls[i];
    el.style.setProperty('--show', on ? ramp(k.f, .35, .95).toFixed(3) : 0);
    if (on) el.style.transform = onto(st.pw, st.ph, k.pts);
  });
}
const cardEls = $$('.chap .card');
function fitPanels() {
  if (!spine) return;
  cardEls.forEach((c) => { c.style.height = 'auto'; });
  const w = stage.clientWidth, h = stage.clientHeight, mob = w < 720, pw = cardEls[0].offsetWidth, ph = Math.min(Math.max(...cardEls.map((c) => c.offsetHeight)), h * .72);
  cardEls.forEach((c) => { c.style.height = ph + 'px'; });
  const gap = parseFloat(getComputedStyle(root).getPropertyValue('--gut')) || Math.max(16, Math.min(64, w * .04));
  Object.assign(spine.st, { pw, ph, cx: mob ? w / 2 : Math.max(gap + pw / 2, w * .30), cy: mob ? h - ph / 2 - 18 : h - ph / 2 - Math.max(28, h * .075) });
}

/* ------------------------------------------------- sparks on click + trail */
const fx = (() => {
  const c = $('#fx'), g = c.getContext('2d');
  let bits = [], clashes = [], trail = [], dirty = false;
  const size = () => { const k = Math.min(devicePixelRatio || 1, 2); c.width = innerWidth * k; c.height = innerHeight * k; g.setTransform(k, 0, 0, k, 0, 0); };
  addEventListener('resize', size); size();
  return {
    burst(x, y, n = 22, pow = 1) {
      for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = (80 + Math.random() * 420) * pow; bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 90 * pow, l: 1, d: 1.6 + Math.random() * 2, s: 1 + Math.random() * 1.6 }); }
    },
    clash(x, y) { clashes.push({ x, y, t: 0, r: (Math.random() - .5) * .5 }); this.burst(x, y, 20, .8); },
    move(x, y) { trail.push({ x, y, l: 1 }); if (trail.length > 16) trail.shift(); },
    draw(dt) {
      if (!bits.length && !clashes.length && !trail.length) { if (dirty) { g.clearRect(0, 0, innerWidth, innerHeight); dirty = false; } return; }
      dirty = true; g.clearRect(0, 0, innerWidth, innerHeight); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
      trail.forEach((p) => { p.l -= dt * 5; }); trail = trail.filter((p) => p.l > 0);
      for (let i = 1; i < trail.length; i++) { const a = trail[i - 1], b = trail[i]; g.strokeStyle = `rgba(255,168,76,${(b.l * .55).toFixed(2)})`; g.lineWidth = b.l * 4.5 * (i / trail.length); g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); }
      for (const k of clashes) {
        k.t += dt / .42; const e = E.out5(clamp(k.t * 1.5)), f = 1 - ramp(k.t, .35, 1);
        for (const s of [-1, 1]) {
          g.save(); g.translate(k.x, k.y); g.rotate(s * (.95 - .2 * e) + k.r); const w = 92 * e, x0 = -46 - 60 * (1 - e);
          const gr = g.createLinearGradient(x0, 0, x0 + w, 0); gr.addColorStop(0, 'rgba(255,153,51,0)'); gr.addColorStop(.55, `rgba(255,190,110,${f})`); gr.addColorStop(1, `rgba(255,246,224,${f})`);
          g.fillStyle = gr; g.beginPath(); g.moveTo(x0, -1.6); g.quadraticCurveTo(x0 + w * .6, -6, x0 + w, 0); g.quadraticCurveTo(x0 + w * .6, 2, x0, 1.6); g.fill(); g.restore();
        }
        g.strokeStyle = `rgba(255,190,110,${f * .6})`; g.lineWidth = 2 * f; g.beginPath(); g.arc(k.x, k.y, 8 + 44 * e, 0, 7); g.stroke();
      }
      clashes = clashes.filter((k) => k.t < 1);
      for (const b of bits) { b.l -= dt * b.d; b.vy += 620 * dt; b.vx *= .985; b.x += b.vx * dt; b.y += b.vy * dt; if (b.l <= 0) continue; g.strokeStyle = `rgba(255,${140 + b.l * 110 | 0},${40 + b.l * 120 | 0},${b.l.toFixed(2)})`; g.lineWidth = b.s; g.beginPath(); g.moveTo(b.x, b.y); g.lineTo(b.x - b.vx * .022, b.y - b.vy * .022); g.stroke(); }
      bits = bits.filter((b) => b.l > 0);
    },
  };
})();
addEventListener('pointermove', (e) => {
  pointer.tx = (e.clientX / innerWidth) * 2 - 1; pointer.ty = 1 - (e.clientY / innerHeight) * 2;
  if (motion && !introOn && e.pointerType === 'mouse') fx.move(e.clientX, e.clientY);
}, { passive: true });
addEventListener('pointerdown', (e) => { if (motion && !introOn && e.button === 0) fx.clash(e.clientX, e.clientY); }, { passive: true });

/* ---------------------------------------------------------- moving around */
const wipe = $('#wipe');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
function targetOf(id) {
  const m = /^chapter-(\d)$/.exec(id), n = id === 'story' ? 1 : m ? +m[1] : 0;
  if (n && motion) return { y: chapterY(n), n, el: $('h3', cards[n - 1]) };
  if (id === 'top') return { y: 0, n: 0, el: $('.brand') };
  const el = document.getElementById(id); if (!el) return null;
  const mark = $('h2[tabindex],h3[tabindex]', el) || el, gap = $('.nav').getBoundingClientRect().height + (n ? 60 : 40);
  return { y: mark.getBoundingClientRect().top + scrollY - gap, n: -1, el: mark };
}
let moving = false;
async function goTo(id, how) {
  const t = targetOf(id); if (!t) return;
  const land = () => { scrollTo({ top: t.y, behavior: 'instant' }); sy = scrollY; if (motion && t.n >= 0) setScene(t.n, true); };
  if (!motion || how === 'jump') land();
  else if (how === 'smooth') { await glide(t.y); }
  else {
    if (moving) return; moving = true; sound.play('cloth');
    wipe.classList.add('in'); await wait(460); land(); figIn = 0;
    wipe.classList.remove('in'); wipe.classList.add('out'); await wait(540); wipe.classList.remove('out'); moving = false;
  }
  if (t.el && t.el.focus) t.el.focus({ preventScroll: true });
  history.replaceState(null, '', id === 'top' ? location.pathname + location.search : '#' + id);
}
function glide(y) {
  return new Promise((res) => {
    const y0 = scrollY, t0 = performance.now(), d = clamp(Math.abs(y - y0) * .9, 500, 1300); let stop = false;
    const quit = () => { stop = true; };
    for (const ev of ['wheel', 'touchstart', 'keydown']) addEventListener(ev, quit, { once: true, passive: true });
    (function step(n) { const k = clamp((n - t0) / d); if (!stop) scrollTo({ top: mix(y0, y, E.io3(k)), behavior: 'instant' }); if (k < 1 && !stop) requestAnimationFrame(step); else res(); })(t0);
  });
}
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]'); if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault(); goTo(a.getAttribute('href').slice(1), a.id === 'begin' || a.closest('.rail') ? 'smooth' : 'wipe');
});
/* arrow keys move between chapters, like levels */
addEventListener('keydown', (e) => {
  if (!motion || introOn || e.altKey || e.ctrlKey || e.metaKey || e.target.closest('input,dialog,button')) return;
  const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
  if (!d || scrollY > saga.offsetTop + saga.offsetHeight - vh) return;
  const n = clamp(shown + d, 0, CHAPTERS); e.preventDefault();
  scrollTo({ top: n ? chapterY(n) : 0, behavior: 'instant' });
});

/* highlight the nav link for the part on screen */
const navLinks = $$('.nav__links a');
const spots = ['timeline', 'legacy', 'ending', 'contact'].map((id) => document.getElementById(id));
function markNav() {
  const y = innerHeight * .45; let id = '';
  if (motion ? shown > 0 : $('#story').getBoundingClientRect().top < y) id = 'story';
  for (const s of spots) if (s.getBoundingClientRect().top < y) id = s.id;
  if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) id = 'contact';
  navLinks.forEach((a) => (a.hash === '#' + id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
  if (!motion) { let n = 0; cards.forEach((c, i) => { if (c.getBoundingClientRect().bottom < innerHeight * .8) n = i + 1; }); complete(n); }
}
addEventListener('scroll', markNav, { passive: true });

/* ------------------------------------------------------------ map + dates */
const map = $('#map'), fort = $('#fort'), range = $('#range'), scrub = $('#scrub');
const pins = FORTS.map((f, i) => {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'pin' + (f.left ? ' l' : ''); b.style.left = f.x + '%'; b.style.top = f.y + '%';
  b.setAttribute('aria-label', `${f.name}, ${f.year}`); b.innerHTML = `<span aria-hidden="true">${f.name.replace(' Fort', '')}</span>`;
  b.addEventListener('click', () => pick(i, true)); map.append(b); return b;
});
const ticks = FORTS.map((f, i) => {
  const b = document.createElement('button');
  b.type = 'button'; b.textContent = f.year; b.style.setProperty('--x', i / 6); b.setAttribute('aria-label', `${f.year}, ${f.name}`);
  b.addEventListener('click', () => pick(i, true)); $('#ticks').append(b); return b;
});
const route = $('#route');
const path = FORTS.map((f, i) => {
  const p = FORTS[i - 1], x = f.x * 10, y = f.y * 7; if (!p) return `M${x} ${y}`;
  const a = p.x * 10, b = p.y * 7, dx = x - a, dy = y - b; return `Q${(a + x) / 2 - dy * .16} ${(b + y) / 2 + dx * .16} ${x} ${y}`;
}).join('');
route.setAttribute('d', path); $('#routeBg').setAttribute('d', path);
/* how far along the line each stop is, so the line meets the markers */
const total = route.getTotalLength(), stops = FORTS.map((_, i) => {
  if (!i) return 0; const t = document.createElementNS('http://www.w3.org/2000/svg', 'path'); t.setAttribute('d', path.split('Q').slice(0, i + 1).join('Q')); return t.getTotalLength();
});
route.style.strokeDasharray = total;
let picked = -1, pos = 0, aim = 0, easing = 0;
function show(v) {
  pos = v; scrub.style.setProperty('--f', v / 6);
  const i = Math.min(5, Math.floor(v)); route.style.strokeDashoffset = total - mix(stops[i], stops[i + 1], v - i);
  pins.forEach((p, k) => p.classList.toggle('lit', k <= v + .01));
}
function pick(i, jump) {
  if (i !== picked) {
    picked = i; const f = FORTS[i];
    $('#fYear').textContent = f.year; $('#fName').textContent = f.name; $('#fPlace').textContent = f.place; $('#fText').textContent = f.text;
    $('#fLink').href = '#chapter-' + f.ch; $('#fLink').textContent = 'Open chapter ' + f.ch;
    pins.forEach((p, k) => p.setAttribute('aria-pressed', k === i)); ticks.forEach((t, k) => (k === i ? t.setAttribute('aria-current', 'true') : t.removeAttribute('aria-current')));
    range.setAttribute('aria-valuetext', `${f.year}, ${f.name}`);
    fort.classList.remove('swap'); void fort.offsetWidth; fort.classList.add('swap'); sound.play('tick');
  }
  if (jump) { aim = i; range.value = i; slide(); }
}
function slide() {
  cancelAnimationFrame(easing); if (!motion) { show(aim); return; }
  let last = performance.now();
  (function step(n) { const dt = Math.min(.05, (n - last) / 1000); last = n; const v = pos + (aim - pos) * (1 - Math.exp(-dt * 9)); if (Math.abs(aim - v) < .004) return show(aim); show(v); easing = requestAnimationFrame(step); })(last);
}
range.addEventListener('input', () => { cancelAnimationFrame(easing); show(+range.value); pick(Math.round(range.value)); });
range.addEventListener('change', () => { aim = Math.round(range.value); range.value = aim; slide(); });
range.addEventListener('keydown', (e) => {
  const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, Home: -9, End: 9 }[e.key]; if (!d) return;
  e.preventDefault(); pick(clamp(picked + d, 0, 6), true);
});

/* contour lines of an imagined Deccan: sea to the left, hills, then plateau */
function drawMap() {
  const c = $('#mapC'), r = map.getBoundingClientRect(); if (r.width < 4) return;
  const k = Math.min(devicePixelRatio || 1, 2), w = c.width = Math.round(r.width * k), h = c.height = Math.round(r.height * k), g = c.getContext('2d');
  const rnd = rng(19), P = Array.from({ length: 4096 }, rnd);
  const n2 = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, e = y - j, u = f * f * (3 - 2 * f), v = e * e * (3 - 2 * e), q = (a, b) => P[((a & 63) + (b & 63) * 64)]; return mix(mix(q(i, j), q(i + 1, j), u), mix(q(i, j + 1), q(i + 1, j + 1), u), v); };
  const fb = (x, y) => n2(x, y) * .5 + n2(x * 2.1 + 9, y * 2.1) * .28 + n2(x * 4.3, y * 4.3 + 5) * .15 + n2(x * 9, y * 9) * .07;
  const coast = (y) => .125 + y * .11 + (fb(3, y * 7) - .5) * .07 + (n2(40, y * 26) - .5) * .018;
  const height = (x, y) => { const d = x - coast(y); if (d < 0) return d * 2; const ridge = Math.exp(-(((d - .17 - (fb(8, y * 4) - .5) * .12) / .085) ** 2)); return d * .25 + ridge * (.45 + fb(x * 9, y * 9) * .75) + fb(x * 5, y * 5) * .34 * clamp(d * 5); };
  const bg = g.createLinearGradient(0, 0, w, h); bg.addColorStop(0, '#1b120b'); bg.addColorStop(1, '#0f0b08'); g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.beginPath(); for (let i = 0; i <= 200; i++) g.lineTo(coast(i / 200) * w, i / 200 * h); g.lineTo(w, h); g.lineTo(w, 0); g.closePath();
  g.save(); g.clip(); const lg = g.createLinearGradient(0, 0, w, 0); lg.addColorStop(0, '#3a2110'); lg.addColorStop(.42, '#2a190e'); lg.addColorStop(1, '#17100b'); g.fillStyle = lg; g.fillRect(0, 0, w, h); g.restore();
  g.strokeStyle = 'rgba(201,164,92,.22)'; g.lineWidth = k; /* sea lines */
  for (let y = 4; y < h; y += 9 * k) { const e = coast(y / h) * w - 7 * k; g.beginPath(); for (let x = -10; x < e; x += 4 * k) g.lineTo(x, y + Math.sin(x * .035 / k + y * .7) * 2 * k); g.stroke(); }
  const nx = 170, ny = Math.round(nx * h / w), F = new Float32Array((nx + 1) * (ny + 1));
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) F[j * (nx + 1) + i] = height(i / nx, j / ny);
  for (let lv = 1; lv < 22; lv++) {
    const L = lv * .055; g.strokeStyle = lv % 4 ? 'rgba(201,164,92,.2)' : 'rgba(236,190,110,.48)'; g.lineWidth = (lv % 4 ? .8 : 1.3) * k; g.beginPath();
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const a = F[j * (nx + 1) + i] - L, b = F[j * (nx + 1) + i + 1] - L, d = F[(j + 1) * (nx + 1) + i] - L, e = F[(j + 1) * (nx + 1) + i + 1] - L, pt = [];
      if (a * b < 0) pt.push([i + a / (a - b), j]); if (b * e < 0) pt.push([i + 1, j + b / (b - e)]); if (d * e < 0) pt.push([i + d / (d - e), j + 1]); if (a * d < 0) pt.push([i, j + a / (a - d)]);
      for (let q = 0; q + 1 < pt.length; q += 2) { g.moveTo(pt[q][0] / nx * w, pt[q][1] / ny * h); g.lineTo(pt[q + 1][0] / nx * w, pt[q + 1][1] / ny * h); }
    }
    g.stroke();
  }
  g.strokeStyle = '#ff9933'; g.lineWidth = 2 * k; g.beginPath(); for (let i = 0; i <= 300; i++) g.lineTo(coast(i / 300) * w, i / 300 * h); g.stroke();
}

/* --------------------------------------------------------- council of eight */
const sealG = $('#sealG'), seal = $('#seal');
const pt = (i, r) => { const a = -Math.PI / 2 + Math.PI / 8 + (i - 1) * Math.PI / 4; return [250 + Math.cos(a) * r, 250 + Math.sin(a) * r]; };
const ring = (r) => Array.from({ length: 8 }, (_, i) => pt(i, r).join(',')).join(' ');
sealG.innerHTML = `<polygon class="inner" points="${ring(168)}"/><polygon class="inner" points="${ring(150)}" style="fill:none"/>`
  + SEATS.map((_, i) => { const a = -Math.PI / 2 + i * Math.PI / 4; return `<line class="spoke" x1="${250 + Math.cos(a) * 155}" y1="${250 + Math.sin(a) * 155}" x2="${250 + Math.cos(a) * 185}" y2="${250 + Math.sin(a) * 185}"/>`; }).join('')
  + SEATS.map((_, i) => `<line class="edge" x1="${pt(i, 222)[0]}" y1="${pt(i, 222)[1]}" x2="${pt(i + 1, 222)[0]}" y2="${pt(i + 1, 222)[1]}"/>`).join('')
  + '<path class="blade" d="M245 106 L250 62 L255 106 Z"/>';
const sealEdges = $$('.edge', sealG), blade = $('.blade', sealG);
const FULL = { Nyaya: 'Nyayadhish', Pandit: 'Panditrao' };
let turn = 0;
const seats = SEATS.map(([name], i) => {
  const a = -Math.PI / 2 + i * Math.PI / 4, b = document.createElement('button');
  b.type = 'button'; b.className = 'seat'; b.textContent = name; b.setAttribute('aria-label', FULL[name] || name); b.style.left = 50 + Math.cos(a) * 41 + '%'; b.style.top = 50 + Math.sin(a) * 41 + '%';
  b.addEventListener('click', () => seat(i)); seal.append(b); return b;
});
function seat(i) {
  $('#mName').textContent = FULL[SEATS[i][0]] || SEATS[i][0];
  $('#mRole').textContent = SEATS[i][1].replace(/^(Nyayadhish|Panditrao)\. /, '');
  seats.forEach((s, k) => s.setAttribute('aria-pressed', k === i)); sealEdges.forEach((e, k) => e.classList.toggle('sel', k === i));
  turn += ((i * 45 - turn) % 360 + 540) % 360 - 180; blade.style.transform = `rotate(${turn}deg)`; sound.play('tick');
}

/* ------------------------------------------------------------------- share */
const dlg = $('#shareDlg'), msg = $('#shareMsg');
const PAGE = location.protocol.startsWith('http') ? location.origin + location.pathname : 'https://github.com/pratikcode7/Bhagva';
const LINE = 'The story of Chhatrapati Shivaji Maharaj, in eight short chapters.';
$('#shWa').href = 'https://wa.me/?text=' + encodeURIComponent(LINE + ' ' + PAGE);
$('#shX').href = 'https://twitter.com/intent/tweet?text=' + encodeURIComponent(LINE) + '&url=' + encodeURIComponent(PAGE);
$('#shFb').href = 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(PAGE);
const openShare = () => { msg.textContent = ''; dlg.showModal(); };
$('#share').addEventListener('click', openShare); $('#share2').addEventListener('click', openShare);
$('#shareX').addEventListener('click', () => dlg.close());
dlg.addEventListener('click', (e) => { if (e.target === dlg) { const r = dlg.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dlg.close(); } });
$('#copyBtn').addEventListener('click', async () => {
  let ok = false;
  try { await navigator.clipboard.writeText(PAGE); ok = true; } catch {
    const t = document.createElement('textarea'); t.value = PAGE; t.style.cssText = 'position:fixed;opacity:0'; dlg.append(t); t.select(); try { ok = document.execCommand('copy'); } catch { ok = false; } t.remove();
  }
  msg.textContent = ok ? 'Link copied.' : 'Copy this link: ' + PAGE; sound.play('coin');
});
if (navigator.share) { $('#shMore').hidden = false; $('#shMore').addEventListener('click', () => navigator.share({ title: document.title, text: LINE, url: PAGE }).catch(() => {})); }

/* ------------------------------------------------------------------- sound
   The music starts with the intro. Browsers often block sound until the first
   click or key press, so there is a button, and the first press also works. */
const music = $('#music'), withSound = $('#withSound'), soundBtn = $('#sound');
let muted = false, blocked = false;
function soundUI(on) {
  soundBtn.setAttribute('aria-pressed', on);
  withSound.hidden = !introOn; withSound.classList.toggle('playing', on);
  withSound.textContent = on ? 'Mute' : 'Play with sound';
}
async function playMusic(from = 0) {
  if (muted) return soundUI(false);
  music.volume = .95; music.currentTime = from;
  try { await music.play(); } catch { blocked = true; return soundUI(false); }
  if (muted) return stopMusic(); // muted while it was starting
  blocked = false; sound.set(true); sound.level(.22); soundUI(true);
}
function stopMusic() { music.pause(); sound.set(false); soundUI(false); }
/* fade out gently, then bring the effects back up */
function mixMusic() {
  if (music.paused) return;
  const left = (music.duration || 7) - music.currentTime;
  music.volume = .95 * clamp(left / 1.1);
}
music.addEventListener('ended', () => sound.level(.55));
document.addEventListener('visibilitychange', () => { if (document.hidden) music.pause(); else if (introOn && !muted && !blocked) music.play().catch(() => {}); });
function unlock(e) {
  if (!blocked || muted || e.target.closest?.('#sound,#withSound')) return;
  if (motion && shown > 0) { blocked = false; return; } // only on the landing page
  playMusic();
}
addEventListener('pointerup', unlock); addEventListener('keydown', unlock);
soundBtn.addEventListener('click', () => {
  muted = soundBtn.getAttribute('aria-pressed') === 'true';
  if (muted) return stopMusic();
  if (motion && shown > 0) { blocked = false; sound.set(true); sound.level(.55); soundUI(true); sound.play('clang'); } else playMusic();
});
withSound.addEventListener('click', () => {
  if (withSound.classList.contains('playing')) { muted = true; return stopMusic(); }
  muted = false; playIntro();
});

/* ------------------------------------------------------------------- intro */
const behind = [$('#main'), $('.nav'), $('footer'), $('.skip')];
let startedAt = 0, lastFocus = null;
function endIntro() {
  introOn = false; withSound.hidden = true; root.classList.remove('intro-on'); intro.classList.remove('burn', 'cover');
  behind.forEach((el) => { el.inert = false; });
  if (lastFocus) { lastFocus.focus({ preventScroll: true }); lastFocus = null; }
}
function playIntro() {
  if (!opening) return endIntro();
  introOn = true; startedAt = performance.now();
  scrollTo({ top: 0, behavior: 'instant' }); sy = 0; setScene(0, true);
  heroIn = 0; heroTxt.classList.add('pre');
  intro.classList.remove('burn'); root.classList.add('intro-on'); behind.forEach((el) => { el.inert = true; });
  opening.play(); intro.classList.remove('cover'); playMusic();
}
const skip = () => { if (introOn && opening && performance.now() - startedAt > 250) opening.skip(); };
intro.addEventListener('pointerdown', (e) => { if (!e.target.closest('button')) skip(); });
$('#skip').addEventListener('click', skip);
addEventListener('keydown', (e) => { if (introOn && !(e.target === withSound && (e.key === 'Enter' || e.key === ' ')) && !['Shift', 'Control', 'Alt', 'Meta', 'Tab', 'PrintScreen'].includes(e.key) && !/^F\d+$/.test(e.key)) skip(); });
$$('.replay').forEach((b) => b.addEventListener('click', async () => {
  lastFocus = b;
  if (!motion) { goTo('top'); return; }
  if (scrollY > 10) { await goTo('top'); lastFocus = $('#begin'); }
  playIntro();
}));

/* ------------------------------------------------------------------- start */
function measure() { vh = stage.clientHeight && motion ? stage.clientHeight : innerHeight; $$('.slant').forEach((s) => s.style.setProperty('--ang', Math.atan2(innerWidth * .06, innerWidth) * 180 / Math.PI + 'deg')); }
function stills() { if (world && !motion) $$('.snap').forEach((s) => world.still(+s.dataset.scene, s)); }
let rz;
addEventListener('resize', () => { measure(); fitPanels(); clearTimeout(rz); rz = setTimeout(() => { drawMap(); stills(); }, 160); });

async function start() {
  const deep = location.hash.slice(1);
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  pick(0, true); show(0); seat(0); measure(); drawMap();
  await Promise.all(Object.values(imgs).map((i) => i.decode().catch(() => {})));
  if (document.fonts) await Promise.race([document.fonts.load('700 80px Teko'), wait(1200)]).catch(() => {});
  try { world = makeWorld($('#world'), imgs); } catch (err) { console.warn('3D scenes are off:', err.message); world = null; }
  root.classList.toggle('gl', !!world);
  motion = !!world && !reduced.matches;
  if (motion) { try { opening = makeIntro($('#introC'), imgs, { burn() { intro.classList.add('burn'); heroTxt.classList.remove('pre'); world.st.hero = 0; }, done: endIntro }); } catch (err) { console.warn('Intro is off:', err.message); opening = null; } }
  root.classList.toggle('motion', motion);
  if (motion) {
    try { if (document.fonts) await Promise.race([document.fonts.load('800 60px Mukta', 'प्र'), wait(1200)]).catch(() => {});
      spine = makeSpine(spineC, await loadFigure(), imgs.face, sealText()); } catch (err) { console.warn('The 3D figure is off:', err.message); spine = null; }
    root.classList.toggle('spine', !!spine);
    if (spine) cards.forEach((c, i) => spine.setTitle(i, titleCard($('h3', c).textContent, `Chapter ${i + 1}`)));
  }
  measure(); fitPanels(); drawMap();
  if (motion) {
    for (const n of [0, 1]) world.warm(n);
    if (spine) { spine.setArt(0, world.shot(1, 960, 600)); shots.shift(); spine.draw(0, stage.clientWidth, stage.clientHeight, 1); }
    world.draw(0, stage.clientWidth, stage.clientHeight, devicePixelRatio || 1);
    requestAnimationFrame(loop);
    /* draw the other scenes ahead of time, when the browser is free */
    const idle = window.requestIdleCallback || ((f) => setTimeout(f, 250)); let n = 2;
    const prep = () => { if (n < 9) { if (introOn) return setTimeout(prep, 400); world.warm(n++); idle(prep); } }; setTimeout(prep, 600);
    if (deep && document.getElementById(deep)) { heroIn = 1; endIntro(); goTo(deep, 'jump'); } else playIntro();
  } else {
    endIntro(); stills();
    if (deep && document.getElementById(deep)) goTo(deep, 'jump');
  }
  markNav();
}
reduced.addEventListener('change', () => location.reload());
start().catch((err) => { console.warn(err); motion = false; root.classList.remove('motion'); endIntro(); });
