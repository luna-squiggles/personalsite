# Makes the textures. Not used by the site itself. Run it with:
#   uv run --with numpy --with pillow texture/bake.py              cloth.webp
#   ...the same, then path/to/paper.jpg                            paper.webp as well
# The paper is Texturelabs "Paper 289" (texturelabs.org). Its terms allow use
# on a website but not sharing the original, so keep that file out of this
# public repo.
import sys, os
import numpy as np
from PIL import Image, ImageFilter
Image.MAX_IMAGE_PIXELS = None
here = os.path.dirname(os.path.abspath(__file__))
rng = np.random.default_rng(4)

# ── Plain weave: threads 2.5px apart on the page, drawn at 2x, worked at 8x ──
# Each thread is a soft round yarn that goes over one and under the next. No
# two are alike: they vary in thickness and wander, and now and then one has
# a slub (a thick, loose stretch), so holes open and close between them.
PITCH, N, OUT, SS = 2.5, 192, 2, 4        # page px, threads, output scale, supersample
P = int(PITCH * OUT * SS); T = P * N
yy, xx = np.mgrid[0:T, 0:T].astype(np.float32)

def waves(amp, n, lo, hi):                # slow wobbles along each thread, that wrap
    t = np.arange(T) / T * 6.283; out = np.zeros((n, T), np.float32)
    for _ in range(5):
        k = rng.integers(lo, hi, n)
        out += np.sin(np.outer(k, t) + (rng.random(n) * 6.283)[:, None])
    return out / 1.6 * amp

def slubs(n, share):                      # a few threads swell for a stretch
    out = np.zeros((n, T), np.float32); t = np.arange(T)
    for i in np.where(rng.random(n) < share)[0]:
        c, l = rng.integers(0, T), rng.uniform(5, 22) * P
        d = np.minimum((t - c) % T, (c - t) % T); out[i] += np.exp(-(d / l) ** 2) * rng.uniform(.18, .42)
    return out

def threads(across, along, share, plump):
    fat = plump + rng.normal(0, .07, N)[:, None] + waves(.06, N, 8, 90) + slubs(N, share)
    sway = waves(.1, N, 4, 70)
    tone = rng.normal(0, .013, N)[:, None] + waves(.012, N, 9, 70)
    phase = rng.random(N)
    best = [np.full((T, T), -9., np.float32), np.zeros((T, T), np.float32), np.zeros((T, T), np.float32), np.zeros((T, T), np.float32)]
    i0 = (across // P).astype(int); t = along.astype(int) % T
    for step in (-1, 0, 1):               # a thread can lean over its neighbour
        i = (i0 + step) % N
        u = (across / P - (i0 + step) - .5 - sway[i, t]) / (fat[i, t] * .5)
        body = np.sqrt(np.clip(1 - u * u, 0, 1))
        over = np.cos(np.pi * (along / P - .5)) * np.where(i % 2, 1, -1)
        twist = np.sin(6.283 * (along / (P * .8) + u * .5 + phase[i]))
        h = np.where(body > 0, .55 * over + .62 * body * fat[i, t] + .03 * twist * body, -9)
        pick = h > best[0]
        best[0] = np.where(pick, h, best[0]); best[1] = np.where(pick, tone[i, t], best[1]); best[2] = np.where(pick, body, best[2]); best[3] = np.where(pick, over, best[3])
    return best

h1, t1, b1, o1 = threads(xx, yy, .10, .84)        # warp: finer
h2, t2, b2, o2 = threads(yy, xx + P, .16, .84)    # weft: more slubs
top = h1 > h2
h = np.maximum(h1, h2); hole = h < -5; h = np.where(hole, -.62, h); tone = np.where(top, t1, t2)
crown = np.where(hole, -1, np.where(top, o1, o2) * np.where(top, b1, b2))   # each thread is brightest where it comes over the top

def blur(a, r):
    f = np.fft.rfft2(a); ky = np.fft.fftfreq(T)[:, None]; kx = np.fft.rfftfreq(T)[None]
    return np.fft.irfft2(f * np.exp(-2 * (np.pi * r) ** 2 * (kx ** 2 + ky ** 2)), s=a.shape)
h = blur(h, 1.1)
gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * P / 7; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * P / 7
L = np.array([-.55, -.5, .67]); L /= np.linalg.norm(L)     # the same top-left light as thread.js
facing = (-gx * L[0] - gy * L[1] + L[2]) / np.sqrt(1 + gx ** 2 + gy ** 2)
shut = np.clip(blur(h, P * .45) - h, 0, 1)
fibre = blur(rng.normal(0, 1, (T, T)), 1.5); fibre /= fibre.std()
light = .6 + .5 * np.clip(facing, 0, 1) - .42 * shut + .085 * crown + np.where(top, .018, -.012) + tone + fibre * .014
small = light.reshape(T // SS, SS, T // SS, SS).mean((1, 3)); small -= small.mean()

def save(a, name, q):
    Image.fromarray(a.clip(0, 255).round().astype(np.uint8)).save(os.path.join(here, name), quality=q, method=6)
    print(name, os.path.getsize(os.path.join(here, name)) // 1024, 'KB')

s = small / small.std()
s = np.where(s > 0, np.tanh(s / 1.9) * 1.9, s)    # the tops of threads roll off, the holes stay deep
# the odd darker fleck of plant fibre, as in real linen
fleck = np.zeros_like(s)
for _ in range(34):
    y, x, a, l = rng.integers(0, s.shape[0]), rng.integers(0, s.shape[1]), rng.choice([0, np.pi / 2]) + rng.normal(0, .12), rng.uniform(4, 13)
    for d in np.arange(0, l, .5):
        fleck[int(y + np.sin(a) * d) % s.shape[0], int(x + np.cos(a) * d) % s.shape[1]] = rng.uniform(.4, 1)
shade = np.array([243, 237, 225])[None, None] + s[..., None] * np.array([15.5, 16.4, 18.4]) - fleck[..., None] * np.array([24, 32, 42])
save(shade, 'cloth.webp', 60)

# ── Paper: a fine tooth all over, and one faint cross of worn folds ──
if len(sys.argv) > 1:
    im = Image.open(sys.argv[1]).convert('L'); w, hh = im.size
    im = im.crop((int(w * .268), int(hh * .13), int(w * .735), int(hh * .88)))
    im = im.resize((1400, 1400 * im.height // im.width), Image.LANCZOS)
    soft = lambda r: np.asarray(im.filter(ImageFilter.GaussianBlur(r)), np.float32)
    sharp = soft(.7) - soft(5)
    noise = np.median(np.abs(sharp)) / .6745
    crack = np.sign(sharp) * np.clip(np.abs(sharp) - 4 * noise, 0, None)
    # an even tooth all over, as on matt photo paper: short fibres and fine grain
    g = np.random.default_rng(9); h, w = sharp.shape
    def tooth(sx, sy):
        f = np.fft.rfft2(g.normal(0, 1, (h, w))); ky = np.fft.fftfreq(h)[:, None]; kx = np.fft.rfftfreq(w)[None]
        a = np.fft.irfft2(f * np.exp(-2 * np.pi ** 2 * ((sx * kx) ** 2 + (sy * ky) ** 2)), s=(h, w)); return a / a.std()
    grain = tooth(1, 1) * .55 + tooth(3.4, .9) * .5 + tooth(.9, 3.4) * .5
    d = grain * 23 + crack * .55 + (soft(3) - soft(30)) * 1.1
    save(128 + d, 'paper.webp', 24)
