(() => {
'use strict';
/* The 404: the home page's poster with its letters slid to the wrong place. Each column carries two letters, one in view and
   one waiting just off the edge: 4 and L, 0 and U, 4 and N, nothing and A. Slide them all and the home page's poster is back.
   The ink, the L, U, N and A, the springs and the colours are the home page's own, copied from poster.js: change one, change both.
   One difference: the first shape goes behind the third column, so the second 4 stays easy to read. */
const INK_SECONDS = 1.6, INK_DEPTH = .5;
const GLYPHS = {"L":[["M",80,0],["L",80,1600],["L",380,1600],["L",380,264],["L",774,264],["L",774,0],["Z"]],"U":[["M",488,-20],["Q",263,-20,166.0,73.0],["Q",69,166,66,382],["Q",62,684,62.0,991.5],["Q",62,1299,66,1600],["L",366,1600],["Q",362,1399,361.5,1181.0],["Q",361,963,362.5,745.0],["Q",364,527,366,326],["Q",366,277,398.0,250.5],["Q",430,224,488,224],["Q",547,224,577.5,250.5],["Q",608,277,608,326],["Q",610,527,611.5,745.0],["Q",613,963,612.5,1181.0],["Q",612,1399,608,1600],["L",908,1600],["Q",913,1299,913.0,991.5],["Q",913,684,908,382],["Q",905,166,808.5,73.0],["Q",712,-20,488,-20],["Z"]]};
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const poster = $('#poster'), lettersEl = $('#letters'), photo = $('#photo'), img = $('img', photo), rules = $$('#rules i'), hiya = $('#hiya'), say = $('#say'), told = $('#told');
const still = matchMedia('(prefers-reduced-motion: reduce)'), phone = matchMedia('(max-width: 700px), (max-height: 500px)');
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;

/* ---------- Four columns ----------
   from: the edge its missing letter waits at (-1 top, 1 bottom). ink: where the ink sits when lost, and when home. */
const COLS = [
  { lost: '4', ch: 'L', name: 'First', from: -1, ink: [1, 0] },
  { lost: '0', ch: 'U', name: 'Second', from: 1, ink: [0, 1] },
  { lost: '4', ch: 'N', name: 'Third', from: -1, ink: [1, 0] },
  { lost: '', ch: 'A', name: 'Fourth', from: 1, ink: [0, .667] },
];
const GLYPH = '<svg aria-hidden="true"><path class="halo" style="stroke:var(--ink)" stroke-width="14"/><path class="halo" style="stroke:var(--ground)" stroke-width="7"/><path class="face"/></svg>';
COLS.forEach((c, i) => {
  c.i = i; c.on = 0;
  c.el = document.createElement('button'); c.el.type = 'button'; c.el.className = 'col'; c.el.innerHTML = GLYPH + (c.lost ? GLYPH : '');
  [c.home, c.away] = c.el.children;
  lettersEl.append(c.el);
  c.marks = document.createElement('div'); c.marks.className = 'marks'; c.marks.setAttribute('aria-hidden', 'true');
  c.marks.innerHTML = '<i></i>'.repeat(c.lost ? 2 : 1); $('#rules').after(c.marks);
  c.f = c.target = 0; c.v = 0;                 // the letters: 0 is lost, 1 is home
  c.g = 0; c.gv = 0; c.k = 0; c.kv = 0;        // the ink's shape, then its colour, each slower than the last
  name(c);
});
function name(c) { c.el.setAttribute('aria-label', `${c.name} letter: ${c.on ? c.ch : c.lost || 'missing'}`); }

/* ---------- Letters ---------- */
const ZONES = { L: [264, 1600], U: [382, 1600] };
const poly = pts => 'M' + pts.map(p => p.map(v => v.toFixed(1)).join(' ')).join('L') + 'Z';
function shape(ch, w, h) {
  if (ch === 'N') {
    const st = w * .325, cut = h * (w - 2 * st) / (w - st);
    return poly([[0, 0], [st, 0], [w - st, cut], [w - st, 0], [w, 0], [w, h], [w - st, h], [st, h - cut], [st, h], [0, h]]);
  }
  if (ch === 'A') {
    const top = w * .4, st = w * .3, run = (w - top) / 2, inner = h * (w / 2 - st) / run, lo = h * .16, hi = lo + w * .28, at = y => st + run * y / h;
    return poly([[0, h], [run, 0], [w - run, 0], [w, h], [w - st, h], [w - at(lo), h - lo], [at(lo), h - lo], [st, h]])
      + poly([[at(hi), h - hi], [w - at(hi), h - hi], [w / 2, h - inner]]);
  }
  if (ch === '4') { // drawn like the N: straight lines and true points, a stem as heavy as the L's
    const x1 = w * .9, x0 = x1 - w * .325, bar = w * .29, b = h * .79, t = b - bar, run = w * .45, d = w * .3;
    return poly([[run, 0], [x1, 0], [x1, t], [w, t], [w, b], [x1, b], [x1, h], [x0, h], [x0, b], [0, b], [0, t]])
      + poly([[x0, t * (1 - (x0 - d) / run)], [d, t], [x0, t]]);
  }
  if (ch === '0') { // the bowl of the U, top and bottom
    const s = w / 900, X = x => (x - 62) * w / 851, up = y => (y + 20) * s, P = (x, y, flip) => X(x).toFixed(1) + ' ' + (flip ? up(y) : h - up(y)).toFixed(1);
    const half = (pts, flip) => pts.map(([op, ...p]) => op + p.map(q => P(...q, flip)).join(' ')).join('');
    return half([['M', [66, 382]], ['Q', [69, 166], [166, 73]], ['Q', [263, -20], [488, -20]], ['Q', [712, -20], [808.5, 73]], ['Q', [905, 166], [908, 382]]], false)
      + half([['L', [908, 382]], ['Q', [905, 166], [808.5, 73]], ['Q', [712, -20], [488, -20]], ['Q', [263, -20], [166, 73]], ['Q', [69, 166], [66, 382]]], true) + 'Z'
      + half([['M', [366, 326]], ['Q', [366, 277], [398, 250.5]], ['Q', [430, 224], [488, 224]], ['Q', [547, 224], [577.5, 250.5]], ['Q', [608, 277], [608, 326]]], false)
      + half([['L', [608, 326]], ['Q', [608, 277], [577.5, 250.5]], ['Q', [547, 224], [488, 224]], ['Q', [430, 224], [398, 250.5]], ['Q', [366, 277], [366, 326]]], true) + 'Z';
  }
  const [lo, hi] = ZONES[ch], s = w / 900, top = (1600 - hi) * s, wide = { L: 694, U: 851 }[ch], x0 = { L: 80, U: 62 }[ch];
  const mx = x => ch === 'L' ? (x > 700 ? 820 * s : (x - x0) * s) : (x - x0) * w / wide;
  const my = y => h - (y <= lo ? y * s : y >= hi ? h - (1600 - y) * s : lerp(lo * s, h - top, (y - lo) / (hi - lo)));
  return GLYPHS[ch].map(([op, ...p]) => op + p.map((v, i) => (i % 2 ? my(v) : mx(v)).toFixed(1)).join(' ')).join('');
}
function cut(svg, ch, w, h) {
  svg.setAttribute('width', w); svg.setAttribute('height', h);
  const d = shape(ch, w, h); $$('path', svg).forEach(p => { p.setAttribute('d', d); p.setAttribute('fill-rule', 'evenodd'); });
}

/* ---------- Layout: the whole poster always fits one screen ---------- */
let W, H, Hc, cw, small, lw, lh, R, pad, photoTop = 0, pic;
const lay = (el, x, y, w, h) => { el.style.left = Math.round(x) + 'px'; el.style.top = Math.round(y) + 'px'; el.style.width = w + 'px'; el.style.height = h + 'px'; };
function layout() {
  const css = getComputedStyle(document.documentElement), rw = parseFloat(css.getPropertyValue('--rule')), em = parseFloat(getComputedStyle(document.body).fontSize);
  poster.style.height = ''; W = poster.clientWidth; if (W < 100) return;
  const vh = poster.clientHeight; small = phone.matches; pad = parseFloat(css.getPropertyValue('--pad'));
  small ? stack(vh, rw, em) : spread(vh, rw, em);
  lettersEl.style.height = H + 'px';
  COLS.forEach(c => {
    lay(c.el, c.i * cw, 0, cw, H);
    cut(c.home, c.ch, lw, lh); if (c.away) cut(c.away, c.lost, lw, lh);
    [c.y1, c.y0].forEach((y, k) => { const m = c.marks.children[k]; if (m) m.style.transform = `translate(${c.i * cw}px,${y}px)`; });
  });
  size(); place(); draw();
}
/* Wide: the home page's five columns. At home the letters stand where they do there, so going home barely looks like leaving */
function spread(vh, rw, em) {
  Hc = H = vh; cw = W / 5; photoTop = 1e5; c0 = pad; lw = cw - pad * 2;
  say.style.width = lw + 8 + 'px'; say.high = say.offsetHeight; hiya.high = hiya.offsetHeight;
  lh = Math.min(H * .57, H - say.high - 56); R = Math.sqrt(cw * H);
  const line = em * 1.16, m = 24, gap = 16, peek = Math.max(44, H * .085), floor = H - m - lh;
  const home = [m + line + gap, floor - line * 4 - gap, m + line * 3 + gap, lerp(Math.min(m + line * 5 + gap, floor - H * .16), floor, .667)];
  const lost = [.25, .14, .3];
  COLS.forEach((c, i) => {
    c.y1 = home[i]; c.y0 = H * lost[i];
    if (i === 3) c.y1 = Math.max(c.y1, m + say.high + gap);
    hide(c, peek);
  });
  say.gap = gap;
  rules.forEach((r, k) => k < 4 ? lay(r, (k + 1) * cw - rw / 2, 0, rw, H) : lay(r, -99, 0, 0, 0));
  frame(cw * 4, 0, cw, H, H, [.5, .5], [.9966, .5]);
}
/* Small: letters across the top, the message under them, then the photo. Held sideways, letters left, message and photo right */
function stack(vh, rw, em) {
  const side = W > vh * 1.2, stage = side ? Math.round(W / 2) : W, tx = side ? stage + pad * 1.5 : pad, room = side ? pad : pad * 1.2;
  say.style.width = W - tx - pad + 'px'; say.high = say.offsetHeight; hiya.high = hiya.offsetHeight;
  const words = say.high + room * 2.1;
  cw = stage / 4; Hc = vh;
  H = side ? vh : Math.round(Math.min(W * 1.4, vh - words - clamp(vh * .22, 64, 260)));
  photoTop = side ? H : H + Math.round(words);
  say.x = tx; say.y = side ? room : H + room; R = Math.sqrt(cw * H);
  const m = Math.max(5, cw * .07), peek = clamp(H * .085, 24, 48), g = 10;
  lw = cw - m * 2 - rw; lh = Math.min(H * .62, lw * 3.7); c0 = m + rw / 2;
  const lost = [.45, .3, .85], home = [.3, .75, .1, .6];
  COLS.forEach((c, i) => {
    const near = [peek + g, H - lh - pad], far = [pad, H - lh - peek - g];
    c.y0 = lerp(...(c.from < 0 ? near : far), lost[i] || 0);
    c.y1 = lerp(...(c.from < 0 ? far : near), home[i]);
    if (!i) c.y1 = Math.max(c.y1, pad + hiya.high + 6);
    hide(c, peek);
  });
  rules.forEach((r, k) => k < 3 || side && k === 3 ? lay(r, (k + 1) * cw - rw / 2, 0, rw, H) : side ? lay(r, stage, words - rw / 2, W - stage, rw) : lay(r, 0, (k === 3 ? H : photoTop) - rw / 2, W, rw));
  const y = photoTop / H, u = R / H;
  PHONE[4].nodes = side ? [] : [[3, 3.84, y - .03 * u, 0, .095, .1, .2], [3, 3.74, y + .1 * u, 0, .1, .1, .1], [3, 3.5, y + .31 * u, .02, .19, .15, .2]];
  PHONE[4].holes = side ? [] : [[3, 3.5, y + .32 * u, .02, .075, .15, .3]];
  const px = side ? stage : 0, py = side ? Math.round(words) : photoTop, pw = W - px, ph = vh - py;
  frame(px, py, pw, ph, Math.max(ph, pw / .66), [.33, .62], [.9966, .34]);
}
let c0 = 0; // a letter's own margin inside its column
/* Where each letter waits when it isn't the one in view: only its edge shows */
function hide(c, peek) {
  c.w1 = c.from < 0 ? peek - lh : H - peek;    // the missing letter, while lost
  c.w0 = c.from < 0 ? H - peek : peek - lh;    // the number, once home
}
/* The photo's window slides along from the empty decks to Luna as the letters come home */
function frame(x, y, w, h, tall, a, b) {
  lay(photo, x, y, w, h); img.style.height = tall + 'px';
  const at = ([cx, cy]) => [-clamp(tall * cx - w / 2, 0, tall * 1600 / 1067 - w), -clamp(tall * cy - h / 2, 0, tall - h)];
  pic = [at(a), at(b)];
}
function place() {
  const move = (el, x, y) => el.style.transform = `translate3d(${x}px,${y.toFixed(2)}px,0)`;
  for (const c of COLS) {
    const y = c.y = lerp(c.w1, c.y1, c.f);
    move(c.home, c0, y); if (c.away) move(c.away, c0, lerp(c.y0, c.w0, c.f));
  }
  move(hiya, c0, COLS[0].y - (small ? 6 : 16) - hiya.high);
  small ? move(say, say.x, say.y) : move(say, cw * 3 + pad, COLS[3].y - say.gap - say.high);
  const p = clamp(COLS.reduce((s, c) => s + c.f, 0) / 4, 0, 1);
  img.style.transform = `translate3d(${lerp(pic[0][0], pic[1][0], p)}px,${lerp(pic[0][1], pic[1][1], p)}px,0)`;
}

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
    holes: [[1, 1.57, .455, .24, .062, 0, .3]], weave: 'bbb fff bbb bbb bbb' },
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
  { ...WIDE[3], nodes: [[0, .10, .88, .08, .10, .1, -.1], [0, .62, .84, .08, .11, .05, -.2], { line: 1, r: .08 }, [1, 1.44, .93, -.03, .07, 0, .2]] },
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
  for (const { canvas } of sheets) { const w = Math.round(W * dpr), h = Math.round(Hc * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } }
}
const inked = (c, v) => lerp(c.ink[0], c.ink[1], v);
function draw() {
  const blobs = small ? PHONE : WIDE, a = [], b = [], own = [], holes = [], weave = [];
  const G = COLS.map(c => inked(c, c.g)), K = COLS.map(c => inked(c, c.k));
  const spot = ([c, x, y, amp, r, dx, dr]) => {
    const g = G[c] - .5, squash = clamp(COLS[c].gv * .05, -.25, .25);
    return [(x + dx * g) * cw, (y + amp * g) * H, Math.max(0, r * (1 + dr * g) * (1 - Math.abs(squash)) * R)];
  };
  blobs.forEach((bl, k) => {
    k = bl.id ?? k;
    const n = bl.nodes.flatMap((nd, i) => {
      if (!nd.line) return [spot(nd)];
      const l = spot(bl.nodes[i - 1]), q = spot(bl.nodes[i + 1]);
      const mid = (l[1] + q[1]) / 2, dy = q[1] - l[1], far = Math.min(1, Math.abs(dy) / (H * .45)), rad = nd.r * R * (1 - .42 * far);
      return [-1, 1].map(e => [(nd.line + e * .19) * cw, mid + e * dy * .06, rad]);
    });
    for (let i = 0; i < n.length - 1; i++) { a.push(...n[i]); b.push(...n[i + 1]); own.push(k); }
    bl.holes.forEach(h => { const s = spot(h); if (s[2] > .5) holes.push(...s, k); });
    if (bl.id === undefined) weave.push(...bl.front);
  });
  while (own.length < MAXS) { a.push(0, 0, 0); b.push(0, 0, 0); own.push(-9); }
  while (holes.length < MAXH * 4) holes.push(0, 0, 0, -9);
  for (const { canvas, gl, layer, u } of sheets) {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(u('res'), canvas.width, canvas.height); gl.uniform1f(u('dpr'), dpr);
    gl.uniform1f(u('cw'), cw); gl.uniform1f(u('R'), R); gl.uniform1f(u('H'), H); gl.uniform1f(u('layer'), layer); gl.uniform1f(u('shift'), 0); gl.uniform1f(u('pad'), pad);
    gl.uniform1f(u('phase'), G[0] + G[1] * 1.3 + G[2] * .8 + G[3] * 1.1);
    gl.uniform1fv(u('mixes'), [...K.map((k, i) => clamp(i === 3 ? k * 1.5 : k, 0, 1)), clamp(1 - 1.5 * K[3], 0, 1)]);
    gl.uniform1f(u('depth'), INK_DEPTH); gl.uniform1f(u('flip1'), small ? H : 1e5); gl.uniform1f(u('flip2'), small ? photoTop : 1e5);
    gl.uniform3fv(u('ink1'), rgb(INKS[2])); gl.uniform3fv(u('ink2'), rgb(INKS[3]));
    gl.uniform3fv(u('A'), a); gl.uniform3fv(u('B'), b); gl.uniform1fv(u('own'), own); gl.uniform4fv(u('holes'), holes); gl.uniform1fv(u('weave'), weave);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}

/* ---------- Weight: the home page's springs. Everything comes to rest, and then nothing runs ---------- */
let raf = 0, last = 0, held = null, kicks = [], cheer = false;
const INK_W = 3.7 / INK_SECONDS, HOP = 230, WAVE = 560;
const wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };
function tick(now) {
  const dt = Math.min(.05, Math.max(0, now - last) / 1000), steps = Math.max(1, Math.ceil(dt / .008)), h = dt / steps; last = now;
  let sliding = !!held, moving = false;
  if (held) kicks = [];
  kicks = kicks.filter(k => k.at > now || (k.c.v = -WAVE / (k.c.y1 - k.c.w1), false));
  if (kicks.length) sliding = true;
  for (let s = 0; s < steps; s++) for (const c of COLS) {
    const grip = c === held, k = grip ? 420 : 130, z = grip ? 34 : 15;
    c.v += ((c.target - c.f) * k - c.v * z) * h; c.f += c.v * h;
    c.gv += ((c.f - c.g) * 34 - c.gv * 6.4) * h; c.g += c.gv * h;
    c.kv += ((clamp(c.target, 0, 1) - c.k) * INK_W * INK_W - c.kv * 2 * INK_W) * h; c.k += c.kv * h;
  }
  for (const c of COLS) {
    if (Math.abs(c.target - c.f) + Math.abs(c.v) * .1 > .004) sliding = true;
    if (Math.abs(c.target - c.f) + Math.abs(c.v) * .1 + Math.abs(c.f - c.g) + Math.abs(c.gv) * .1 > .0006) moving = true;
    else { c.f = c.g = c.target; c.v = c.gv = 0; }
    if (Math.abs(clamp(c.target, 0, 1) - c.k) + Math.abs(c.kv) * .2 > .0015) moving = true; else { c.k = clamp(c.target, 0, 1); c.kv = 0; }
  }
  if (cheer && !sliding) { cheer = false; wave(); }
  place(); draw();
  raf = moving || sliding || kicks.length ? requestAnimationFrame(tick) : 0;
}
function go(c, on) {
  const was = COLS.every(k => k.on);
  c.on = c.target = on; name(c);
  if (still.matches) { c.f = c.g = c.k = on; c.v = c.gv = c.kv = 0; place(); draw(); }
  const all = COLS.every(k => k.on);
  if (all !== was) { cheer = all; told.textContent = all ? "Hiya, I'm Luna" : ''; img.alt = all ? 'Luna at the decks, looking over her shoulder and smiling' : 'The decks, with nobody at them'; }
  if (still.matches) { if (cheer) { cheer = false; wave(); } } else wake();
}
/* All four home: the letters wave, as they do on the home page */
function wave() {
  if (still.matches) return COLS.forEach((c, i) => { setTimeout(() => c.el.classList.add('lit'), i * 180); setTimeout(() => c.el.classList.remove('lit'), i * 180 + 260); });
  const t = performance.now();
  kicks = [0, 1, 2, 3, 3, 2, 1, 0].map((i, n) => ({ c: COLS[i], at: t + n * 115 + (n > 3 ? 130 : 0) }));
  wake();
}

