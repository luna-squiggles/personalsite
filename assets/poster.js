(() => {
'use strict';
/* Two dials for the ink */
const INK_SECONDS = 1.6;  // how long the colour takes to finish changing after a letter lands
const INK_DEPTH = .5;     // how much of the poster's height the speckled change is spread over

/* L and U are outlines from Big Shoulders Black (OFL), in font units. N and A are drawn in plain() below. */
const GLYPHS = {"L":[["M",80,0],["L",80,1600],["L",380,1600],["L",380,264],["L",774,264],["L",774,0],["Z"]],"U":[["M",488,-20],["Q",263,-20,166.0,73.0],["Q",69,166,66,382],["Q",62,684,62.0,991.5],["Q",62,1299,66,1600],["L",366,1600],["Q",362,1399,361.5,1181.0],["Q",361,963,362.5,745.0],["Q",364,527,366,326],["Q",366,277,398.0,250.5],["Q",430,224,488,224],["Q",547,224,577.5,250.5],["Q",608,277,608,326],["Q",610,527,611.5,745.0],["Q",613,963,612.5,1181.0],["Q",612,1399,608,1600],["L",908,1600],["Q",913,1299,913.0,991.5],["Q",913,684,908,382],["Q",905,166,808.5,73.0],["Q",712,-20,488,-20],["Z"]]};
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const poster = $('#poster'), lettersEl = $('#letters'), words = $('#words'), photo = $('#photo'), rules = $$('#rules i');
const still = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;

/* ---------- Four channels ---------- */
const COLS = [
  { ch: 'L', name: 'What I call myself', start: 0, picks: ['a designer', 'a filmmaker', 'an artist', 'a creative'] },
  { ch: 'U', name: 'Things I enjoy', start: 6, picks: [{ t: 'knitting,', does: 'sew the letter', act: c => sew(c) }, { t: 'making music,', does: 'open', act: (c, el) => openSheet('music', el) }, 'photography,', 'writing,', { t: 'creating things,', does: 'open', act: (c, el) => openSheet('cube', el) }, 'ice skating,', 'sailing,'] },
  { ch: 'N', name: 'Where to catch me', start: 0, picks: [{ place: 1, t: 'The National Gallery', does: 'open the museum map', act: (c, el) => openSheet('museums', el, 0) }, { t: 'with a pumpkin spice latte', does: 'spice up the poster', spice: 1, act: (c, el) => spice(el) },
    { place: 1, t: 'Derby Gate Library' }, { place: 1, t: 'Tate Modern', does: 'open the museum map', act: (c, el) => openSheet('museums', el, 1) },
    { place: 1, t: 'Double Black Cole Valley', does: 'open the coffee map', act: (c, el) => openSheet('coffee', el, 0) }] },
  { ch: 'A', name: 'Ways to reach me', start: 2, picks: ['my blog', 'on X', 'email', 'wave'] },
];
COLS.forEach((c, i) => {
  c.i = i; c.n = c.picks.length; c.pick = c.start; c.dir = 1;
  c.el = document.createElement('div');
  c.el.className = 'letter';
  c.el.innerHTML = '<svg aria-hidden="true"><path class="halo" style="stroke:var(--ink)" stroke-width="14"/><path class="halo" style="stroke:var(--ground)" stroke-width="7"/><path class="face"/></svg>';
  const set = (k, v) => c.el.setAttribute(k, v);
  set('role', 'slider'); set('tabindex', 0); set('aria-label', c.name);
  set('aria-valuemin', 1); set('aria-valuemax', c.n);
  lettersEl.append(c.el);
  c.marks = document.createElement('div'); c.marks.className = 'marks'; c.marks.setAttribute('aria-hidden', 'true');
  c.marks.innerHTML = '<i></i>'.repeat(c.n); $('#rules').after(c.marks);
  c.copy = $$(`.copy[data-col="${i}"]`);
  c.flick = $('.flick', words.querySelector(`p[data-col="${i}"]`));
  c.links = i === 3 ? $$('a, #wave', c.copy[0]) : null;
  c.links?.forEach(a => { a.className = 'word'; a.draggable = false; });
  const f = c.start / (c.n - 1);
  c.f = f; c.v = 0; c.target = f;      // the letter
  c.g = f; c.gv = 0;                   // the shape that trails after it
  c.k = f; c.kv = 0;                   // the colour, slowest of all
});

/* ---------- Letters: only the straight parts of the stems get longer, so weight never smears ---------- */
const ZONES = { L: [264, 1600], U: [382, 1600] };
/* N and A: straight lines only, every inside corner a true point. st = stem, in the L and U's weight. */
const pointed = new URLSearchParams(location.search).get('a') === 'point';
const poly = pts => 'M' + pts.map(p => p.map(v => v.toFixed(1)).join(' ')).join('L') + 'Z';
function plain(ch, w, h) {
  if (ch === 'N') {
    const st = w * .325, cut = h * (w - 2 * st) / (w - st); // where the diagonal meets each stem
    return poly([[0, 0], [st, 0], [w - st, cut], [w - st, 0], [w, 0], [w, h], [w - st, h], [st, h - cut], [st, h], [0, h]]);
  }
  const top = pointed ? 0 : w * .4, st = w * (pointed ? .285 : .3), run = (w - top) / 2;
  const inner = h * (w / 2 - st) / run;                     // height of the point inside
  const lo = h * (pointed ? .13 : .16), hi = lo + w * (pointed ? .25 : .28), at = y => st + run * y / h;
  return poly([[0, h], [run, 0], [w - run, 0], [w, h], [w - st, h], [w - at(lo), h - lo], [at(lo), h - lo], [st, h]])
    + poly([[at(hi), h - hi], [w - at(hi), h - hi], [w / 2, h - inner]]);
}
/* The same four letters for a wide, low band. t = weight of an upright; the slanting strokes are widened so they measure the same. */
function drawLetter(c, w, h) {
  const svg = c.el.firstChild;
  svg.setAttribute('width', w); svg.setAttribute('height', h);
  c.el.style.width = w + 'px'; c.el.style.height = h + 'px';
  const ink = (d, rule = 'nonzero') => $$('path', svg).forEach(p => { p.setAttribute('d', d); p.setAttribute('fill-rule', rule); });
  if (!GLYPHS[c.ch]) return ink(plain(c.ch, w, h), 'evenodd');
  const [lo, hi] = ZONES[c.ch], base = 900, s = w / base, top = (1600 - hi) * s, H = h;
  const wide = { L: 694, U: 851 }[c.ch], x0 = { L: 80, U: 62 }[c.ch];
  const mx = x => c.ch === 'L' ? (x > 700 ? 820 * s : (x - x0) * s) : (x - x0) * w / wide;
  const my = y => { // font y up -> px down
    const b = lo * s, u = y <= lo ? y * s : y >= hi ? H - (1600 - y) * s : lerp(b, H - top, (y - lo) / (hi - lo));
    return H - u;
  };
  const d = GLYPHS[c.ch].map(([op, ...p]) => op + p.map((v, i) => (i % 2 ? my(v) : mx(v)).toFixed(1)).join(' ')).join('');
  ink(d);
}

/* ---------- Words ---------- */
function showPick(c, dir) {
  const pick = c.picks[c.pick], text = pick.t || pick, plain = (pick.place ? 'at ' : '') + text.replace(/,$/, '');
  c.el.setAttribute('aria-valuenow', c.pick + 1);
  c.el.setAttribute('aria-valuetext', plain + (!c.links ? '' : c.pick === 3 ? ', press Enter to make the letters wave' : ', press Enter to open'));
  if (c.links) return c.links.forEach((a, k) => a.classList.toggle('picked', k === c.pick));
  const w = document.createElement(pick.href ? 'a' : 'span'), had = c.flick.contains(document.activeElement);
  w.className = 'word'; w.textContent = text; w.draggable = false;
  if (pick.spice) w.dataset.spice = '';
  if (pick.href) { w.href = pick.href; w.setAttribute('aria-label', plain); }
  else { w.setAttribute('role', 'button'); w.tabIndex = 0; w.setAttribute('aria-label', plain + (pick.does ? ', ' + pick.does : ', show another')); }
  const line = document.createElement('span'); line.className = 'line';
  if (pick.place) { const at = document.createElement('span'); at.textContent = '@\u00a0'; at.setAttribute('aria-hidden', 'true'); line.append(at); } // heard as "at" from the word's own label
  line.append(w); c.flick.replaceChildren(line);
  if (had) w.focus({ preventScroll: true });
  if (dir && !still.matches) {
    c.flick.style.clipPath = 'inset(0 -4px -.2em)';
    line.animate([{ transform: `translateY(${-dir * 100}%)` }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' }).finished.then(() => { if (line.isConnected) c.flick.style.clipPath = ''; }, () => {});
  }
}
/* A choice does its own thing when clicked; the ones with nothing to do yet move on to the next */
function press(c, el) { const pick = c.picks[c.pick]; pick.act ? pick.act(c, el) : next(c); }

/* ---------- Selecting text: one column at a time, and it copies out as a sentence ---------- */
let picking = null, point = null;
words.addEventListener('pointerdown', e => {
  const here = e.target.closest('.copy'); if (!here || e.button) return;
  if (e.pointerType === 'mouse') { picking = here; point = null; }
  $$('.copy').forEach(p => p.classList.toggle('here', p === here)); poster.classList.add('selecting');
});
// Once the mouse strays outside the column, keep the selection to the nearest line of the text it began in
function hold() {
  if (!picking || !point) return;
  const b = picking.getBoundingClientRect(), [x, y] = point, s = getSelection();
  if (!s.rangeCount || !picking.contains(s.anchorNode) || (x >= b.left && x <= b.right && y >= b.top && y <= b.bottom)) return;
  if (y < b.top || y > b.bottom) return s.extend(picking, y < b.top ? 0 : picking.childNodes.length);
  const at = document.caretRangeFromPoint?.(clamp(x, b.left + 1, b.right - 1), y);
  if (at && picking.contains(at.startContainer)) s.extend(at.startContainer, at.startOffset);
}
addEventListener('pointermove', e => { if (picking) { point = [e.clientX, e.clientY]; requestAnimationFrame(hold); } });
addEventListener('pointerup', () => { hold(); picking = null; });
words.addEventListener('mouseup', e => { const c = e.target.closest('.copy'); if (e.detail === 3 && c) setTimeout(() => getSelection().selectAllChildren(c)); });
for (const t of ['pointerup', 'pointercancel', 'blur']) addEventListener(t, () => poster.classList.remove('selecting', 'dragging'));
words.addEventListener('click', e => { // letting go of a selection on a link isn't a click on it
  const s = getSelection(); if (!s.isCollapsed && s.containsNode(e.target, true)) { e.preventDefault(); e.stopPropagation(); }
}, true);
document.addEventListener('copy', e => {
  const t = String(getSelection()).replace(/\s+/g, ' ').trim(); if (t) { e.clipboardData.setData('text/plain', t); e.preventDefault(); }
});

/* ---------- Layout ---------- */
const phone = matchMedia('(max-width: 700px), (max-height: 500px)');
let W, H, Hc, cw, small, lw, lh, R, edges, pad;
function layout() {
  if (poster.clientWidth < 200) return;
  W = poster.clientWidth; small = phone.matches;
  COLS.forEach(c => c.el.setAttribute('aria-orientation', 'vertical'));
  if (small) return stack();
  poster.style.height = ''; Hc = H = poster.clientHeight; cw = W / 5;
  R = Math.sqrt(cw * H);
  const rw = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--rule'));
  edges = [1, 2, 3, 4].map(k => k * cw);
  rules.forEach((r, k) => { r.style.top = r.style.width = r.style.height = ''; r.style.left = k < 4 ? Math.round(edges[k] - rw / 2) + 'px' : '-99px'; });
  pad = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--pad'));
  lw = cw - pad * 2; lh = H * .57;
  const m = 24, gap = 16;
  COLS.forEach(c => {
    drawLetter(c, lw, lh);
    c.x = c.i * cw + pad;
    c.copy.forEach(p => p.style.width = (cw - pad * 2 + 8) + 'px');
    // Room for the longest choice, so nothing ever runs off the poster
    let above = 0, below = 0;
    const keep = c.pick;
    c.picks.forEach((_, k) => {
      c.pick = k; showPick(c, 0);
      c.copy.forEach(p => { const h = ((p._h ??= [])[k] = p.offsetHeight) + gap; p.classList.contains('above') ? above = Math.max(above, h) : below = Math.max(below, h); });
    });
    c.pick = keep; showPick(c, 0);
    c.gap = gap;
    let a = m + above, b = H - m - below - lh;
    if (!above) a = Math.min(a, b - H * .16);          // letters may slip off the edge that has no words
    if (!below) b = Math.max(b, a + H * .16);
    if (b - a < H * .1) b = a + H * .1;
    c.y0 = a; c.y1 = b;
    [...c.marks.children].forEach((t, k) => t.style.transform = `translate(${c.i * cw}px,${lerp(a, b, k / (c.n - 1))}px)`);
  });
  tabDrop = tab.offsetTop + tab.offsetHeight + 8;
  size(); place(); showPhoto(); draw();
}
/* Phones: the same poster in portrait. LUNA stands across the top in four columns, its sentences are set underneath, then the photo.
   Held sideways, the letters take the left half and the sentences the right. */
let photoTop = 0;
function stack() {
  const css = getComputedStyle(document.documentElement), em = parseFloat(getComputedStyle(document.body).fontSize), rw = parseFloat(css.getPropertyValue('--rule'));
  pad = parseFloat(css.getPropertyValue('--pad'));
  const vh = document.documentElement.clientHeight, side = W > vh * 1.3, stage = side ? Math.round(W / 2) : W, tx = side ? stage + pad * 1.5 : pad, tw = W - tx - pad, gap = em * .72;
  cw = stage / 4;
  // Sentences first: each keeps room for its longest choice, so nothing below it ever moves
  let ty = 0; const rows = [];
  COLS.forEach(c => {
    const p = c.copy[c.copy.length - 1], keep = c.pick; let tall = 0;
    c.copy.forEach(q => q.style.width = q.tagName === 'H1' ? 'max-content' : tw + 'px');
    c.picks.forEach((_, k) => { c.pick = k; showPick(c, 0); tall = Math.max(tall, p.offsetHeight); });
    c.pick = keep; showPick(c, 0); rows.push(ty); ty += tall + gap;
  });
  ty -= gap;
  H = side ? Math.max(vh, ty + pad * 3) : Math.round(Math.max(W * .98, Math.min(W * 1.5, vh - ty - pad * 2.6 - 84)));
  photoTop = side ? H : Math.round(H + ty + pad * 2.6);
  const t0 = side ? pad * 1.5 : H + pad * 1.2;
  ph0 = Math.round(Math.min(W * .95, vh * .8)); Hc = photoTop + ph0; R = Math.sqrt(cw * H);
  const lay = (r, x, y, w, h) => { r.style.left = Math.round(x) + 'px'; r.style.top = Math.round(y) + 'px'; r.style.width = w + 'px'; r.style.height = h + 'px'; };
  rules.forEach((r, k) => k < 3 || side && k === 3 ? lay(r, (k + 1) * cw - rw / 2, 0, rw, H) : lay(r, 0, (k === 3 ? H : photoTop) - rw / 2, W, rw));
  const m = Math.max(5, cw * .07), top = pad, hi = em * 1.2 + 8;
  lw = cw - m * 2 - rw; lh = Math.min(H * .66, lw * 3.1);
  COLS.forEach((c, i) => {
    drawLetter(c, lw, lh);
    c.x = i * cw + m + rw / 2; c.gap = 8; c.ty = t0 + rows[i]; c.tx = tx;
    c.y0 = top + (i ? 0 : hi); c.y1 = H - lh - pad;
    [...c.marks.children].forEach((t, k) => t.style.transform = `translate(${i * cw}px,${lerp(c.y0, c.y1, k / (c.n - 1))}px)`);
  });
  // One more shape hangs over the top edge of the photo
  const y = photoTop / H, u = R / H;
  PHONE[4].nodes = side ? [] : [[3, 3.84, y - .03 * u, 0, .095, .1, .2], [3, 3.74, y + .1 * u, 0, .1, .1, .1], [3, 3.5, y + .31 * u, .02, .19, .15, .2]];
  PHONE[4].holes = side ? [] : [[3, 3.5, y + .32 * u, .02, .075, .15, .3]];
  tabDrop = tab.offsetTop + tab.offsetHeight + 8;
  size(); place(); showPhoto(); draw();
}
function place() {
  if (small) {
    for (const c of COLS) {
      const y = lerp(c.y0, c.y1, c.f);
      c.el.style.transform = `translate3d(${c.x}px,${y}px,0)`;
      c.copy[c.copy.length - 1].style.transform = `translate3d(${c.tx}px,${c.ty}px,0)`;
      if (!c.i) c.copy[0].style.transform = `translate3d(${c.x}px,${y - c.gap - c.copy[0].offsetHeight}px,0)`;
    }
    return;
  }
  for (const c of COLS) {
    const y = lerp(c.y0, c.y1, c.f);
    c.el.style.transform = `translate3d(${c.x}px,${y}px,0)`;
    for (const p of c.copy) {
      const py = p.classList.contains('above') ? y - c.gap - p._h[c.pick] : y + lh + c.gap;
      p.style.transform = `translate3d(${c.x}px,${py}px,0)`;
    }
  }
}

/* ---------- Photo: the crop opens up (the picture itself never zooms) and pushes the poster along ---------- */
const img = $('img', photo), opener = $('#opener'), slab = [$('#rules'), $('#letters'), words, ...$$('.marks')];
const pic = { e: 0, v: 0, open: false, hover: false };
const tab = $('span', opener); let tabDrop = 0;
let shift = 0, ph0 = 0;
const RATIO = 1600 / 1067, FACE = .9966;            // where Luna is, across, in picture heights
const goal = () => pic.open ? 1 : pic.hover && !small ? (cw * .75) / Math.max(1, Math.min(W, H * RATIO) - cw) : 0;
function showPhoto() {
  const e = pic.e;
  if (small) {
    // One size of picture throughout: the band is a window on to it, and opening only makes the window taller
    const ih = Math.max(W / RATIO, Math.min(W * 1.6, innerHeight * .88), ph0), h = lerp(ph0, ih, e);
    shift = 0; photo.style.width = opener.style.width = ''; img.style.height = ih + 'px';
    photo.style.height = opener.style.height = h + 'px'; poster.style.height = photoTop + h + 'px';
    img.style.transform = `translate3d(${-clamp(ih * FACE - W * .56, 0, Math.max(0, ih * RATIO - W))}px,${-clamp(ih * .32 - ph0 / 2, 0, Math.max(0, ih - ph0)) * (1 - e)}px,0)`;
    if (pic.open && (e < .999 || still.matches)) scrollTo(0, Math.max(scrollY, photoTop + Math.min(h, innerHeight) - innerHeight)); // keep the growing picture on screen
  } else {
    const full = Math.min(W, H * RATIO), w = cw + (full - cw) * e;
    shift = w - cw; photo.style.height = opener.style.height = '';
    photo.style.width = opener.style.width = w + 'px'; img.style.height = H + 'px';
    const rest = H * FACE - cw / 2, end = clamp(H * FACE - full / 2, 0, H * RATIO - full);
    img.style.transform = `translate3d(${-lerp(rest, end, e)}px,0,0)`;
  }
  // Close hangs from the top edge and is let down as the last of the photo opens, so it always knows the way back
  const t = clamp((e - .4) / .6, 0, 1.2);
  tab.style.visibility = t > .002 ? 'visible' : ''; tab.style.transform = `translate3d(0,${((t - 1) * tabDrop).toFixed(2)}px,0)`;
  for (const el of slab) el.style.transform = shift ? `translate3d(${-shift}px,0,0)` : '';
}
function setOpen(on) {
  if (on === pic.open) return;
  pic.open = on; pic.hover = false;
  opener.setAttribute('aria-expanded', on); opener.setAttribute('aria-label', on ? 'Close the photo' : 'Show the whole photo'); poster.classList.toggle('opened', on);
  if (!small) for (const el of [words, lettersEl]) el.inert = on;
  if (!on) opener.focus({ preventScroll: true });
  if (still.matches) { pic.e = goal(); pic.v = 0; showPhoto(); draw(); } else wake();
}
// The shape lying on the photo swells and wobbles when the photo is touched
const puff = { e: 0, v: 0, on: false };
const breathe = on => { if (puff.on === on || still.matches) return; puff.on = on; wake(); };
opener.addEventListener('pointerenter', e => { if (!held && !e.buttons || e.pointerType !== 'mouse') breathe(true); });
for (const t of ['pointerleave', 'pointercancel']) opener.addEventListener(t, () => breathe(false));
let hoverT;
opener.addEventListener('pointerenter', e => { if (e.pointerType !== 'mouse' || held || e.buttons) return; clearTimeout(hoverT); hoverT = setTimeout(() => { if (held) return; pic.hover = true; still.matches ? (pic.e = goal(), showPhoto(), draw()) : wake(); }, 90); });
opener.addEventListener('pointerleave', () => { clearTimeout(hoverT); if (!pic.hover) return; pic.hover = false; still.matches ? (pic.e = goal(), showPhoto(), draw()) : wake(); });
opener.addEventListener('click', () => { clearTimeout(hoverT); setOpen(!pic.open); });
poster.addEventListener('click', e => { if (pic.open && !small && !opener.contains(e.target)) setOpen(false); });
addEventListener('keydown', e => { if (e.key === 'Escape' && pic.open) setOpen(false); });

/* ---------- Ink: flat shapes with a printed grain, on one sheet behind the letters and one in front ----------
   Node: [channel it follows, x in columns, y in poster heights, travel, radius, sideways drift, swell]
   weave: per column, three letters: the rule on its left, then the left and right half of its letter.
   f = the ink passes in front, b = behind. Changes over happen in the bare gutters, where they can't be seen.
   A shape keeps its outline across a rule but is printed in the other ink on the far side; the rule lies on the join.
   As a letter moves, a stippled front of the second ink climbs through its column from the far end. */
/* { line: k } is a join: where a shape crosses line k it runs level, halfway between the bodies either side of it,
   and thins as they pull apart, so it stretches like something thick being drawn out. Any steep drop happens inside a column. */
const WIDE = [
  { nodes: [[0, -.06, .36, .24, .06, .1, .3], [0, .60, .45, .34, .165, 0, -.2], { line: 1, r: .135 }, [1, 1.56, .45, .24, .165, 0, .1], { line: 2, r: .12 }, [2, 2.30, .70, .20, .11, 0, -.2], [2, 2.54, .97, -.12, .125, .1, .2]],
    holes: [[1, 1.57, .455, .24, .062, 0, .3]], weave: 'bbb fff fff bbb bbb' },
  { nodes: [[1, 1.50, -.05, .14, .10, .1, .3], [1, 1.70, .02, .14, .125, 0, .2], { line: 2, r: .115 }, [2, 2.48, .20, .20, .125, 0, -.2]],
    holes: [], weave: 'bbb bbb bbb bbb bbb' },
  { nodes: [[2, 2.60, .46, .20, .105, 0, .2], { line: 3, r: .125 }, [3, 3.50, .66, .22, .15, 0, .1], { line: 4, r: .105 }, [3, 4.52, .82, -.10, .175, .1, .2]],
    holes: [[3, 4.52, .83, -.10, .07, .2, .5]], weave: 'bbb bbb fff fff fff' },
  { nodes: [[0, .14, 1.0, .10, .10, .1, -.1], [0, .62, .95, .08, .115, .05, -.2], { line: 1, r: .085 }, [1, 1.44, 1.05, -.05, .09, 0, .2]], holes: [], weave: 'bbb bbb bbb bbb bbb' },
];
/* The phone's shapes: the same poster, drawn for narrower columns. The last one is placed over the photo in stack() */
const PHONE = [
  { ...WIDE[0], nodes: [[0, -.06, .40, .24, .07, .1, .3], [0, .60, .50, .34, .15, 0, -.2], { line: 1, r: .125 }, [1, 1.56, .47, .24, .155, 0, .1], { line: 2, r: .115 }, [2, 2.36, .66, .20, .11, 0, -.2], [2, 2.5, .84, -.08, .115, .1, .2]] },
  { ...WIDE[1] },
  { ...WIDE[2] },
  { ...WIDE[3], nodes: [[0, .10, .93, .08, .10, .1, -.1], [0, .62, .87, .08, .11, .05, -.2], { line: 1, r: .085 }, [1, 1.44, .99, -.05, .08, 0, .2]] },
  { nodes: [], holes: [], id: 3, photo: true, weave: 'bbb bbb bbb bbb bbb' },
];
for (const bl of [...WIDE, ...PHONE]) bl.front = [...bl.weave.replace(/ /g, '')].map(v => +(v === 'f'));
const MAXS = 26, MAXH = 6;
const INKS = ['#ff9ed1', '#33040f', '#ff4a1c', '#12a85c']; // paper, letters, first ink, second ink

const FRAG = `precision highp float;
uniform vec2 res; uniform float dpr, cw, R, H, layer, phase, big; uniform vec3 ink1, ink2;
uniform vec3 A[${MAXS}], B[${MAXS}]; uniform float own[${MAXS}]; uniform vec4 holes[${MAXH}]; uniform float weave[60]; uniform float shift, pad, depth, flip1, flip2, mixes[5];
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
float smin(float a, float b, float k){ float h = max(k - abs(a-b), 0.) / k; return min(a,b) - h*h*h*k/6.; }
float cone(vec2 p, vec3 a, vec3 b){ vec2 pa = p-a.xy, ba = b.xy-a.xy; float h = clamp(dot(pa,ba)/max(dot(ba,ba),1.), 0., 1.);
  h = h*h*(3.-2.*h)*.6 + h*.4; return length(pa - ba*h) - mix(a.z, b.z, h); }
float zone(float x){ float k = clamp(floor((x + pad * .5) / cw), 0., 4.), l = x - k * cw; return k * 3. + (l < pad * .8 ? 0. : l < cw * .5 ? 1. : 2.); }
void main(){
  vec2 p = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y) / dpr; p.x += shift;
  vec2 q = p / R * 4.2;
  vec2 w = p + R * .035 * vec2(sin(q.y*1.7 + phase*2.1) + .6*sin(q.y*3.1 - q.x*1.3), sin(q.x*1.9 - phase*1.6) + .6*sin(q.x*2.7 + q.y*1.1));
  float hit = 0., za = zone(p.x - 1.), zb = zone(p.x + 1.); // the two sheets overlap by a hair where they swap, so no seam shows
  vec4 d = vec4(1e5); // distance to each of the four shapes
  for (int i = 0; i < ${MAXS}; i++) {
    float o = own[i]; if (o < -.5) continue;
    float e = cone(w, A[i], B[i]), k = R * .15;
    if (o < .5) d.x = smin(d.x, e, k); else if (o < 1.5) d.y = smin(d.y, e, k); else if (o < 2.5) d.z = smin(d.z, e, k); else d.w = smin(d.w, e, k);
  }
  for (int i = 0; i < ${MAXH}; i++) {
    float o = holes[i].w; if (o < -.5) continue;
    float e = length((w - holes[i].xy) * vec2(1.25,.8)) - holes[i].z, k = R * .05;
    if (o < .5) d.x = -smin(-d.x, e, k); else if (o < 1.5) d.y = -smin(-d.y, e, k); else if (o < 2.5) d.z = -smin(-d.z, e, k); else d.w = -smin(-d.w, e, k);
  }
  for (int b = 0; b < 4; b++) {
    float on = 0.;
    for (int i = 0; i < 15; i++) if ((abs(float(i) - za) < .5 || abs(float(i) - zb) < .5) && abs(weave[b*15+i] - layer) < .5) on = 1.;
    float here = clamp(.5 - (b == 0 ? d.x : b == 1 ? d.y : b == 2 ? d.z : d.w) * dpr, 0., 1.);
    if (on > .5 && here > hit) hit = here;
  }
  if (hit <= 0.) discard;
  float c = clamp(floor(p.x / cw), 0., 4.), m = 0.;
  for (int i = 0; i < 5; i++) if (abs(float(i) - c) < .5) m = mixes[i];
  // Grain stays put, like tooth in the paper; round-ish specks rather than pixels
  float n = clamp((noise(p * .9) - .5) * 1.15 + .5, 0., 1.) * .8 + noise(p * .3 + 5.) * .12 + noise(p * .11 + 9.) * .08;
  float t = clamp(.5 + (p.y / H - mix(1.03 + depth * .5, -.03 - depth * .5, m)) / depth, 0., 1.) * .92 + .055;
  if (p.y > flip1) t = p.x < 2. * cw ? .055 : .975; if (p.y > flip2) t = .055; // across a level rule it prints in the other ink too
  vec3 col = mix(ink1, ink2, smoothstep(n - .02, n + .02, t));
  float miss = smoothstep(.925, .955, noise(p * .7 + 71.)) * step(.35, noise(p * .03)); // where the ink didn't take
  gl_FragColor = vec4(col, 1.) * hit * (1. - miss);
}`;
function sheet(canvas, layer) {
  const gl = canvas.getContext('webgl', { premultipliedAlpha: true, antialias: false });
  if (!gl) return null;
  const mk = (t, src) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s)); return s; };
  let u;
  const init = () => {
    const pr = gl.createProgram();
    gl.attachShader(pr, mk(gl.VERTEX_SHADER, 'attribute vec2 v; void main(){ gl_Position = vec4(v, 0., 1.); }'));
    gl.attachShader(pr, mk(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(pr); gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const v = gl.getAttribLocation(pr, 'v'); gl.enableVertexAttribArray(v); gl.vertexAttribPointer(v, 2, gl.FLOAT, false, 0, 0);
    u = n => gl.getUniformLocation(pr, n);
    const loc = {}, get = u; u = n => loc[n] ??= get(n);
  };
  init();
  canvas.addEventListener('webglcontextlost', e => e.preventDefault());
  canvas.addEventListener('webglcontextrestored', () => { init(); draw(); });
  return { canvas, gl, layer, u: n => u(n) };
}
const sheets = [sheet($('#back'), 0), sheet($('#front'), 1)].filter(Boolean);
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
let dpr = 1;
function size() {
  dpr = Math.min(devicePixelRatio || 1, 2);
  for (const { canvas } of sheets) { const w = Math.round(W * dpr), h = Math.round(Hc * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } canvas.style.height = Hc + 'px'; }
}
function draw() {
  if (latte.layer) { paint(LATTE); latte.sheets.forEach(([from, to]) => { if (to.width !== from.width || to.height !== from.height) { to.width = from.width; to.height = from.height; } const x = to.getContext('2d'); x.clearRect(0, 0, to.width, to.height); x.drawImage(from, 0, 0); }); }
  paint(INKS);
}
function paint(inks) {
  const blobs = small ? PHONE : WIDE, a = [], b = [], own = [], holes = [], weave = [];
  let onPhoto = false;
  const spot = ([c, x, y, amp, r, dx, dr], hole) => {
    if (onPhoto || x > 4 && !small) { r *= 1 + puff.e * (hole ? .5 : .2); y -= puff.e * .015; }
    const g = COLS[c].g - .5, squash = clamp(COLS[c].gv * .05, -.25, .25);
    return [(x + dx * g) * cw, (y + amp * g) * H, Math.max(0, r * (1 + dr * g) * (1 - Math.abs(squash)) * R)];
  };
  blobs.forEach((bl, k) => {
    k = bl.id ?? k; onPhoto = !!bl.photo;
    const n = bl.nodes.flatMap((nd, i) => {
      if (!nd.line) return [spot(nd)];
      const l = spot(bl.nodes[i - 1]), q = spot(bl.nodes[i + 1]);
      const mid = (l[1] + q[1]) / 2, dy = q[1] - l[1], far = Math.min(1, Math.abs(dy) / (H * .45)), rad = nd.r * R * (1 - .42 * far);
      return [-1, 1].map(e => [(nd.line + e * .19) * cw, mid + e * dy * .06, rad]);
    });
    for (let i = 0; i < n.length - 1; i++) { a.push(...n[i]); b.push(...n[i + 1]); own.push(k); }
    bl.holes.forEach(h => { const s = spot(h, true); if (s[2] > .5) holes.push(...s, k); });
    if (bl.id === undefined) weave.push(...bl.front);
  });
  while (own.length < MAXS) { a.push(0, 0, 0); b.push(0, 0, 0); own.push(-9); }
  while (holes.length < MAXH * 4) holes.push(0, 0, 0, -9);
  for (const { canvas, gl, layer, u } of sheets) {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(u('res'), canvas.width, canvas.height); gl.uniform1f(u('dpr'), dpr);
    gl.uniform1f(u('cw'), cw); gl.uniform1f(u('R'), R); gl.uniform1f(u('H'), H); gl.uniform1f(u('layer'), layer); gl.uniform1f(u('shift'), shift); gl.uniform1f(u('pad'), pad);
    gl.uniform1f(u('phase'), COLS[0].g + COLS[1].g * 1.3 + COLS[2].g * .8 + COLS[3].g * 1.1);
    // The photo's strip runs opposite to the A, so the two never print alike where they meet
    gl.uniform1fv(u('mixes'), [...COLS.map((c, i) => clamp(i === 3 ? c.k * 1.5 : c.k, 0, 1)), clamp(1 - 1.5 * COLS[3].k, 0, 1)]); gl.uniform1f(u('depth'), INK_DEPTH); gl.uniform1f(u('flip1'), small ? H : 1e5); gl.uniform1f(u('flip2'), small ? photoTop : 1e5);
    gl.uniform3fv(u('ink1'), rgb(inks[2])); gl.uniform3fv(u('ink2'), rgb(inks[3]));
    gl.uniform3fv(u('A'), a); gl.uniform3fv(u('B'), b); gl.uniform1fv(u('own'), own); gl.uniform4fv(u('holes'), holes); gl.uniform1fv(u('weave'), weave);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}

/* ---------- Weight: letters are sprung, the ink is slower and heavier, and everything comes to rest ---------- */
let raf = 0, last = 0, held = null;
const INK_W = 3.7 / INK_SECONDS;
const wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };
function tick(now) {
  let dt = Math.min(.05, (now - last) / 1000), moving = false; last = now;
  if (kicks.length && !still.matches && kick(now)) moving = true;
  const steps = Math.max(1, Math.ceil(dt / .008)), h = dt / steps;
  for (let s = 0; s < steps; s++) {
    for (const c of COLS) {
      const grip = c === held, k = grip ? 420 : 130, z = grip ? 34 : 15;
      c.v += ((c.target - c.f) * k - c.v * z) * h; c.f += c.v * h;
      c.gv += ((c.f - c.g) * 34 - c.gv * 6.4) * h; c.g += c.gv * h;
      c.kv += ((clamp(c.target, 0, 1) - c.k) * INK_W * INK_W - c.kv * 2 * INK_W) * h; c.k += c.kv * h;
    }
    pic.v += ((goal() - pic.e) * 60 - pic.v * 15.5) * h; pic.e += pic.v * h;
    latte.v += (latte.on ? (1 - latte.e) * 26 - latte.v * 10.4 : -latte.e * 90 - latte.v * 19) * h; latte.e += latte.v * h;
    sheetPop.v += (sheetPop.open || !sheetPop.el ? ((sheetPop.open ? 1 : 0) - sheetPop.e) * 60 - sheetPop.v * 15.5 : (-.14 - sheetPop.e) * 130 - sheetPop.v * 22) * h; // closing aims just past shut, so it doesn't dawdle at the end
    puff.v += (((puff.on ? 1 : 0) - puff.e) * 110 - puff.v * 9.5) * h; puff.e += puff.v * h; sheetPop.e += sheetPop.v * h;
  }
  if (settle && drift(now)) moving = true;
  for (const c of COLS) {
    if (Math.abs(c.target - c.f) + Math.abs(c.v) * .1 + Math.abs(c.f - c.g) + Math.abs(c.gv) * .1 > .0006) moving = true;
    else { c.f = c.g = c.target; c.v = c.gv = 0; }
    if (Math.abs(clamp(c.target, 0, 1) - c.k) + Math.abs(c.kv) * .2 > .0015) moving = true; else { c.k = clamp(c.target, 0, 1); c.kv = 0; }
  }
  if (Math.abs(goal() - pic.e) + Math.abs(pic.v) * .1 > .0004) moving = true; else { pic.e = goal(); pic.v = 0; }
  for (const z of [latte, sheetPop, puff]) { const g = +!!(z.on || z.open); if (Math.abs(g - z.e) + Math.abs(z.v) * .1 > .0006) moving = true; else { z.e = g; z.v = 0; } }
  if (held) moving = true;
  if (stitch && needle(now)) moving = true;
  place(); showPhoto(); draw(); showLatte(); showSheet();
  raf = moving ? requestAnimationFrame(tick) : 0;
}
function setPick(c, k) {
  k = clamp(k, 0, c.n - 1);
  if (k === c.pick) return;
  const dir = Math.sign(k - c.pick); c.pick = k; showPick(c, dir);
}
function go(c, k) {
  setPick(c, k); c.target = c.pick / (c.n - 1);
  if (still.matches) { c.f = c.g = c.k = c.target; c.v = c.gv = c.kv = 0; place(); draw(); } else wake();
}
const next = c => { if (c.pick + c.dir < 0 || c.pick + c.dir >= c.n) c.dir *= -1; go(c, c.pick + c.dir); };

/* ---------- Pumpkin spice: a second printing of the poster in warmer inks, let through a hole that spreads from the word ---------- */
const LATTE = ['#f79a34', '#2b1206', '#cf6430', '#fff1d8'];  // pumpkin, dark coffee, cinnamon, foam
const LATTE_HOLD = 2000; // ms at full strength before it eases back
const latte = { e: 0, v: 0, on: false, layer: null, pairs: [], sheets: [], timer: 0, at: [0, 0] };
function spice(el) {
  if (latte.on) return cool();                          // the same word again turns it off
  const b = el.getBoundingClientRect(), p = poster.getBoundingClientRect();
  clearTimeout(latte.timer); latte.timer = setTimeout(cool, still.matches ? LATTE_HOLD : LATTE_HOLD + 900);
  latte.on = true;
  if (!latte.layer) {
    latte.at = [b.left + Math.min(b.width, 200) / 2 - p.left, b.top + b.height / 2 - p.top];
    const layer = latte.layer = document.createElement('div');
    layer.id = 'latte'; layer.inert = true; layer.setAttribute('aria-hidden', 'true');
    layer.style.setProperty('--ground', LATTE[0]); layer.style.setProperty('--ink', LATTE[1]);
    const from = [...poster.children];
    for (const n of from) layer.append(n.cloneNode(true));
    const all = r => [...r.querySelectorAll('*')], to = [...layer.children];
    latte.sheets = []; latte.pairs = [];
    from.forEach((n, i) => [n, ...all(n)].forEach((a, k) => {
      const z = k ? all(to[i])[k - 1] : to[i];
      if (a.tagName === 'CANVAS') latte.sheets.push([a, z]);
      if (a.matches('#photo, #photo img, #rules, #letters, #words, .marks, .letter, .copy, #opener, #opener span')) latte.pairs.push([a, z]);
      if (a.matches('.flick')) latte.pairs.push([a, z, true]);
      z.removeAttribute('tabindex');
    }));
    poster.append(layer);
  }
  if (still.matches) { latte.e = 1; draw(); showLatte(); } else wake();
}
function cool() { if (!latte.on) return; clearTimeout(latte.timer); latte.on = false; still.matches ? unspice() : wake(); }
// Anything else that's pressed ends it too, and still does its own job
for (const t of ['pointerdown', 'click']) addEventListener(t, e => { if (!e.target.closest?.('[data-spice]')) cool(); }, true);
addEventListener('keydown', e => { if (e.key === 'Escape' || e.target.closest?.('.letter') && /^(Arrow|Home|End|Page|Enter| )/.test(e.key)) cool(); }, true);
function unspice() { latte.layer?.remove(); latte.layer = null; latte.e = latte.v = 0; }
function showLatte() {
  if (!latte.layer) return;
  if (!latte.on && latte.e < .004) return unspice();
  for (const [a, z, words] of latte.pairs) {
    if (words) { if (a.textContent !== z.textContent) z.innerHTML = a.innerHTML; }
    else { z.style.cssText = a.style.cssText; if (a.className !== z.className) z.className = a.className; }
  }
  const [x, y] = latte.at, far = Math.hypot(Math.max(x, W - x), Math.max(y, poster.offsetHeight - y)) * 1.2, rad = far * Math.max(0, latte.e), pts = [];
  if (latte.e > .995) return latte.layer.style.clipPath = 'none';
  for (let i = 0; i < 72; i++) { const a = i / 72 * Math.PI * 2, wob = 1 + .07 * Math.sin(a * 3 + 1 + latte.e * 2) + .045 * Math.sin(a * 5 - latte.e * 3); pts.push(`${(x + Math.cos(a) * rad * wob).toFixed(1)}px ${(y + Math.sin(a) * rad * wob).toFixed(1)}px`); }
  latte.layer.style.clipPath = `polygon(${pts})`;
}

/* ---------- Knitting: the U is sewn over in cross stitch, one X at a time, then unpicked ---------- */
let stitch = null;
function sew(c) {
  if (stitch) { stitch.until = performance.now() + 2600; if (stitch.dir < 0) { stitch.dir = 1; } return wake(); }
  const pr = Math.min(devicePixelRatio || 1, 2), cv = document.createElement('canvas'), x = cv.getContext('2d');
  const s = lw / Math.max(14, Math.round(lw / 11.5)), m = 6, d = $('.face', c.el).getAttribute('d'), shape = new Path2D(d);
  cv.width = (lw + m * 2) * pr; cv.height = (lh + m * 2) * pr;
  cv.style.cssText = `position:absolute;left:${-m}px;top:${-m}px;width:${lw + m * 2}px;height:${lh + m * 2}px`;
  x.setTransform(pr, 0, 0, pr, m * pr, m * pr);
  const rows = Math.round(lh / s), sy = lh / rows, cells = [], turn = lh - lw / 2; let seed = 7;
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647 - .5;
  const probe = document.createElement('canvas').getContext('2d');
  for (let r = 0; r < rows; r++) for (let k = 0; k < Math.round(lw / s); k++) {
    const cx = (k + .5) * s, cy = (r + .5) * sy; if (!probe.isPointInPath(shape, cx, cy)) continue;
    // down one side, round the bowl, up the other
    const side = cx < lw / 2, along = cy < turn ? (side ? r : 1e5 - r) : 1e4 + (Math.PI - Math.atan2(cy - turn, cx - lw / 2)) * 100;
    cells.push({ cx, cy, along: cy < turn ? along + (r % 2 ? cx : lw - cx) / lw : along, j: [rnd(), rnd(), rnd(), rnd(), rnd(), rnd()] });
  }
  cells.sort((a, b) => a.along - b.along);
  stitch = { c, cv, x, s, sy, m, shape, cells, done: 0, drawn: -1, dir: 1, until: 0, last: 0 };
  c.el.append(cv); $('.face', c.el).style.visibility = 'hidden';
  if (still.matches) { stitch.done = cells.length; thread(); setTimeout(cut, 2600); } else { stitch.last = performance.now(); needle(stitch.last); wake(); }
}
const INK_THREAD = () => latte.layer && latte.on ? LATTE[1] : INKS[1];
function leg(x, a, b, w, j) { // one strand of thread, plump in the middle, with its twist showing
  const nx = b[1] - a[1], ny = a[0] - b[0], l = Math.hypot(nx, ny) || 1, ux = nx / l, uy = ny / l, bow = j * 1.4;
  const mid = [(a[0] + b[0]) / 2 + ux * bow, (a[1] + b[1]) / 2 + uy * bow];
  x.lineCap = 'round';
  const line = (off, wd, col) => { x.beginPath(); x.moveTo(a[0] + ux * off, a[1] + uy * off); x.quadraticCurveTo(mid[0] + ux * off * 1.5, mid[1] + uy * off * 1.5, b[0] + ux * off, b[1] + uy * off); x.lineWidth = wd; x.strokeStyle = col; x.stroke(); };
  line(0, w, INK_THREAD());
  line(-w * .2, w * .13, '#8a3346'); line(w * .12, w * .1, '#6a2234');
}
function cross(g, k, part) {
  const { x, s, sy } = g, q = g.cells[k], j = q.j, r = .36, w = s * .33, e = .9;
  const A = [q.cx - s * r + j[0] * e, q.cy + sy * r + j[1] * e], B = [q.cx + s * r + j[2] * e, q.cy - sy * r + j[3] * e];
  const C = [q.cx - s * r + j[3] * e, q.cy - sy * r + j[4] * e], D = [q.cx + s * r + j[5] * e, q.cy + sy * r + j[0] * e];
  const t1 = clamp(part * 2, 0, 1), t2 = clamp(part * 2 - 1, 0, 1);
  if (t1) leg(x, A, [lerp(A[0], B[0], t1), lerp(A[1], B[1], t1)], w, j[4] * t1);
  if (t2) leg(x, C, [lerp(C[0], D[0], t2), lerp(C[1], D[1], t2)], w, j[5] * t2);
}
function thread() { // solid where the needle hasn't been, crosses where it has
  const g = stitch, { x, s, sy, m } = g, n = Math.floor(g.done);
  x.clearRect(-m, -m, lw + m * 2, lh + m * 2);
  x.fillStyle = INK_THREAD(); x.fill(g.shape);
  x.save(); x.globalCompositeOperation = 'destination-out'; x.beginPath();
  for (let i = 0; i < Math.min(g.cells.length, n + 1); i++) { const q = g.cells[i], [l, t, rr, b] = [[-1, 0], [0, -1], [1, 0], [0, 1]].map(([dx, dy]) => edge(g, i, dx, dy) ? s : .3); x.rect(q.cx - s / 2 - l, q.cy - sy / 2 - t, s + l + rr, sy + t + b); }
  x.fill(); x.restore();
  if (n >= g.cells.length) x.clearRect(-m, -m, lw + m * 2, lh + m * 2);
  for (let i = 0; i < n; i++) cross(g, i, 1);
  if (n < g.cells.length) cross(g, n, g.done - n);
}
function edge(g, i, dx, dy) { // is this the last whole square before the outline?
  g.has ??= new Set(g.cells.map(q => Math.round(q.cx / g.s - .5) + ',' + Math.round(q.cy / g.sy - .5)));
  const q = g.cells[i]; return !g.has.has((Math.round(q.cx / g.s - .5) + dx) + ',' + (Math.round(q.cy / g.sy - .5) + dy));
}
function needle(now) {
  const g = stitch, dt = Math.min(.05, (now - g.last) / 1000), N = g.cells.length; g.last = now;
  if (g.dir > 0) {
    g.done = Math.min(N, g.done + dt * N / 2.3);
    if (g.done >= N && !g.until) { g.until = now + 1700; }
    if (g.done >= N && now > g.until) g.dir = -1;
  } else { g.done -= dt * N / 1.5; if (g.done <= 0) { cut(); return false; } }
  if (g.done !== g.drawn) { thread(); g.drawn = g.done; }
  return true;
}
function cut() { if (!stitch) return; stitch.cv.remove(); $('.face', stitch.c.el).style.visibility = ''; stitch = null; }

/* ---------- A second sheet: opens out of the word that was pressed, pasted between the rules ---------- */
const apple = 'https://music.apple.com/gb/album/';
const SHEETS = {
  music: { title: 'Songs I like', colour: INKS[2], rows: [
    ["Merry Christmas, Please Don't Call", 'Bleachers', apple + 'merry-christmas-please-dont-call/1775877095?i=1775877096'],
    ['Tiny Moves', 'Bleachers', apple + 'tiny-moves/1712730224?i=1712730492'],
    ['Modern Girl', 'Bleachers', apple + 'modern-girl/1712730224?i=1712730485'],
    ['Delicate', 'Damien Rice', apple + 'delicate/41864569?i=41864591'],
    ['Second Date', 'Josh Fudge', apple + 'second-date/1582023857?i=1582023873'],
    ["J'arrive \u00e0 toi", 'Carla Bruni', apple + 'jarrive-%C3%A0-toi/1422658490?i=1422658491'],
    ["Don't You Want Me", 'The Human League', apple + 'dont-you-want-me/724437555?i=724437870'],
    ['Love Me Not (feat. Rex Orange County)', 'Ravyn Lenae', apple + 'love-me-not-feat-rex-orange-county/1770872855?i=1770872857'],
    ['What in the World', 'The Bros. Landreth', apple + 'what-in-the-world/1811857021?i=1811857027'],
  ] },
  // Maps: name, a second line if there is one, latitude, longitude, then which side of the dot its label sits: with room to spare, and when tight.
  // To add a place, add a row.
  museums: { title: 'Museums I like in London', colour: INKS[3], rows: [
    ['National Gallery', '', 51.5089, -.1283, 'left', 'tucked'],
    ['Tate Modern', '', 51.5076, -.0994, 'under', 'under'],
    ['Tate Britain', '', 51.4911, -.1278, 'left', 'left'],
    ["Sir John Soane's Museum", '', 51.5170, -.1174, 'left', 'left'],
    ['The Courtauld', '', 51.5117, -.1175, 'over', 'left'],
    ['Design Museum', '', 51.5, -.2003, 'over', 'under'],
    ['Barbican', '', 51.5202, -.0938, 'left', 'over'],
  ], map: { north: 51.5202, west: -.2003, kmLon: 69.29, wide: 7.38, tall: 4.72, top: 1.9, foot: 19.5,
    // The Thames, drawn by hand
    draw: (add, path, km) => add('path', { d: path('M1.1 7C1.4 4.7 2.3 4.3 3.6 4.15C4.9 4 5.35 3.4 5.42 2.5C5.5 1.6 5.6 1.15 6.5 1.08C7.9 .98 8.6 1.75 9.7 1.85C11 1.95 11.8 1.25 13 1.3L40 1.3'), fill: 'none', stroke: INKS[2], 'stroke-width': Math.max(.27 * km, 13) }) } },
  coffee: { title: 'Coffee shops I like in San Francisco', colour: INKS[2], rows: [
    ['Double Black', 'Cole Valley', 37.7654, -122.4500, 'right', 'right'],
    ['Saint Frank Coffee', 'Inner Sunset', 37.7643, -122.4660, 'under', 'under'],
    ['Equator Coffees', 'Marina', 37.8056, -122.4322, 'under', 'left'],
    ['Flywheel', 'Cole Valley', 37.7693, -122.4531, 'right', 'over'],
    ['Joe & The Juice', 'Market St', 37.7906, -122.3992, 'left', 'left'],
  ], map: { north: 37.811, west: -122.515, kmLon: 88, wide: 13.2, tall: 7.4, top: 1.4, foot: 24.5,
    // The top of the peninsula and Golden Gate Park, drawn by hand
    draw: (add, path) => {
      add('path', { d: path('M.5 14C.4 9 .1 6 .1 3.6C.1 2.7 .7 2.5 1.6 2.4C2.5 2.3 2.7 .5 3.4 .2C4 0 4.6 .9 5.6 .7C6.6 .5 7.2 .5 8.2 .2C9.2 -.1 10.1 .4 10.7 1.6C11.2 2.6 11.1 3.6 11.4 4.6C11.7 5.7 11.4 6.6 12 7.4C12.8 8.3 13.8 8.8 13.4 10L12 14Z'), fill: INKS[0] });
      add('path', { d: path('M.3 4.05L5.4 4.05L5.4 4.95L.3 4.95Z'), fill: INKS[3] });
    } } },
  cube: { title: 'Cube, a font I made', colour: INKS[3], start: 'go on, type here' },
};
const NS = 'http://www.w3.org/2000/svg';
function drawMap() {
  const box = $('.map', sheetPop.el); if (!box) return;
  const d = SHEETS[sheetPop.name], m = d.map, w = box.clientWidth, fs = parseFloat(getComputedStyle(box).fontSize), side = fs * 1.3;
  const km = Math.min((w - side * 2 - (small ? 0 : fs * 1.5)) / m.wide, small ? innerHeight * .62 / m.tall : Math.max(36, (innerHeight - fs * m.foot) / m.tall)), tight = km < fs * 3.6, dot = fs * (tight ? .36 : .46);
  const h = Math.round(m.tall * km + fs * 2.6), x0 = Math.max(side, (w - m.wide * km) / 2 - (small ? 0 : fs * .75)), y0 = fs * m.top;
  const svg = document.createElementNS(NS, 'svg'), add = (t, at, to = svg) => { const n = document.createElementNS(NS, t); for (const k in at) n.setAttribute(k, at[k]); to.append(n); return n; };
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`); svg.setAttribute('width', w); svg.setAttribute('height', h);
  let odd = 0; const path = p => { odd = 0; return p.replace(/-?[\d.]+/g, v => ((odd++ % 2 ? y0 : x0) + v * km).toFixed(1)); };
  m.draw(add, path, km);
  d.rows.forEach(([name, , lat, lon, wide, narrow], i) => {
    const x = x0 + (lon - m.west) * m.kmLon * km, y = y0 + (m.north - lat) * 111.2 * km, side = tight ? narrow : wide, here = i === sheetPop.here, r = here ? dot * (tight ? 1.3 : 1.5) : dot, g = r + fs * .4;
    const a = add('g', { 'data-i': i });
    add('circle', { cx: x, cy: y, r, fill: here ? (d === SHEETS.coffee ? INKS[2] : INKS[0]) : INKS[1], stroke: INKS[1], 'stroke-width': here ? r * .5 : 0 }, a);
    const right = x + name.length * fs * .56 > w, end = side === 'left' || side === 'tucked' || right && (side === 'over' || side === 'under');
    const t = add('text', { x: side === 'left' ? x - g : side === 'right' ? x + g : side === 'tucked' ? x + r : end ? w - fs * .6 : x - r, y: side === 'over' ? y - g : side === 'under' || side === 'tucked' ? y + g + fs * .85 : y + fs * .34, 'text-anchor': end ? 'end' : 'start', fill: INKS[1] }, a);
    t.textContent = name;
  });
  box.replaceChildren(svg);
}
/* Cube: every letter is the same width, so the biggest size that fits can be worked out rather than tried */
const CUBE = /[^ !"'(),\-.\/0-9:;?@A-Za-z\u2018\u2019\u201c\u201d]/g;
function typeCube(box) {
  const field = $('textarea', box), note = $('.note', box), raw = field.value;
  const text = raw.replace(/\s/g, ' ').replace(/[\u2013\u2014]/g, '-').replace(/\u2026/g, '...').normalize('NFD').replace(/[\u0300-\u036f]/g, ''), missing = [...new Set(text.match(CUBE) || [])].join(' ');
  const kept = missing ? text.replace(CUBE, '').replace(/ +/g, ' ') : text;
  if (kept !== raw) { const at = Math.max(0, field.selectionStart - (raw.length - kept.length)); field.value = kept; field.setSelectionRange(at, at); }
  if (missing) note.textContent = `Cube doesn't have ${missing}`; else if (raw !== box.said) note.textContent = '';
  box.said = field.value;
  const w = field.clientWidth, h = $('.type', box).clientHeight, words = (field.value || field.placeholder).split(' ');
  const lines = s => { const cols = Math.floor((w - 1) / (s * .62)); let n = 1, x = 0; for (const t of words) { if (t.length > cols) return 1e3; if (x && x + 1 + t.length > cols) { n++; x = t.length; } else x += (x ? 1 : 0) + t.length; } return n; };
  let s = Math.min(h, 420); while (s > 14 && lines(s) * s * .82 > h) s -= 1;
  field.style.fontSize = s + 'px'; field.style.height = 'auto'; field.style.height = Math.min(h, field.scrollHeight) + 'px';
}
const sheetPop = { e: 0, v: 0, open: false, el: null, from: null, back: null };
function openSheet(name, word, here = -1) {
  if (sheetPop.open) return;
  if (sheetPop.el) sheetPop.el.remove();
  const d = SHEETS[name], el = document.createElement('section'), make = (t, txt, cl) => { const n = document.createElement(t); if (txt) n.textContent = txt; if (cl) n.className = cl; return n; };
  el.id = 'sheet'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'sheet-title'); el.style.background = d.colour;
  const inner = make('div', '', 'inner'), h = make('h2', d.title);
  h.id = 'sheet-title'; el.classList.add(name); if (d.map) el.classList.add('mapped'); inner.append(h);
  if (d.map) { const m = make('div', '', 'map'); m.setAttribute('aria-hidden', 'true'); inner.append(m); }
  if (d.rows) {
    const list = make(d.map ? 'ul' : 'ol');
    d.rows.forEach(([txt, by, href], i) => {
      const li = make('li'), a = make(d.map ? 'span' : 'a', '', 'row'); a.dataset.i = i;
      if (d.map) a.tabIndex = 0;
      else { a.href = href; a.target = '_blank'; a.rel = 'noopener'; const n = make('span', String(i + 1), 'no'); n.setAttribute('aria-hidden', 'true'); a.append(n); }
      a.append(make('span', txt, 'name')); if (by) a.append(make('span', by, 'by')); if (!d.map) a.append(make('span', ' (opens in a new tab)', 'sr'));
      li.append(a); list.append(li);
    });
    inner.append(list);
  }
  // Pointing at a place in the list or on the map marks it in both
  if (d.map) for (const t of ['pointerover', 'pointerout', 'focusin', 'focusout']) inner.addEventListener(t, e => { if (e.pointerType === 'touch') return; const i = e.target.closest?.('[data-i]')?.dataset.i; if (i) $$(`[data-i="${i}"]`, inner).forEach(n => n.classList.toggle('on', t === 'pointerover' || t === 'focusin')); });
  if (d.start) {
    const box = make('div', '', 'type'), field = make('textarea'), note = make('span', '', 'note'), p = make('p'), get = make('a', 'Get the font', 'word');
    field.value = d.start; field.placeholder = 'type here'; field.rows = 1; field.maxLength = 90; field.spellcheck = false; field.setAttribute('autocapitalize', 'off'); field.setAttribute('autocomplete', 'off'); field.setAttribute('aria-label', 'Type here to try Cube');
    note.setAttribute('role', 'status'); get.href = 'https://lunamustfa.com/cube/';
    field.addEventListener('input', e => { if (!e.isComposing) typeCube(inner); }); field.addEventListener('compositionend', () => typeCube(inner));
    // The first thing typed replaces the prompt
    field.addEventListener('beforeinput', () => { if (field.value === d.start) field.value = ''; }, { once: true });
    field.addEventListener('keydown', e => { if (e.key === 'Enter') e.preventDefault(); });
    box.addEventListener('pointerdown', e => { if (e.target === box) { e.preventDefault(); field.focus(); } });
    box.append(field); p.append(get, note); inner.append(box, p);
  }
  const close = make('button', '', 'close'), lab = make('span', 'Close', 'tab'); lab.dataset.word = 'Close'; close.append(lab); close.setAttribute('aria-label', 'Close');
  close.addEventListener('click', closeSheet);
  el.append(inner, close); document.body.append(el);
  Object.assign(sheetPop, { el, name, here, open: true, from: word.getBoundingClientRect(), back: word, e: still.matches ? 1 : 0, v: 0 });
  document.documentElement.classList.add('sheeted'); poster.inert = true; showSheet(); fitSheet();
  // With a mouse, Cube opens ready to type over; on touch the keyboard waits for a tap
  const type = matchMedia('(hover:hover) and (pointer:fine)').matches && $('textarea', el);
  (type || close).focus({ preventScroll: true }); if (type) type.setSelectionRange(99, 99);
  if (!still.matches) wake();
}
function fitSheet() { drawMap(); if (SHEETS[sheetPop.name].start) typeCube($('.inner', sheetPop.el)); }
function closeSheet() {
  if (!sheetPop.open) return;
  sheetPop.open = false; poster.inert = false; document.documentElement.classList.remove('sheeted');
  if (sheetPop.back.isConnected) { sheetPop.from = sheetPop.back.getBoundingClientRect(); sheetPop.back.focus({ preventScroll: true }); }
  if (still.matches) { sheetPop.e = 0; showSheet(); } else wake();
}
function showSheet() {
  const { el, e, open, from } = sheetPop; if (!el) return;
  if (!open && e < .003) { el.remove(); sheetPop.el = null; sheetPop.e = sheetPop.v = 0; return; }
  if (!small) { el.style.left = Math.round(cw) + 'px'; el.style.width = Math.round(cw * 3) + 'px'; }
  else el.style.left = el.style.width = '';
  const b = el.getBoundingClientRect(), k = Math.max(0, 1 - e), i = [from.top - b.top, b.right - from.right, b.bottom - from.bottom, from.left - b.left].map(v => Math.max(0, v * k).toFixed(1) + 'px');
  el.style.clipPath = `inset(${i.join(' ')})`;
  const lab = $('.tab', el), t = clamp((e - .4) / .6, 0, 1.2); lab.style.transform = `translate3d(0,${((t - 1) * (lab.offsetTop + lab.offsetHeight + 8)).toFixed(2)}px,0)`;
}
addEventListener('keydown', e => {
  if (!sheetPop.open) return;
  if (e.key === 'Escape') { e.preventDefault(); return closeSheet(); }
  if (e.key !== 'Tab') return;
  const f = $$('a, button, textarea, [tabindex="0"]', sheetPop.el), i = f.indexOf(document.activeElement), to = f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length];
  e.preventDefault(); to.focus();
});
document.addEventListener('pointerdown', e => { if (sheetPop.open && !sheetPop.el.contains(e.target)) { e.preventDefault(); closeSheet(); } });

/* ---------- Wave: a hop runs through L, U, N, A and back again ---------- */
const HOP = 230, WAVE = 560; // px a second: the hop on hover, and the bigger one in a wave
let kicks = [];
function wave() {
  if (held) return;
  kicks.forEach(k => clearTimeout(k.t)); COLS.forEach(c => c.el.classList.remove('lit'));
  if (still.matches) { kicks = COLS.flatMap((c, i) => [{ t: setTimeout(() => c.el.classList.add('lit'), i * 180) }, { t: setTimeout(() => c.el.classList.remove('lit'), i * 180 + 260) }]); return; }
  const t = performance.now();
  kicks = [0, 1, 2, 3, 3, 2, 1, 0].map((i, n) => ({ c: COLS[i], at: t + n * 115 + (n > 3 ? 130 : 0) }));
  wake();
}
function kick(now) {
  if (held) kicks = [];
  kicks = kicks.filter(k => k.at > now || (k.c.v = -WAVE / (k.c.y1 - k.c.y0), false));
  return kicks.length > 0;
}
$('#wave').addEventListener('click', wave);
$('#wave').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!e.repeat) wave(); } });

