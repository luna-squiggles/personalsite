// The embroidery on the cloth. Woodland motifs (embroidery.js) are scattered
// in the space around the words and the photo, a new arrangement on each
// visit, spread evenly and never touching. The photo is sewn on like a patch,
// with a border of satin stitch over its edge, and the words are stitched
// over the real ones, which stay underneath. Everything is
// drawn once (by thread.js) on small canvases. Click to unpick: the stitches under the
// pointer pull out, leaving their needle holes.
(function () {
    const seed = Math.floor(Math.random() * 2 ** 31);
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
    const cloth = document.querySelector('.cloth');

    function rng(a) {
        return function () {
            a |= 0; a = (a + 0x6D2B79F5) | 0;
            let t = Math.imul(a ^ (a >>> 15), 1 | a);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }

    // ── Motifs ──────────────────────────────────────────────────────────
    // What to sew, in order: the bigger pieces get first choice of the space,
    // then French knots fill in. Whatever doesn't fit is left out.
    const BIG = ['hedgehog', 'toadstool', 'mushrooms', 'berries', 'leaf', 'fern', 'acorns', 'flowers'];
    const SMALL = ['knots', 'knot', 'knots', 'flowers', 'knot'];
    const PAD = 14; // room on the canvas for the dip in the cloth round it


    function place(rand, W, H) {
        const phone = W < 600;
        const clear = phone ? 5 : 16, edge = phone ? 3 : 8; // round the words and the photo, and inside the window
        const boxes = [...document.querySelectorAll('.container header, .container p, .photo')].map((el) => {
            // the heading's own width, not its column's, so there's room beside it
            const words = document.createRange();
            words.selectNodeContents(el);
            const b = (el.tagName === 'HEADER' ? words : el).getBoundingClientRect();
            return { top: b.top + window.scrollY, bottom: b.bottom + window.scrollY, left: b.left, right: b.right };
        });
        const gapTo = (b, x, y) => Math.hypot(Math.max(b.left - x, 0, x - b.right), Math.max(b.top - y, 0, y - b.bottom));
        const placed = [];
        // the roomiest of a handful of random spots, or nothing if none fit
        const spot = (r, apart) => {
            let best = null, bestRoom = -1;
            for (let n = 0; n < (phone ? 700 : 160); n++) {
                const x = r + edge + rand() * (W - 2 * (r + edge)), y = r + edge + rand() * (H - 2 * (r + edge));
                if ( boxes.some((b) => gapTo(b, x, y) < r + clear)) continue;
                const room = Math.min(400, ...placed.map((p) => Math.hypot(p.x - x, p.y - y) - p.r - r));
                if (room > apart && room > bestRoom) { best = [x, y]; bestRoom = room; }
            }
            return best;
        };
        const add = (name, scale, apart) => {
            const r = Embroidery.radius(name) * scale, at = spot(r, apart);
            if (at) placed.push({ name, x: at[0], y: at[1], r, scale, turn: (rand() - 0.5) * 0.4, flip: rand() < 0.5 ? -1 : 1, seed: Math.floor(rand() * 2 ** 31) });
            return !!at;
        };
        const free = W * H - boxes.reduce((sum, b) => sum + (b.right - b.left) * (b.bottom - b.top), 0);
        const wanted = Math.max(phone ? 7 : 3, Math.min(16, Math.round(free / 62000)));
        const order = BIG.map((name) => [rand(), name]).sort((a, b) => a[0] - b[0]).map((p) => p[1]);
        for (let n = 0; n < wanted; n++) {
            const name = order[n % order.length];
            if (name === 'hedgehog' && n >= order.length) continue; // just the one
            const scale = (phone ? 0.78 : 1.22) * (0.92 + rand() * 0.16);
            add(name, scale, phone ? 10 : 34) || (phone && (add(name, 0.6, 8) || add(name, 0.48, 8)));
        }
        for (let n = 0; n < wanted; n++) add(SMALL[n % SMALL.length], phone ? 0.8 : 0.95, phone ? 14 : 30);
        return placed;
    }

    function makeMotif(spec) {
        // turn each stitch into place, so the light falls the same way on all
        const cos = Math.cos(spec.turn), sin = Math.sin(spec.turn), k = spec.scale;
        const put = ([x, y]) => [(x * spec.flip * cos - y * sin) * k, (x * spec.flip * sin + y * cos) * k];
        spec.items = Embroidery.sew(spec.name, rng(spec.seed)).map((s) => ({ ...s, p: put(s.p), q: put(s.q), w: s.w * (s.hair ? 1 : k), bow: s.bow * k * spec.flip, z: s.z * k, along: (s.along || 0) * k, rise: s.rise.map((h) => h * k) }));
        return sewOn(spec);
    }

    // The photo's border, one side at a time: satin stitch, close together and
    // square to the edge, fanning round each corner.
    function makeBorder(rand) {
        const photo = document.querySelector('.photo');
        if (!photo) return [];
        const b = photo.getBoundingClientRect();
        const x0 = b.left + window.scrollX, y0 = b.top + window.scrollY, x1 = b.right + window.scrollX, y1 = b.bottom + window.scrollY;
        const corners = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
        const IN = 5.4, OUT = 3.6, STEP = 1.5;
        const jit = (n) => (rand() - 0.5) * 2 * n;
        return corners.map(([ax, ay], side) => {
            const [bx, by] = corners[(side + 1) % 4];
            const span = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / span, uy = (by - ay) / span;
            const nx = uy, ny = -ux; // outwards
            const items = [], yellow = () => Embroidery.YELLOW[Math.floor(rand() * Embroidery.YELLOW.length)];
            const add = (p, q) => {
                items.push({ p, q, bow: jit(0.2), w: 2.1 * (1 + jit(0.14)), c: yellow(), tone: jit(1), seed: rand(), z: rand() * 0.5, rise: [0, 1.2, 0] });
                if (rand() < 0.05) {
                    const a = rand() * 6.283, l = 3 + rand() * 4;
                    items.push({ p: q, q: [q[0] + Math.cos(a) * l, q[1] + Math.sin(a) * l], bow: jit(1.5), w: 0.26, c: yellow(), tone: 1, seed: rand(), z: 1.5, rise: [0, 0, 0], hair: true });
                }
            };
            // the corner, from the side before round to this one
            const ix = ax + (ux - nx) * IN, iy = ay + (uy - ny) * IN, before = Math.atan2(-uy, -ux);
            for (let n = 0; n < 11; n++) {
                const a = before + (n + 0.5) / 11 * (Math.PI / 2), l = (IN + OUT) * (1 + 0.22 * Math.sin((n + 0.5) / 11 * Math.PI)) + jit(0.7);
                add([ix + Math.cos(a) * 0.8, iy + Math.sin(a) * 0.8], [ix + Math.cos(a) * l, iy + Math.sin(a) * l]);
            }
            for (let t = IN; t < span - IN; t += STEP * (1 + jit(0.15))) {
                const i = IN + jit(0.9), o = OUT + jit(0.7), slant = 0.7 + jit(0.35);
                add([ax + ux * t - nx * i, ay + uy * t - ny * i], [ax + ux * (t + slant) + nx * o, ay + uy * (t + slant) + ny * o]);
            }
            const x = (ax + bx) / 2, y = (ay + by) / 2;
            return sewOn({ x, y, border: true, items: items.map((s) => ({ ...s, p: [s.p[0] - x, s.p[1] - y], q: [s.q[0] - x, s.q[1] - y] })) });
        });
    }

    // ── Words ───────────────────────────────────────────────────────────
    // The words are stitched over the real ones, which stay underneath (see
    // .sewn-words in style.css) so links, selecting, searching and screen
    // readers all work as usual. The letters are drawn to a mask, and
    // stitches laid inside it: satin stitch slanting across strokes wide
    // enough to take it, and a single thread following the rest.
    const INK = ['#33302f', '#3d3937', '#2a2727', '#37322f'];
    const FINE = 5; // mask pixels to a page pixel
    const EMOJI = /\p{Extended_Pictographic}/u;

    // the text under an element, a line at a time: [words, box]
    function lines(el) {
        const found = [], walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), range = document.createRange();
        for (let node; (node = walk.nextNode());) {
            if (node.parentElement.closest('.emoji')) continue;
            let words = '', box = null;
            const done = () => { if (words.trim()) found.push([words, box]); words = ''; box = null; };
            for (let i = 0; i < node.data.length; i++) {
                range.setStart(node, i); range.setEnd(node, i + 1);
                const b = range.getClientRects()[0];
                if (!b || !b.width || EMOJI.test(String.fromCodePoint(node.data.codePointAt(i)))) { done(); continue; }
                if (box && Math.abs(b.top - box.top) > 3) done();
                if (!box) box = b;
                words += node.data[i];
            }
            done();
        }
        return found;
    }

    function sewWords(el, rand, satin) {
        const style = getComputedStyle(el), size = parseFloat(style.fontSize), all = lines(el);
        if (!all.length) return null;
        const pad = 6, b = el.getBoundingClientRect(), W = b.width + pad * 2, H = b.height + pad * 2;
        const mask = document.createElement('canvas');
        mask.width = Math.ceil(W * FINE); mask.height = Math.ceil(H * FINE);
        const ctx = mask.getContext('2d', { willReadFrequently: true });
        ctx.scale(FINE, FINE);
        ctx.font = `${style.fontWeight} ${size}px ${style.fontFamily}`;
        const m = ctx.measureText('Hg'), drop = (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2;
        for (const [words, box] of all) ctx.fillText(words.replace(/\s/g, ' '), box.left - b.left + pad, (box.top + box.bottom) / 2 - b.top + pad + drop);
        const px = ctx.getImageData(0, 0, mask.width, mask.height).data, across = mask.width, down = mask.height;
        const has = (x, y) => {
            const i = Math.round(x * FINE), j = Math.round(y * FINE);
            return i >= 0 && j >= 0 && i < across && j < down && px[(j * across + i) * 4 + 3] > 110;
        };
        const run = (x, y, a, most) => {
            const cos = Math.cos(a) * 0.25, sin = Math.sin(a) * 0.25;
            let n = 0;
            while (n * 0.25 < most && has(x + cos * (n + 1), y + sin * (n + 1))) n++;
            return n * 0.25;
        };
        const s = Embroidery.sewer(rand), slant = -0.42, stroke = size * 0.084;
        const w = satin ? Math.max(1, size * 0.032) : stroke * 1.05;
        const step = satin ? w * 0.62 : 0.45, most = size * 0.2;
        // where a single thread has already been
        const been = new Uint8Array(across * down);
        const mark = (x, y, a, from, to, rad) => {
            for (let d = from; d <= to; d += 0.2) {
                const i = Math.round((x + Math.cos(a) * d) * FINE), j = Math.round((y + Math.sin(a) * d) * FINE), k = Math.round(rad * FINE);
                for (let v = -k; v <= k; v++) for (let u = -k; u <= k; u++) if (u * u + v * v <= k * k) been[(j + v) * across + i + u] = 1;
            }
        };
        // satin stitch: parallel slanting stitches, each from one edge of the
        // stroke to the other, laid side by side
        if (satin) {
            const dx = Math.cos(slant), dy = Math.sin(slant), far = Math.hypot(W, H) / 2 + 2;
            for (let o = -far; o < far; o += w * 0.8) {
                let start = null;
                for (let d = -far; d <= far; d += 0.2) {
                    const inside = has(W / 2 + dx * d - dy * o, H / 2 + dy * d + dx * o);
                    if (inside && start === null) start = d;
                    if (inside || start === null) continue;
                    const l = d - start, parts = Math.ceil(l / most);
                    if (l >= size * 0.055) for (let n = 0; n < parts; n++) {
                        const a = start + l * n / parts - 0.15 + s.jit(0.12), z = start + l * (n + 1) / parts + 0.15 + s.jit(0.12);
                        s.line([W / 2 + dx * a - dy * o, H / 2 + dy * a + dx * o], [W / 2 + dx * z - dy * o, H / 2 + dy * z + dx * o], INK, w, 0, [0, Math.min(1, l * 0.15), 0]);
                    }
                    if (s.rand() < 0.02) s.fluff(W / 2 + dx * d - dy * o, H / 2 + dy * d + dx * o, INK);
                    start = null;
                }
            }
        }
        for (const [, box] of all) {
            const x0 = box.left - b.left + pad - 1, y0 = box.top - b.top + pad, y1 = box.bottom - b.top + pad;
            let x1 = x0;
            for (const [, other] of all) if (Math.abs(other.top - box.top) < 3) x1 = Math.max(x1, other.left - b.left + pad);
            x1 = W;
            if (all.some(([, o]) => o !== box && Math.abs(o.top - box.top) < 3 && o.left < box.left)) continue; // that line is done
            for (let y = y0; y < y1; y += step) for (let x = x0; x < x1; x += step * (satin ? 2.1 : 1)) {
                let ax = x + s.jit(step * 0.5), ay = y + s.jit(step * 0.4);
                if (!has(ax, ay)) continue;
                if (satin) {
                    const f = run(ax, ay, slant, most), k = run(ax, ay, slant + Math.PI, most);
                    if (f + k >= size * 0.062) continue; // wide enough for satin stitch, below
                }
                if (been[Math.round(ay * FINE) * across + Math.round(ax * FINE)]) continue;
                // which way the stroke runs here, and its middle
                let best = -1, a = 0;
                for (let n = 0; n < 16; n++) {
                    const t = n * Math.PI / 16, l = run(ax, ay, t, 4) + run(ax, ay, t + Math.PI, 4);
                    if (l > best) { best = l; a = t; }
                }
                const side = (run(ax, ay, a + Math.PI / 2, 3) - run(ax, ay, a - Math.PI / 2, 3)) / 2;
                if (Math.abs(side) < stroke) { ax += Math.cos(a + Math.PI / 2) * side; ay += Math.sin(a + Math.PI / 2) * side; }
                const f = run(ax, ay, a, 2.9), k = run(ax, ay, a + Math.PI, 2.9);
                mark(ax, ay, a, -Math.max(0, k - 0.5), Math.max(0, f - 0.5), satin ? w * 0.55 : stroke * 0.62);
                const end = Math.max(0.15, 0.9 - (f + k) * 0.5), cos = Math.cos(a), sin = Math.sin(a);
                s.line([ax - cos * (k + end), ay - sin * (k + end)], [ax + cos * (f + end), ay + sin * (f + end)], INK, w, 0, [0.1, 0.25, 0.1]);
                s.out[s.out.length - 1].blunt = true; // tapered ends would leave gaps in a letter
                if (s.rand() < 0.01) s.fluff(ax, ay, INK);
            }
        }
        return { x: b.left + window.scrollX - pad, y: b.top + window.scrollY - pad, items: s.out };
    }

    // the heading's sparkles, in gold
    function sewSparkles(el, rand) {
        const text = el.firstChild, at = text.data.indexOf('\u2728');
        if (at < 0) return null;
        const size = parseFloat(getComputedStyle(el).fontSize), spark = document.createRange();
        spark.setStart(text, at); spark.setEnd(text, at + 1);
        const e = spark.getBoundingClientRect(), g = Embroidery.sewer(rand), u = e.width / 2;
        for (const [cx, cy, r] of [[0.2, 0.05, 0.86], [-0.72, -0.55, 0.42], [-0.5, 0.62, 0.36]]) {
            const at_ = (a) => { // the star's edge, at an angle
                const c = Math.abs(Math.cos(a)), n = Math.abs(Math.sin(a)) / 1.12, k = 1.06 / (Math.sqrt(c) + Math.sqrt(n));
                return [cx * u + Math.cos(a) * k * k * r * u, cy * u + Math.sin(a) * k * k * r * u];
            };
            const turns = Math.round(r * u * 4.2);
            for (let n = 0; n < turns; n++) {
                const a = (n + 0.5) / turns * Math.PI * 2, [x, y] = at_(a);
                g.line([x, y], [cx * u + Math.cos(a) * 0.3, cy * u + Math.sin(a) * 0.3], Embroidery.YELLOW, Math.max(1, size * 0.03), 0, [0, 0.5, 0.3], (n % 4) * 0.12);
            }
            for (let n = 0; n < 4; n++) g.line(at_(n * Math.PI / 2), [cx * u, cy * u], Embroidery.YELLOW, Math.max(1, size * 0.034), 0, [0, 0.7, 0.5], 0.5);
        }
        return { x: e.left + window.scrollX + u, y: e.top + window.scrollY + e.height / 2, items: g.out };
    }

    // Give a piece its canvas and draw it. Its stitches are measured from its
    // middle.
    function sewOn(m) {
        m.items.forEach((s) => { s.left = 1; });
        // words are measured from their corner: find their middle
        if (m.words) {
            const all = m.items.flatMap((s) => [s.p, s.q]);
            const mid = [0, 1].map((n) => Math.round((Math.min(...all.map((p) => p[n])) + Math.max(...all.map((p) => p[n]))) / 2));
            m.x += mid[0]; m.y += mid[1];
            for (const s of m.items) for (const key of ['p', 'q']) s[key] = [s[key][0] - mid[0], s[key][1] - mid[1]];
        }
        const reach = (axis) => Math.ceil(Math.max(...m.items.map((s) => Math.max(Math.abs(s.p[axis]), Math.abs(s.q[axis]))))) + PAD;
        m.hw = reach(0);
        m.hh = reach(1);
        m.canvas = document.createElement('canvas');
        m.canvas.className = 'motif' + (m.border || m.words ? ' motif--over' : '');
        m.canvas.setAttribute('aria-hidden', 'true');
        m.canvas.style.cssText = `left:${Math.round(m.x) - m.hw}px;top:${Math.round(m.y) - m.hh}px;width:${m.hw * 2}px;height:${m.hh * 2}px`;
        m.canvas._motif = m;
        drawMotif(m);
        return m;
    }

    function drawMotif(m) {
        const ratio = Math.min(3, Math.max(2, window.devicePixelRatio || 1));
        Thread.draw(m.canvas, m.items, m.hw, m.hh, ratio, Math.round(m.x) - m.hw, Math.round(m.y) - m.hh);
        // needle holes where stitches have been pulled out (many stitches
        // share a hole, so only some leave one of their own)
        const ctx = m.canvas.getContext('2d');
        ctx.setTransform(ratio, 0, 0, ratio, m.hw * ratio, m.hh * ratio);
        ctx.globalCompositeOperation = 'destination-over';
        ctx.fillStyle = 'rgba(74, 58, 44, 0.45)';
        m.items.forEach((s, n) => {
            if (s.left === 1 || s.hair || n % (s.chain ? 12 : m.border ? 3 : 4)) return;
            for (const [x, y] of [s.p, s.q]) { ctx.beginPath(); ctx.arc(x, y, 0.6, 0, 6.283); ctx.fill(); }
        });
        ctx.globalCompositeOperation = 'source-over';
    }

    // the stitches still in, nearest first, with how far each is from a point
    function nearest(m, x, y) {
        return m.items.filter((s) => s.left === 1).map((s) => {
            const dx = s.q[0] - s.p[0], dy = s.q[1] - s.p[1];
            const t = Math.max(0, Math.min(1, ((x - s.p[0]) * dx + (y - s.p[1]) * dy) / (dx * dx + dy * dy || 1)));
            return [Math.hypot(s.p[0] + dx * t - x, s.p[1] + dy * t - y), s];
        }).sort((a, b) => a[0] - b[0]);
    }
    const REACH = 7; // how near a stitch the pointer has to be
    const inside = (m, e) => {
        const b = m.canvas.getBoundingClientRect();
        return [e.clientX - b.left - m.hw, e.clientY - b.top - m.hh];
    };

    // Unpick the stitches round the pointer, one after another.
    function unpick(m, e) {
        const near = nearest(m, ...inside(m, e));
        if (!near.length) return;
        const some = m.border ? 20 : m.words ? 70 : Math.max(5, Math.ceil(m.items.length * 0.14));
        const going = near.slice(0, some).map((n) => n[1]);
        // a knot or a loop is one thread, so it comes out whole
        const whole = new Set(going.map((s) => s.group).filter(Boolean));
        m.items.forEach((s) => { if (whole.has(s.group) && s.left === 1 && !going.includes(s)) going.push(s); });
        if (calm.matches) { going.forEach((s) => { s.left = 0; }); drawMotif(m); return; }
        const each = 170, gap = Math.min(45, 650 / going.length);
        going.forEach((s) => { s.left = 0.999; });
        let start;
        const frame = (now) => {
            if (!m.canvas.isConnected) return;
            if (start === undefined) start = now;
            going.forEach((s, n) => {
                const t = Math.max(0, Math.min(1, (now - start - n * gap) / each));
                s.left = Math.min(0.999, 1 - t * t);
            });
            drawMotif(m);
            if (going.some((s) => s.left > 0)) requestAnimationFrame(frame);
        };
        requestAnimationFrame(frame);
    }
    // What's under the pointer is worked out from the stitches themselves, not
    // from which box is on top: the canvases overlap each other, the heading
    // and the text column, and none of those should get in a stitch's way.
    const REACH_TOUCH = 13; // fingers are less exact
    function under(e) {
        // links, and words being selected, come first
        if (e.target.closest && e.target.closest('a')) return null;
        const reach = e.pointerType === 'touch' ? REACH_TOUCH : REACH;
        let found = null, closest = reach;
        for (const m of sewnOn) {
            if (m.still) continue;
            const [x, y] = inside(m, e);
            if (Math.abs(x) > m.hw || Math.abs(y) > m.hh) continue;
            const near = nearest(m, x, y)[0];
            if (near && near[0] <= closest) { found = m; closest = near[0]; }
        }
        return found;
    }
    // A tap is followed from finger down to finger up, because iPhones don't
    // send clicks for things that aren't links or buttons. Scrolling, dragging
    // and selecting words don't count.
    let down = null;
    document.addEventListener('pointerdown', (e) => { down = e.isPrimary && e.button === 0 ? [e.clientX, e.clientY] : null; });
    document.addEventListener('pointercancel', () => { down = null; });
    document.addEventListener('pointerup', (e) => {
        const tap = down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 8;
        down = null;
        if (!tap || String(window.getSelection())) return;
        const m = under(e);
        if (m) unpick(m, e);
    });
    document.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'touch') document.documentElement.classList.toggle('on-stitch', !!under(e));
    });

    // Lay everything out. Only done again when the page's layout really
    // changes (which also puts back anything unpicked, as it all moves).
    let layout = '', said = '', sewnOn = [];
    function draw() {
        const W = document.body.clientWidth;
        const H = Math.max(document.body.scrollHeight, window.innerHeight);
        const now = [W, H, ...[...document.querySelectorAll('.container header, .container p, .photo')].flatMap((el) => {
            const b = el.getBoundingClientRect();
            return [b.left, b.top + window.scrollY, b.width, b.height].map(Math.round);
        })].join();
        const text = document.querySelector('.container p'), saying = text.textContent;
        if (now === layout && saying === said) return;
        // people who ask for more contrast get plain type
        const plain = window.matchMedia('(prefers-contrast: more), (forced-colors: active)').matches;
        const over = (m) => { sewnOn.push(m); document.body.append(m.canvas); };
        const sewText = () => {
            const m = sewWords(text, rng(seed + 2), false), old = sewnOn.find((o) => o.still);
            if (m) over(sewOn({ ...m, words: true, still: true }));
            if (old) { old.canvas.remove(); sewnOn.splice(sewnOn.indexOf(old), 1); }
        };
        if (now === layout && said) { // only the words have changed
            said = saying;
            if (!plain && Thread.ready()) sewText();
            return;
        }
        said = saying;
        layout = now;
        sewnOn.forEach((m) => m.canvas.remove());
        sewnOn = [];
        const root = document.documentElement.classList;
        root.remove('sewn-words');
        if (!Thread.ready()) return; // no WebGL: the words stay as type and the photo keeps its raw edge
        const rand = rng(seed); // the same scatter on every redraw
        const slub = cloth.querySelector('.cloth-layer--slub'), mine = layout;
        const heading = document.querySelector('.container header');
        // a piece or two at a time, so the page never stalls
        const jobs = [() => makeBorder(rand).forEach(over)];
        if (!plain) jobs.push(() => {
            for (const m of [sewWords(heading, rand, true), sewSparkles(heading, rand)]) if (m) over(sewOn({ ...m, words: true }));
            sewText();
            root.add('sewn-words');
        });
        place(rand, W, H).forEach((spec) => jobs.push(() => {
            const m = makeMotif(spec);
            sewnOn.push(m);
            slub.before(m.canvas);
        }));
        const next = () => {
            const start = performance.now();
            while (jobs.length && layout === mine && performance.now() - start < 10) jobs.shift()();
            if (jobs.length && layout === mine) requestAnimationFrame(next);
        };
        next();
    }

    let pending;
    const redraw = () => {
        cancelAnimationFrame(pending);
        pending = requestAnimationFrame(draw);
    };

    // wait for the words and their fonts (but not for long), so it's all sewn
    // once, in place
    const page = new Promise((done) => {
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(done));
        else done();
    });
    const fonts = document.fonts ? Promise.all(['600 40px "Playfair Display"', '16px "IBM Plex Mono"'].map((f) => document.fonts.load(f))).catch(() => {}) : 0;
    let begun = false;
    const begin = () => { if (!begun) { begun = true; draw(); } };
    page.then(() => Promise.race([fonts, new Promise((done) => setTimeout(done, 1500))])).then(begin);
    fonts && fonts.then(() => begun && redraw());
    window.addEventListener('load', () => begun && redraw());
    window.addEventListener('resize', () => begun && redraw());
    new MutationObserver(() => begun && redraw()).observe(document.querySelector('.container p'), { childList: true, characterData: true, subtree: true });
})();
