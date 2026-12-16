// Draws embroidery thread. Each stitch is laid into a height map as a bundle
// of twisted strands, then the whole relief is lit at once: a raking light
// from the top left, sheen that depends on which way the thread runs (the
// Kajiya-Kay model used for hair and yarn), dark crevices between strands,
// and the shadows stitches throw on each other. Each piece is
// rendered once and copied to its own canvas, so nothing keeps running.
//
// Thread.draw(canvas, items, hw, hh, ratio, left, top): hw and hh are half the
// canvas's size, items are measured from its middle, and left and top are
// where it sits on the page, to line up with the cloth's weave.
const Thread = (function () {
    const HEAD = '#version 300 es\nprecision highp float;\n';
    const NOISE = `
        float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float noise(vec2 p) {
            vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
            return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
        }`;

    // ── 1: lay the stitches into a height map ───────────────────────────
    const LAY_V = HEAD + `
        layout(location = 0) in vec2 corner;
        layout(location = 1) in vec4 ends;   // from, to
        layout(location = 2) in vec4 shape;  // width, bow, kind (0 stitch, 2 stray fibre, 3 blunt-ended stitch, 4 part of a longer thread, with how far along it in place of bow), seed
        layout(location = 3) in vec4 tint;   // colour, how far up it sits
        layout(location = 4) in vec3 rise;   // height of the padding under its start, middle and end
        uniform vec2 half_;
        out vec2 at; flat out vec4 sh; flat out vec4 col; flat out vec3 up; flat out vec2 dir; flat out float len;
        void main() {
            vec2 pos;
            vec2 d = ends.zw - ends.xy; len = max(length(d), 0.001); dir = d / len;
            bool part = shape.z == 4.0;
            float over = part ? shape.x * 0.5 : 0.0; // the pieces overlap, to turn corners
            at = vec2(mix(-over, len + over, corner.x), (corner.y * 2.0 - 1.0) * (shape.x * 0.62 + (part ? 0.0 : abs(shape.y))));
            pos = ends.xy + dir * at.x + vec2(-dir.y, dir.x) * at.y;
            sh = shape; col = tint; up = rise;
            gl_Position = vec4(pos.x / half_.x, -pos.y / half_.y, 0, 1);
        }`;
    const LAY_F = HEAD + NOISE + `
        in vec2 at; flat in vec4 sh; flat in vec4 col; flat in vec3 up; flat in vec2 dir; flat in float len;
        layout(location = 0) out vec4 relief; // height, thread direction, fibre sparkle
        layout(location = 1) out vec4 paint;  // colour, crevice (0 means no thread here)
        // two plies twisted together, across one strand (vs) at s along it
        float ply(float s, float vs, float pitch, float seed) {
            float a = s / pitch + vs * 0.42 + seed;
            return pow(abs(sin(3.14159 * a)), 0.55);
        }
        void main() {
            float w = sh.x, seed = sh.w, z, crevice, sparkle; vec2 run;
            {
                bool part = sh.z == 4.0;
                float t = clamp(at.x / len, 0.0, 1.0), s = at.x, start = part ? sh.y : 0.0, bend = part ? 0.0 : sh.y;
                float c = at.y - bend * 4.0 * t * (1.0 - t);
                float arch = part ? 0.6 : pow(max(0.0, sin(3.14159 * t)), 0.5);
                float hw = w * 0.5 * (sh.z == 2.0 || part ? 1.0 : sh.z == 3.0 ? 0.82 + 0.18 * arch : 0.3 + 0.7 * smoothstep(0.0, 1.1, min(s, len - s) / w));
                float v = c / hw;
                if (part) { float past = max(-at.x, at.x - len); if (past > 0.0) v = sign(c) * length(vec2(past, c)) / hw; s += start; }
                if (abs(v) > 1.0) discard;
                float pad = (1.0 - t) * (1.0 - t) * up.x + 2.0 * t * (1.0 - t) * (2.0 * up.y - 0.5 * (up.x + up.z)) + t * t * up.z;
                vec2 n = vec2(-dir.y, dir.x);
                if (sh.z == 2.0) {
                    z = col.a + pad + w * 0.5; crevice = 0.9; run = dir; sparkle = 0.7;
                } else {
                    // the floss: strands lying side by side, wandering a little
                    float strands = clamp(floor(w / 0.95 + 0.4), 1.0, 4.0);
                    float q = (clamp(v + 0.16 * sin(s * 0.55 + seed * 30.0) * (1.0 - v * v), -1.0, 1.0) + 1.0) * 0.5 * strands;
                    float k = min(floor(q), strands - 1.0), vs = (q - k) * 2.0 - 1.0;
                    float strandW = w / strands, round_ = sqrt(max(0.0, 1.0 - vs * vs));
                    float p = ply(s, vs, strandW * 2.3, seed * 9.0 + k * 0.43);
                    z = col.a + pad + w * (0.5 * arch + 0.34 * sqrt(max(0.0, 1.0 - v * v)) + 0.3 * round_ * (0.62 + 0.38 * p) / strands) - w * 0.42;
                    float dive = part ? 1.0 : smoothstep(0.0, 0.9, min(s, len - s) / w);
                    crevice = mix(0.1, 1.0, round_) * mix(0.42, 1.0, p) * mix(sh.z == 3.0 ? 0.75 : 0.38, 1.0, dive) * mix(0.55, 1.0, sqrt(max(0.0, 1.0 - v * v)));
                    // fibres lean one way then the other as the plies turn
                    run = normalize(dir + n * 0.42 * cos(6.283 * (s / (strandW * 2.3) + vs * 0.42 + seed * 9.0 + k * 0.43)) + n * bend * (4.0 - 8.0 * t) / len);
                    sparkle = noise(vec2(s * 0.8 + seed * 91.0, c * 7.0 + k * 13.0)) * 0.6 + noise(vec2(s * 2.4, c * 11.0 + seed * 57.0)) * 0.4;
                    // the top of each twist catches the light: short slanted flecks
                    float fleck = smoothstep(0.72, 0.98, p) * smoothstep(0.35, 0.95, round_);
                    sparkle = mix(sparkle * 0.6, 0.5 + 0.7 * sparkle, fleck);
                }
            }
            z = max(z, 0.02);
            gl_FragDepth = 1.0 - clamp(z / 24.0, 0.0, 1.0);
            relief = vec4(z, run.x, -run.y, sparkle);
            paint = vec4(col.rgb, max(crevice, 0.06));
        }`;

    // ── 2: light it ─────────────────────────────────────────────────────
    const LIGHT_V = HEAD + 'layout(location = 0) in vec2 corner; void main() { gl_Position = vec4(corner * 2.0 - 1.0, 0, 1); }';
    const LIGHT_F = HEAD + NOISE + `
        uniform sampler2D relief, paint;
        uniform float k;       // pixels to a page pixel
        uniform vec2 size;     // of the piece, in pixels
        uniform vec2 corner_;  // its place on the page
        out vec4 colour;
        const vec3 L = normalize(vec3(-0.62, 0.66, 0.62));
        const float WEAVE = 2.5;
        // the cloth under (and faintly felt through) the thread
        float cloth(vec2 px) {
            vec2 g = (corner_ + vec2(px.x, size.y - px.y) / k) / WEAVE, i = floor(g), f = abs(fract(g) - 0.5) * 2.0;
            return 0.34 * max(1.0 - f.x * f.x, 1.0 - f.y * f.y) * (0.8 + 0.2 * hash(i));
        }
        ivec2 keep(vec2 p) { return ivec2(clamp(p, vec2(0), size - 1.0)); }
        float high(vec2 p) { return texelFetch(relief, keep(p), 0).x; }
        void main() {
            vec2 p = gl_FragCoord.xy;
            vec4 g = texelFetch(relief, ivec2(p), 0), c = texelFetch(paint, ivec2(p), 0);
            bool thread = c.a > 0.0;
            float z = g.x;

            // how closed in this spot is, near and far
            float shut = 0.0, spin = hash(p) * 6.283;
            for (int r = 0; r < 3; r++) {
                float rad = r == 0 ? 0.55 : r == 1 ? 1.5 : 3.8, sum = 0.0;
                for (int n = 0; n < 8; n++) {
                    float a = spin + float(n) * 0.7854 + float(r) * 0.4;
                    sum += clamp((high(p + vec2(cos(a), sin(a)) * rad * k) - z) / rad - 0.12, 0.0, 1.2);
                }
                shut += sum / 8.0 * (r == 2 ? 0.7 : 1.0);
            }
            float open_ = exp(-1.25 * shut);

            // what stands between here and the light
            float block = 0.0, jitter = hash(p + 7.0);
            for (int n = 0; n < 16; n++) {
                float d = (float(n) + 0.4 + jitter * 0.8) * 0.5;
                block = max(block, (high(p + normalize(L.xy) * d * k) - z - d * 0.62) / (0.35 + d * 0.22));
            }
            float lit = 1.0 - clamp(block, 0.0, 1.0);

            if (!thread) {
                // bare cloth: no shadow falls on it, there's only the thin dark
                // line where the thread goes in
                float near = 0.0;
                for (int n = 0; n < 12; n++) {
                    float a = float(n) * 0.5236;
                    near += texelFetch(paint, keep(p + vec2(cos(a), sin(a)) * 0.6 * k), 0).a > 0.0 ? 1.0 : 0.0;
                }
                float dark = 0.5 * smoothstep(0.0, 7.0, near);
                colour = vec4(vec3(0.2, 0.145, 0.095) * dark, dark);
                return;
            }

            // the surface: fine relief, plus the broad swell of the padding
            vec2 e = vec2(1, 0), b = vec2(1.6 * k, 0);
            #define H(o) (high(p + o) + cloth(p + o) * 0.3)
            vec2 fine = vec2(H(e.xy) - H(-e.xy), H(e.yx) - H(-e.yx)) * k * 0.5;
            vec2 broad = vec2(high(p + b.xy) - high(p - b.xy), high(p + b.yx) - high(p - b.yx)) * k * 0.5 / b.x;
            fine *= min(1.0, 1.5 / max(length(fine), 0.001));
            broad *= min(1.0, 1.1 / max(length(broad), 0.001));
            vec3 N = normalize(vec3(-(fine * 0.6 + broad * 0.6), 1.0));
            vec3 T = vec3(g.yz + (vec2(noise(p * 0.21), noise(p * 0.21 + 40.0)) - 0.5) * 0.35, 0.0);
            T = normalize(T - N * dot(T, N));

            float facing = dot(N, L), diffuse = max(0.0, (facing + 0.25) / 1.25);
            vec3 half_ = normalize(L + vec3(0, 0, 1));
            float th = dot(T, half_), along = sqrt(max(0.0, 1.0 - th * th));
            float glint = smoothstep(0.5, 0.95, g.w);
            float tight = pow(along, 70.0) * glint * 2.3, loose = pow(along, 14.0) * (0.35 + 0.65 * g.w);
            float shine = (tight * 0.75 + loose * 0.2 + glint * 0.3) * smoothstep(0.0, 0.75, facing) * smoothstep(0.3, 1.0, c.a);
            shine *= 0.45 + 0.55 * smoothstep(0.02, 0.3, dot(c.rgb, vec3(0.3, 0.59, 0.11)));

            vec3 dye = c.rgb * (0.5 + 0.85 * g.w);
            dye = mix(dye * dye * 0.9, dye, smoothstep(0.1, 0.8, c.a)); // deeper in the creases
            float crevice = mix(0.16, 1.0, c.a) * open_;
            vec3 sun = vec3(1.0, 0.955, 0.88), sky = vec3(0.86, 0.93, 1.0);
            vec3 light = dye * (sky * 0.42 * crevice + sun * 1.65 * diffuse * mix(0.22, 1.0, lit) * mix(0.4, 1.0, c.a));
            light += mix(dye, vec3(1.0), 0.42) * sun * shine * mix(0.15, 1.0, lit);
            light = light / (1.0 + light * 0.22); // bright thread rolls off, never clips flat
            colour = vec4(pow(light, vec3(1.0 / 2.2)), 1.0);
        }`;

    let gl, glCanvas, lay, shade, fbo, tex = [], depth, quad, stitches, made = [0, 0], broken = false;

    function program(v, fr) {
        const p = gl.createProgram();
        for (const [type, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, fr]]) {
            const s = gl.createShader(type);
            gl.shaderSource(s, src);
            gl.compileShader(s);
            if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
            gl.attachShader(p, s);
        }
        gl.linkProgram(p);
        if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
        return p;
    }

    function ready() {
        if (gl && !gl.isContextLost()) return true;
        if (broken) return false;
        try {
            glCanvas = document.createElement('canvas');
            gl = glCanvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false });
            if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) throw new Error('no WebGL 2');
            lay = program(LAY_V, LAY_F);
            shade = program(LIGHT_V, LIGHT_F);
            quad = gl.createBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER, quad);
            gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
            stitches = gl.createBuffer();
            made = [0, 0];
            return true;
        } catch (err) {
            broken = true;
            gl = null;
            console.warn('Embroidery left out:', err.message);
            return false;
        }
    }

    function fit(w, h) {
        if (w <= made[0] && h <= made[1]) return;
        made = [Math.max(w, made[0]), Math.max(h, made[1])];
        [glCanvas.width, glCanvas.height] = made;
        tex.forEach((t) => gl.deleteTexture(t));
        if (depth) gl.deleteRenderbuffer(depth);
        if (fbo) gl.deleteFramebuffer(fbo);
        fbo = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
        tex = [0, 1].map((n) => {
            const t = gl.createTexture();
            gl.bindTexture(gl.TEXTURE_2D, t);
            gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, made[0], made[1]);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
            gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + n, gl.TEXTURE_2D, t, 0);
            return t;
        });
        depth = gl.createRenderbuffer();
        gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
        gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, made[0], made[1]);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
        gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    }

    const linear = {};
    const dye = (hex) => linear[hex] || (linear[hex] = [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2));
    const EACH = 15;

    function draw(canvas, items, hw, hh, ratio, left, top) {
        if (!ready()) return false;
        // drawn at twice the size and averaged down, unless it's already huge
        const FINE = hw * hh * 4 * ratio * ratio > 1.6e6 ? 1 : 2, k = ratio * FINE, w = Math.round(hw * 2 * k), h = Math.round(hh * 2 * k);
        const data = new Float32Array(items.length * EACH);
        let count = 0;
        for (const s of items) {
            if (s.left <= 0.02) continue;
            const c = dye(s.c), tone = 1 + (s.tone || 0) * 0.2, o = count++ * EACH;
            {
                data.set([s.p[0], s.p[1], s.p[0] + (s.q[0] - s.p[0]) * s.left, s.p[1] + (s.q[1] - s.p[1]) * s.left,
                    s.w, s.chain ? s.along : s.bow, s.hair ? 2 : s.blunt ? 3 : s.chain ? 4 : 0, s.seed, c[0] * tone, c[1] * tone, c[2] * tone, s.z, s.rise[0], s.rise[1], s.rise[2]], o);
            }
        }
        fit(w, h);
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
        gl.viewport(0, 0, w, h);
        gl.disable(gl.BLEND);
        gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]);
        gl.clearBufferfv(gl.COLOR, 1, [0, 0, 0, 0]);
        gl.clearBufferfv(gl.DEPTH, 0, [1]);
        gl.enable(gl.DEPTH_TEST);
        gl.depthFunc(gl.LESS);
        gl.useProgram(lay);
        gl.uniform2f(gl.getUniformLocation(lay, 'half_'), hw, hh);
        gl.bindBuffer(gl.ARRAY_BUFFER, quad);
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, stitches);
        gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, count * EACH), gl.DYNAMIC_DRAW);
        [[1, 4, 0], [2, 4, 4], [3, 4, 8], [4, 3, 12]].forEach(([loc, n, from]) => {
            gl.enableVertexAttribArray(loc);
            gl.vertexAttribPointer(loc, n, gl.FLOAT, false, EACH * 4, from * 4);
            gl.vertexAttribDivisor(loc, 1);
        });
        if (count) gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);

        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, w, h);
        gl.disable(gl.DEPTH_TEST);
        gl.useProgram(shade);
        for (let n = 1; n < 5; n++) gl.disableVertexAttribArray(n);
        tex.forEach((t, n) => { gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, t); });
        gl.uniform1i(gl.getUniformLocation(shade, 'relief'), 0);
        gl.uniform1i(gl.getUniformLocation(shade, 'paint'), 1);
        gl.uniform1f(gl.getUniformLocation(shade, 'k'), k);
        gl.uniform2f(gl.getUniformLocation(shade, 'size'), w, h);
        gl.uniform2f(gl.getUniformLocation(shade, 'corner_'), left, top);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

        canvas.width = hw * 2 * ratio;
        canvas.height = hh * 2 * ratio;
        const ctx = canvas.getContext('2d');
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(glCanvas, 0, made[1] - h, w, h, 0, 0, canvas.width, canvas.height);
        return true;
    }

    return { draw, ready };
})();