/* ---------- Hands ---------- */
const at = e => e.clientY;
let mouse = false;
addEventListener('pointerdown', () => { mouse = true; COLS.forEach(c => c.el.classList.remove('kbd')); }, true);
addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey) return; mouse = false; if (/^(Arrow|Home|End|Page)/.test(e.key)) COLS.forEach(c => { const on = c.el === document.activeElement; c.el.classList.toggle('kbd', on); c.copy.forEach(p => p.classList.toggle('choosing', on)); }); }, true);
for (const c of COLS) {
  let y0, f0, moved, vy, ly, lt;
  c.el.addEventListener('pointerdown', e => {
    if (e.button || held) return;
    c.el.setPointerCapture(e.pointerId); held = c; poster.classList.add('dragging'); c.copy.forEach(p => p.classList.add('choosing')); getSelection().removeAllRanges(); c.el.focus({ preventScroll: true }); y0 = ly = at(e); f0 = c.f; moved = false; vy = 0; lt = e.timeStamp; wake();
  });
  c.el.addEventListener('mousedown', e => e.preventDefault()); // no text selection ever starts from a letter
  c.el.addEventListener('pointermove', e => {
    if (held !== c) return;
    const dy = at(e) - y0; if (Math.abs(dy) > 5) moved = true; if (!moved) return;
    const dt = Math.max(1, e.timeStamp - lt); vy = lerp(vy, (at(e) - ly) / dt, .5); ly = at(e); lt = e.timeStamp;
    let f = f0 + dy / (c.y1 - c.y0);
    if (f < 0) f = -.12 * (1 - Math.exp(f * 5)); if (f > 1) f = 1 + .12 * (1 - Math.exp((1 - f) * 5)); // ends give a little
    const st = 1 / (c.n - 1), near = Math.round(f / st) * st, off = (f - near) / st;
    c.target = f < 0 || f > 1 ? f : near + off * Math.abs(off) * 2 * st * .5 + off * st * .5;            // soft notches
    if (still.matches) { c.f = c.g = c.target; c.k = clamp(c.target, 0, 1); }
    setPick(c, Math.round(clamp(f, 0, 1) / st));
  });
  const up = e => {
    if (held !== c) return; held = null; if (!c.el.classList.contains('kbd')) c.copy.forEach(p => p.classList.remove('choosing'));
    if (!moved && e.type === 'pointerup') return next(c);
    if (e.timeStamp - lt > 80) vy = 0;
    go(c, Math.round((clamp(c.f, 0, 1) + clamp(vy * 110 / (c.y1 - c.y0), -.5, .5)) * (c.n - 1)));
  };
  c.el.addEventListener('pointerup', up); c.el.addEventListener('pointercancel', up);
  c.el.addEventListener('keydown', e => {
    const k = { ArrowDown: c.pick + 1, ArrowRight: c.pick + 1, ArrowUp: c.pick - 1, ArrowLeft: c.pick - 1, Home: 0, End: c.n - 1, PageUp: c.pick - 2, PageDown: c.pick + 2 }[e.key];
    if (k !== undefined) { e.preventDefault(); go(c, k); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); c.links && e.key === 'Enter' ? c.links[c.pick].click() : next(c); }
  });
  c.el.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse' && !held && !pic.open && !still.matches) { c.v = -HOP / (c.y1 - c.y0); wake(); } }); // the same small hop up, on every letter, every time
  c.el.addEventListener('focus', () => { c.el.classList.toggle('kbd', !mouse); c.copy.forEach(p => p.classList.toggle('choosing', !mouse)); });
  c.el.addEventListener('blur', () => { c.el.classList.remove('kbd'); if (held !== c) c.copy.forEach(p => p.classList.remove('choosing')); });
  c.flick?.addEventListener('click', e => { const w = e.target.closest('.word'); if (w && !w.href) press(c, w); });
  c.flick?.addEventListener('keydown', e => { const w = e.target.closest('.word'); if (w && !w.href && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); if (!e.repeat) press(c, w); } });
}

