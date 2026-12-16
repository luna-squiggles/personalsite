// The embroidered motifs: woodland bits and pieces, sewn the way they would be
// by hand. Each is a short list of real stitches (satin, long and short,
// fishbone, stem stitch, lazy daisy, French knots), worked in order, so the
// lengths come from the shapes and later stitches lie over earlier ones.
// stitches.js places them and handles the clicks; thread.js draws the thread.
//
// Everything comes out as a list of threads:
//   { p, q, bow, w, c, z, rise }   a stitch from p to q: how much it curves,
//       its thickness and colour, how high it sits, and how far the padding
//       lifts it at its start, middle and end
//   the same with `chain` set      one piece of a longer thread that curves
//       through the air (a knot or a loop); pieces of one thread share a group
// Units are roughly pixels, with each motif centred on 0,0.
const Embroidery = (function () {
    const RED = ['#a52a24', '#b5352c', '#94231f', '#ad302a'];
    const CREAM = ['#e3caa0', '#efdcb8', '#d6b98a', '#e6cfa6'];
    const OCHRE = ['#b8741f', '#c98a33', '#a06018'];
    const GOLD = ['#cf9c3f', '#ddb05a', '#bd872c'];
    const YELLOW = ['#e6b142', '#efc25e', '#d9a033', '#f4cd74'];
    const CORAL = ['#d2705c', '#dd8570', '#c25a49'];
    const BARK = ['#2f2922', '#3f372d', '#241f19'];
    const MOSS = ['#5b6140', '#6c7350', '#4a5033'];
    const NUT = ['#7d5526', '#8d6431', '#6a4519'];

    const FLOSS = 2; // how thick the thread is
    const TAU = Math.PI * 2;
    const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    const apart = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
    const ellipse = (cx, cy, rx, ry) => ({
        box: [cx - rx, cy - ry, cx + rx, cy + ry],
        has: (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1,
    });
    const polygon = (pts) => ({
        box: [Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[1]))],
        has: (x, y) => {
            let inside = false;
            for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
                const [ax, ay] = pts[i], [bx, by] = pts[j];
                if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) inside = !inside;
            }
            return inside;
        },
    });

    // ── The stitches ────────────────────────────────────────────────────
    function sewer(rand) {
        const out = [];
        let level = 0, groups = 0;
        const jit = (n) => (rand() - 0.5) * 2 * n;
        const pick = (colours) => colours[Math.floor(rand() * colours.length)];
        const raise = (n) => { level += n; };

        // Straight stitch: up at p, down at q.
        function line(p, q, colours, w = FLOSS, bow = 0, rise = [0, 0, 0], up = 0) {
            out.push({ p, q, bow: bow + jit(0.12), w: w * (1 + jit(0.09)), c: pick(colours), tone: jit(1), seed: rand(), z: level + up + rand() * 0.12, rise });
        }

        // A stray fibre or two that has worked loose.
        function fluff(x, y, colours, n = 1) {
            for (; n > 0; n--) {
                const a = rand() * TAU, l = 2.5 + rand() * 4;
                out.push({ p: [x, y], q: [x + Math.cos(a) * l, y + Math.sin(a) * l], bow: jit(1.6), w: 0.26, c: pick(colours), tone: 1, seed: rand(), z: level + 1.6, rise: [0, 0, 0], hair: true });
            }
        }

        // One length of thread through a run of points, each [x, y, height].
        function thread(pts, colours, w = FLOSS) {
            const c = pick(colours), tone = jit(0.7), seed = rand(), group = ++groups;
            let along = 0;
            for (let n = 0; n < pts.length - 1; n++) {
                const a = pts[n], b = pts[n + 1];
                out.push({ p: [a[0], a[1]], q: [b[0], b[1]], chain: true, along, group, bow: 0, w, c, tone, seed, z: level, rise: [a[2], (a[2] + b[2]) / 2, b[2]] });
                along += apart(a, b);
            }
        }

        // French knot: up through the cloth, twice round the needle, and down
        // again through the middle, which pulls the wraps into a ring.
        function knot(x, y, r, colours) {
            const w = r * 0.74, ring = r * 0.64, start = rand() * TAU, way = rand() < 0.5 ? 1 : -1;
            const tilt = rand() * TAU, turns = 2.15 + rand() * 0.3, steps = 30, pts = [];
            for (let n = 0; n <= steps; n++) {
                const t = n / steps, a = start + way * t * turns * TAU;
                // the second wrap sits on the first, a little tighter and askew
                const round = ring * (1 - 0.34 * t) * (1 + 0.06 * Math.sin(a * 2 + tilt));
                pts.push([x + Math.cos(a) * round + Math.cos(tilt) * t * r * 0.14, y + Math.sin(a) * round + Math.sin(tilt) * t * r * 0.14,
                    w * (0.1 + 0.75 * t + 0.16 * Math.sin(a - tilt) * t)]);
            }
            // over the ring and down the hole
            const last = pts[pts.length - 1];
            for (const t of [0.3, 0.6, 0.9]) pts.push([last[0] + (x - last[0]) * t, last[1] + (y - last[1]) * t, last[2] + w * (0.16 - t * t * 0.95)]);
            thread(pts, colours, w);
        }

        // Lazy daisy: a loop out and back, held down at its tip by one small
        // stitch.
        function daisy(x, y, a, l, wide, colours, w = FLOSS * 0.8) {
            const cos = Math.cos(a), sin = Math.sin(a), pts = [];
            for (let n = 0; n <= 16; n++) {
                const t = n / 16 * Math.PI, out_ = Math.sin(t) ** 0.8, side = -Math.sin(2 * t) * wide * (0.55 + 0.45 * out_);
                const d = l * out_;
                pts.push([x + cos * d - sin * side, y + sin * d + cos * side, w * (0.1 + 0.3 * out_)]);
            }
            thread(pts, colours, w);
            line([x + cos * (l - w * 0.7), y + sin * (l - w * 0.7)], [x + cos * (l + w * 0.9), y + sin * (l + w * 0.9)], colours, w * 0.85, 0, [0, w * 0.5, 0], w * 0.35);
        }

        // Stem stitch: each stitch starts beside the middle of the last, so
        // the line twists like a rope.
        function stem(pts, colours, w = FLOSS * 0.85, l = 5.4) {
            const path = [pts[0]];
            for (let n = 1; n < pts.length; n++) {
                const steps = Math.max(1, Math.round(apart(pts[n - 1], pts[n]) / 0.5));
                for (let k = 1; k <= steps; k++) path.push(lerp(pts[n - 1], pts[n], k / steps));
            }
            const size = Math.round(l / 0.5);
            let at = 0, count = 0;
            while (at < path.length - 2) {
                const long = Math.round(size * (1 + jit(0.16))), a = path[at], b = path[Math.min(path.length - 1, at + long)];
                const d = apart(a, b) || 1, nx = -(b[1] - a[1]) / d * w * 0.24, ny = (b[0] - a[0]) / d * w * 0.24;
                line([a[0] + nx, a[1] + ny], [b[0] - nx, b[1] - ny], colours, w, 0, [0, w * 0.15, 0], (count % 2) * 0.1);
                at += Math.max(2, Math.round(long * 0.55));
                count++;
            }
        }

        // Satin stitch between two edges, side by side: from(t) to to(t).
        // Anything longer than `most` is too loose to lie flat, so it's
        // worked as two that meet in the middle, at a ragged line.
        function satin(from, to, colours, { w = FLOSS, pad = 1, most = 22, snug = 0.8, neat = 0.3 } = {}) {
            const length = (edge) => { let sum = 0; for (let n = 0; n < 24; n++) sum += apart(edge(n / 24), edge((n + 1) / 24)); return sum; };
            const count = Math.max(2, Math.round(Math.max(length(from), length(to)) / (w * snug)));
            level += 0.2;
            for (let n = 0; n < count; n++) {
                const t = (n + 0.5) / count, a = from(t), b = to(t), d = apart(a, b);
                if (d < 0.8) continue;
                const s = jit(neat) / d, e = 1 + jit(neat) / d, swell = Math.min(pad, d * 0.16);
                if (d > most) {
                    const m = 0.5 + jit(0.14);
                    line(lerp(a, b, s), lerp(a, b, m + 0.03), colours, w, 0, [0, swell, swell * 0.8]);
                    line(lerp(a, b, m - 0.03), lerp(a, b, e), colours, w, 0, [swell * 0.8, swell, 0]);
                } else line(lerp(a, b, s), lerp(a, b, e), colours, w, 0, [0, swell, 0]);
                if (rand() < 0.03) fluff(...lerp(a, b, rand()), colours);
            }
        }
        // ...and across any shape, at one angle.
        function satinAcross(shape, angle, colours, { w = FLOSS, pad = 1, snug = 0.8, neat = 0.25 } = {}) {
            const [x0, y0, x1, y1] = shape.box, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, far = Math.hypot(x1 - x0, y1 - y0) / 2 + 1;
            const dx = Math.cos(angle), dy = Math.sin(angle);
            level += 0.2;
            for (let o = -far; o < far; o += w * snug) {
                let start = null;
                for (let d = -far; d <= far; d += 0.25) {
                    const inside = shape.has(cx + dx * d - dy * o, cy + dy * d + dx * o);
                    if (inside && start === null) start = d;
                    if ((!inside || d + 0.25 > far) && start !== null) {
                        const l = d - start, swell = Math.min(pad, l * 0.16), a = start + jit(neat), b = d + jit(neat);
                        if (l > 0.9) line([cx + dx * a - dy * o, cy + dy * a + dx * o], [cx + dx * b - dy * o, cy + dy * b + dx * o], colours, w, 0, [0, swell, 0]);
                        start = null;
                    }
                }
            }
        }

        // Long and short stitch, worked in towards a point. The first row
        // starts on the edge, long and short by turns; each row after comes up
        // through the ends of the last, every stitch a different length, and
        // stitches are missed out as the rows close in.
        function longShort(shape, [fx, fy], colours, { w = FLOSS, long = 11, short = 6.5, pad = 1.2 } = {}) {
            const [x0, y0, x1, y1] = shape.box;
            const far = Math.max(...[[x0, y0], [x1, y0], [x0, y1], [x1, y1]].map((c) => apart(c, [fx, fy]))) + 1;
            level += 0.2;
            const count = Math.round(TAU * far / (w * 0.74));
            for (let n = 0; n < count; n++) {
                const a = (n + jit(0.15)) / count * TAU, cos = Math.cos(a), sin = Math.sin(a);
                const has = (d) => shape.has(fx + cos * d, fy + sin * d);
                let d = far;
                while (d > 0) {
                    while (d > 0 && !has(d)) d -= 0.4;
                    if (d <= 0) break;
                    const edge = d;
                    let end = d;
                    while (end > 0 && has(end - 0.4)) end -= 0.4;
                    let row = 0, at = edge + jit(0.5);
                    while (at > end + 0.8) {
                        const l = row === 0 ? (n % 2 ? long : short) * (1 + jit(0.18)) : short + rand() * (long - short) * 1.25;
                        let stop = Math.max(end - jit(0.4), at - l);
                        if (stop - end < 2) stop = end;
                        // fewer stitches are needed nearer the point
                        const need = Math.min(1, (at + stop) / 2 / far * 1.7 + 0.1), turn = n + row * 0.5;
                        if (Math.floor((turn + 1) * need) > Math.floor(turn * need)) {
                            const deep = Math.min(edge - (at + stop) / 2, (at + stop) / 2 - end), swell = pad * Math.sqrt(Math.min(1, Math.max(0, deep) / 6));
                            const drift = jit(0.35);
                            line([fx + cos * at, fy + sin * at], [fx + cos * stop - sin * drift, fy + sin * stop + cos * drift], colours, w, 0,
                                [row ? swell : 0, swell, stop === end ? 0 : swell], Math.min(0.9, row * 0.22));
                            if (rand() < 0.035) fluff(fx + cos * (at + stop) / 2, fy + sin * (at + stop) / 2, colours);
                        }
                        at = stop + (stop === end ? 0 : 1.6 + rand());
                        row++;
                        if (stop === end) break;
                    }
                    d = end - 0.8;
                }
            }
        }

        // Brick stitch: short rows, each starting halfway along the last.
        function brick(shape, angle, colours, { w = FLOSS * 0.85, l = 3.6, pad = 1 } = {}) {
            const [x0, y0, x1, y1] = shape.box, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, far = Math.hypot(x1 - x0, y1 - y0) / 2 + 1;
            const dx = Math.cos(angle), dy = Math.sin(angle);
            level += 0.2;
            for (let o = -far, row = 0; o < far; o += w * 0.86, row++) {
                for (let d = -far + (row % 2) * l / 2; d < far; d += l) {
                    const at = (t) => [cx + dx * (d + t) - dy * o, cy + dy * (d + t) + dx * o];
                    if (!shape.has(...at(l / 2))) continue;
                    let a = 0, b = l;
                    while (a < l / 2 && !shape.has(...at(a))) a += 0.3;
                    while (b > l / 2 && !shape.has(...at(b))) b -= 0.3;
                    if (b - a > 1) line(at(a), at(b), colours, w, 0, [pad * 0.7, pad, pad * 0.7]);
                }
            }
        }

        return { out, jit, rand, raise, line, fluff, thread, knot, daisy, stem, satin, satinAcross, longShort, brick };
    }

    // ── Motifs ──────────────────────────────────────────────────────────
    const MOTIFS = {
        toadstool: { r: 35, sew(s) {
            // stalk: long satin stitches, fanning out a little
            s.satin((t) => [-10.5 + 21 * t, 2], (t) => [-14 + 28 * t, 22 + 7 * Math.sin(t * Math.PI) ** 0.7], CREAM, { most: 40, pad: 1.3 });
            // cap: long and short, worked in from the rim
            s.raise(0.8);
            s.longShort({ box: [-30, -28, 30, 9], has: (x, y) => {
                const k = 1 - (x / 30) ** 2;
                return k > 0 && y > 2 - 29 * Math.sqrt(k) ** 0.85 && y < 2 + 6 * Math.sqrt(k);
            } }, [0, 34], RED);
            // spots: small padded satin, each at its own angle
            s.raise(1.7);
            for (const [x, y, rx, ry] of [[-16, -6, 4.9, 4.1], [0, -15, 5.4, 4.3], [4.5, 0, 5.4, 4.3], [17, -8, 4.5, 3.9], [-5, 4, 2.6, 2.2], [-11, -17, 2.7, 2.2]]) {
                s.satinAcross(ellipse(x + s.jit(1), y + s.jit(1), rx, ry), s.jit(0.9), CREAM, { w: FLOSS * 0.85 });
            }
        } },
        mushrooms: { r: 41, sew(s) {
            for (const [x, y, lean, tall, wide] of [[-22, -7, 0.3, 37, 14], [2, -22, 0.1, 42, 15.5], [25, -10, -0.07, 40, 13.5]]) {
                // stalk: three rows of stem stitch, side by side
                for (const side of [-1.6, 1.6, 0]) {
                    s.stem([0, 0.35, 0.7, 1].map((t) => [x + Math.sin(lean) * tall * t + side * (1 + t * 0.3) + s.jit(0.2), y + Math.cos(lean) * tall * t]), CREAM, FLOSS * 0.95, 7);
                }
                // cap: satin from crown to brim, shortest at the sides
                s.raise(0.6);
                s.satin((t) => { const u = t * 2 - 1; return [x + u * wide * 0.9, y - wide * 0.95 * Math.sqrt(Math.max(0, 1 - u * u)) ** 0.85]; },
                    (t) => { const u = t * 2 - 1; return [x + u * wide * 1.04, y + 2.8 * Math.sqrt(Math.max(0, 1 - u * u))]; }, OCHRE, { pad: 1.5 });
                s.raise(-0.8);
            }
        } },
        hedgehog: { r: 42, sew(s) {
            const face = polygon([[2, -9], [13, -10], [21, -4], [29, 2], [37, 6], [37, 9.5], [28, 14], [12, 17.5], [-22, 17.5], [-9, 9], [2, 4]]);
            // spines: loose straight stitches, all lengths, from the tail
            // forwards so each row covers the roots of the last
            const spines = [];
            for (let n = 0; n < 520; n++) {
                const a = n * 2.39996, d = Math.sqrt((n + 0.5) / 520), x = -8 + Math.cos(a) * d * 28, y = 1 + Math.sin(a) * d * 23;
                // (some start just under the face, so there's no gap)
                if (y < 15 && !(face.has(x, y) && face.has(x - 4, y) && face.has(x, y - 4))) spines.push([x, y, Math.hypot(x - 22, y - 10)]);
            }
            spines.sort((a, b) => b[2] - a[2]);
            spines.forEach(([x, y], n) => {
                const a = Math.atan2(y - 10, x - 22) + s.jit(0.34), l = 3.5 + s.rand() ** 1.4 * 6.5, near = 1 - ((x + 8) / 30) ** 2 - ((y - 1) / 25) ** 2;
                s.line([x, y], [x + Math.cos(a) * l, y + Math.sin(a) * l], BARK, FLOSS * 0.82, s.jit(0.3), [0.4, 0.6, 0].map((h) => h + Math.max(0, near)), n / spines.length * 1.1);
            });
            // face: long and short, running to the nose
            s.raise(2.5);
            s.longShort(face, [62, 10], CREAM, { w: FLOSS * 0.85, long: 9, short: 5, pad: 0.8 });
            // ear: a small fan of satin
            s.raise(1.2);
            s.satin((t) => [3 + 8 * t, -2.5 + 0.5 * t], (t) => [3.5 + 8.5 * t, -7 - 4 * Math.sin(t * Math.PI)], OCHRE, { w: FLOSS * 0.75, pad: 0.5 });
            s.knot(22, 1.5, 2, BARK);
            s.raise(-2.2);
            s.knot(38, 7, 3.1, BARK);
            s.raise(-1.4);
            for (const x of [-12, -9.4, 9, 11.6]) s.line([x, 16.5], [x + 2.4, 20.5 + s.jit(0.5)], OCHRE);
        } },
        berries: { r: 35, sew(s) {
            s.stem([[-32, 22], [-20, 16], [-9, 7], [4, 0]], BARK);
            s.stem([[-9, 7], [0, 10], [9, 10]], BARK, FLOSS * 0.75);
            s.stem([[-14, 11], [-10, -1], [-3, -10]], BARK, FLOSS * 0.75);
            for (const [x, y] of [[-3, -13], [5, -18], [5, -8], [13, -13], [13, -4], [6, 1], [21, -8], [15, 5], [10, 12], [22, 1], [19, 13], [27, 7]]) s.knot(x + s.jit(0.7), y + s.jit(0.7), 4.6, CORAL);
        } },
        fern: { r: 36, sew(s) {
            const along = (t) => [-25 + 48 * t, 24 - 34 * t - 14 * t * t];
            // fronds: single straight stitches, shorter towards the tip
            for (let t = 0.13; t < 0.99; t += 0.068) {
                const [x, y] = along(t), a = Math.atan2(-34 - 28 * t, 48), l = 16 * (1.06 - t) + 3;
                for (const side of [-1, 1]) {
                    const b = a + side * (0.8 + s.jit(0.07)), m = l * (1 + s.jit(0.12));
                    s.line([x, y], [x + Math.cos(b) * m, y + Math.sin(b) * m], MOSS, FLOSS * 0.95, side * 0.7);
                }
            }
            s.raise(0.6);
            s.stem([0, 0.2, 0.4, 0.6, 0.8, 1.02].map(along), MOSS);
        } },
        leaf: { r: 33, sew(s) {
            // fishbone: from the edge in to the middle, one side then the
            // other, each stitch crossing the foot of the last
            const edge = (t, side) => {
                const a = -Math.PI / 2 + side * (0.02 + t * 2.75), r = 25 * (1 + 0.1 * Math.cos(2 * a)) * (t > 0.72 ? 1 - (t - 0.72) * 0.75 : 1);
                return [Math.cos(a) * r * 1.06 + s.jit(0.5), -3 + Math.sin(a) * r + s.jit(0.5)];
            };
            for (const side of [-1, 1]) s.satin((t) => edge(t, side), (t) => [side * -0.7, -22 + t * 41 + 4 * (1 - t)], GOLD, { most: 40, pad: 0.9, snug: 0.78 });
            s.raise(1.5);
            for (const [y, l] of [[14, 15], [6, 16], [-2, 13], [-10, 9]]) for (const side of [-1, 1]) s.line([side * 0.4, y], [side * l * 0.92, y - l * 0.72], BARK, FLOSS * 0.62, side * 0.5, [0, 0.2, 0]);
            s.raise(0.3);
            s.stem([[4, 31], [1, 22], [0, 8], [0, -15]], BARK, FLOSS * 0.8);
        } },
        acorns: { r: 29, sew(s) {
            for (const [x, y, k] of [[-11, 3, -0.3], [12, -2, 0.28]]) {
                const turn = (px, py) => [x + px * Math.cos(k) - py * Math.sin(k), y + px * Math.sin(k) + py * Math.cos(k)];
                // nut: satin, cup to tip
                s.satin((t) => turn(-8 + 16 * t, 0), (t) => { const u = t * 2 - 1; return turn(u * 7, 4 + 14.5 * Math.sqrt(Math.max(0, 1 - u * u)) ** 0.9); }, GOLD, { pad: 1.6 });
                // cup: brick stitch
                s.raise(0.9);
                s.brick(polygon(Array.from({ length: 26 }, (_, i) => { const a = i / 26 * TAU; return turn(Math.cos(a) * 10.4, -3 + Math.sin(a) * (Math.sin(a) > 0 ? 3.6 : 8.5)); })), k, NUT);
                s.stem([turn(0, -11), turn(1.5, -18)], BARK, FLOSS * 0.85, 4);
                s.raise(-1.1);
            }
        } },
        flowers: { r: 24, sew(s) {
            for (const [x, y, size] of [[-9.5, -7, 8.6], [11.5, -4, 8.2], [0, 12, 8.6]]) {
                const start = s.rand() * TAU;
                for (let k = 0; k < 5; k++) {
                    const a = start + k * TAU / 5 + s.jit(0.07), l = size * (1 + s.jit(0.07));
                    // a straight stitch inside each loop
                    s.line([x + Math.cos(a) * 1.6, y + Math.sin(a) * 1.6], [x + Math.cos(a) * l * 0.72, y + Math.sin(a) * l * 0.72], CORAL, FLOSS * 0.8);
                    s.daisy(x + Math.cos(a) * 1.4, y + Math.sin(a) * 1.4, a, l - 1.4, size * 0.27, CORAL);
                }
                s.raise(0.8);
                s.knot(x, y, 2.7, YELLOW);
                s.raise(-0.8);
            }
        } },
        knots: { r: 10, sew(s) {
            for (const [x, y] of [[-4.2, 2.4], [4.3, 2.8], [0.3, -4.6]]) s.knot(x, y, 4.3, GOLD);
        } },
        knot: { r: 6, sew(s) { s.knot(0, 0, 4.3, CORAL); } },
    };

    function sew(name, rand) {
        const s = sewer(rand);
        MOTIFS[name].sew(s);
        return s.out;
    }
    const radius = (name) => MOTIFS[name].r;
    return { sew, sewer, radius, YELLOW };
})();