/* ---------- Hands: drag a column, tap it, or use the keyboard ---------- */
let falls = [], keys = false;
const settle = () => { if (falls.length) { falls.forEach(clearTimeout); falls = []; COLS.forEach(c => { if (c.on) go(c, 0); }); } };
addEventListener('pointerdown', () => { keys = false; COLS.forEach(c => c.el.classList.remove('kbd')); }, true);
addEventListener('keydown', e => { if (!e.metaKey && !e.ctrlKey && !e.altKey) keys = true; }, true);
for (const c of COLS) {
  let y0, f0, run, moved, vy, ly, lt, dragged = false;
  c.el.addEventListener('pointerdown', e => {
    if (e.button || held || !e.isPrimary) return;
    settle(); c.el.setPointerCapture(e.pointerId); held = c; dragged = moved = false; y0 = ly = e.clientY; f0 = c.f; vy = 0; lt = e.timeStamp;
    // The letter under the finger is the one that keeps up with it
    const y = e.clientY - poster.getBoundingClientRect().top, off = (svg, top) => svg ? Math.max(0, top - y, y - top - lh) : 1e9;
    run = off(c.home, lerp(c.w1, c.y1, c.f)) <= off(c.away, lerp(c.y0, c.w0, c.f)) ? c.y1 - c.w1 : c.w0 - c.y0;
    if (!still.matches) wake();
  });
  c.el.addEventListener('pointermove', e => {
    if (held !== c) return;
    const dy = e.clientY - y0; if (Math.abs(dy) > 5) moved = true; if (!moved) return;
    const dt = Math.max(1, e.timeStamp - lt); vy = lerp(vy, (e.clientY - ly) / dt, .5); ly = e.clientY; lt = e.timeStamp;
    let f = f0 + dy / run;
    if (f < 0) f = -.12 * (1 - Math.exp(f * 5)); if (f > 1) f = 1 + .12 * (1 - Math.exp((1 - f) * 5)); // the ends give a little
    c.target = f;
    if (still.matches) { c.f = c.g = f; c.k = clamp(f, 0, 1); place(); draw(); }
  });
  const up = e => {
    if (held !== c) return; held = null; dragged = moved;
    if (!moved) { c.target = c.on; if (!still.matches) wake(); return; } // a tap: the click that follows does it
    if (e.timeStamp - lt > 80) vy = 0;
    go(c, +(clamp(c.target, 0, 1) + clamp(vy * 130 / run, -.5, .5) > (c.on ? .7 : .3))); // a third of the way is enough
  };
  c.el.addEventListener('pointerup', up); c.el.addEventListener('pointercancel', up);
  c.el.addEventListener('click', e => { if (dragged && e.detail) { dragged = false; return; } settle(); go(c, +!c.on); });
  c.el.addEventListener('keydown', e => { // arrows push the letters the way they point
    const way = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!way) return;
    e.preventDefault(); settle(); c.el.classList.add('kbd'); const on = way === -c.from ? 1 : 0; if (on !== c.on) go(c, on);
  });
  c.el.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse' && !held && !falls.length && !say.contains(e.relatedTarget) && !still.matches) { c.v = (c.on ? -1 : 1) * HOP / Math.abs(c.y1 - c.w1); wake(); } }); // a nudge towards the other letter
  c.el.addEventListener('focus', () => c.el.classList.toggle('kbd', keys));
  c.el.addEventListener('blur', () => c.el.classList.remove('kbd'));
}

/* ---------- Curtain up: LUNA is there for a moment, then slips away to 404 ---------- */
let rs; addEventListener('resize', () => { cancelAnimationFrame(rs); rs = requestAnimationFrame(layout); });
const ready = Promise.race([document.fonts ? document.fonts.load('600 20px "Familjen Grotesk"').catch(() => {}) : 0, new Promise(f => setTimeout(f, 1500))]);
ready.then(() => {
  poster.classList.add('live');
  if (!still.matches) {
    COLS.forEach(c => { c.on = c.f = c.g = c.k = c.target = 1; });
    falls = COLS.map((c, i) => setTimeout(() => { go(c, 0); if (i === 3) falls = []; }, 420 + i * 90));
  }
  layout();
  document.documentElement.classList.remove('wait');
});
})();