/* ---------- Curtain up: the whole poster appears at once, finished; only the ink is still easing the last few pixels into place ---------- */
const SETTLE = 600; // ms
let settle = 0;
function drift(now) {
  const t = clamp((now - settle) / SETTLE, 0, 1), left = (1 - t) ** 3;
  if (t === 1 || held) { settle = 0; return false; }
  COLS.forEach((c, i) => { c.g = c.f + (i % 2 ? .05 : -.05) * left; c.gv = 0; });
  return true;
}
let rs; addEventListener('resize', () => { cancelAnimationFrame(rs); rs = requestAnimationFrame(() => { cut(); clearTimeout(latte.timer); latte.on = false; unspice(); layout(); showSheet(); if (sheetPop.el) fitSheet(); }); });
const ready = p => Promise.race([Promise.resolve(p).catch(() => {}), new Promise(f => setTimeout(f, 1500))]); // never keep anyone waiting on a slow line
const picture = img.decode ? img.decode() : Promise.resolve();
Promise.all([ready(document.fonts?.load('600 20px "Familjen Grotesk"')), ready(picture)]).then(() => {
  if (!img.complete) { img.style.opacity = 0; picture.catch(() => {}).then(() => { img.style.transition = 'opacity .3s'; img.style.opacity = ''; }); }
  layout();
  if (!still.matches) { settle = performance.now(); drift(settle); draw(); wake(); }
  document.documentElement.classList.remove('wait');
  document.fonts?.load('20px Cube').catch(() => {}); // small, and ready for when it's asked for
});
})();
