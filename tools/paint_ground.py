"""Paints the ground pictures in src/ground:
python tools/paint_ground.py pune|ratnagiri dry|monsoon|evening

Needs numpy, scipy and pillow. Takes about a minute. Positions are in the drawing
units of src/core/stations.ts; S is pixels per unit. The seed is fixed, so the same
code always paints the same picture.
"""

import json, math, sys
from pathlib import Path
import numpy as np

from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter as G, distance_transform_edt as EDT
from scipy.spatial import cKDTree

HERE = Path(__file__).parent
STATION, LOOK = sys.argv[1:3]
KONKAN = STATION == "ratnagiri"  # red laterite soil, greener hills, coconut palms
S = 1.5
X0, Y0, X1, Y1 = -400, -520, 2200, 1160
W, H = int((X1 - X0) * S), int((Y1 - Y0) * S)
R = np.random.default_rng(7)
P = dict(
    dry=dict(
        g=[(176, 156, 104), (139, 137, 78), (103, 117, 58)],
        earth=(150, 126, 98),
        stone=1.0,
        tree=[(58, 82, 36), (84, 100, 44), (110, 108, 52)],
        sh=0.50,
        warm=(1.05, 1.0, 0.92),
    ),
    monsoon=dict(
        g=[(122, 134, 72), (86, 114, 54), (62, 92, 44)],
        earth=(104, 84, 66),
        stone=0.74,
        tree=[(36, 76, 32), (48, 96, 38), (70, 112, 44)],
        sh=0.34,
        warm=(0.96, 1.0, 1.0),
    ),
    evening=dict(
        g=[(140, 138, 84), (108, 122, 64), (80, 100, 50)],
        earth=(134, 112, 90),
        stone=0.9,
        tree=[(46, 76, 36), (64, 90, 42), (84, 98, 48)],
        sh=0.16,
        warm=(1, 1, 1),
    ),
)[LOOK]
if KONKAN:
    P.update(
        dry=dict(g=[(158, 146, 84), (116, 128, 62), (80, 106, 48)], earth=(168, 92, 58), tree=[(48, 82, 34), (72, 100, 40), (96, 110, 48)]),
        monsoon=dict(g=[(112, 136, 62), (74, 114, 48), (48, 90, 40)], earth=(146, 74, 48)),
        evening=dict(g=[(118, 134, 70), (86, 114, 54), (62, 92, 44)], earth=(150, 84, 58)),
    )
    P.update(P[LOOK])


def noise(u):
    c = max(1.0, u * S)
    a = R.random((int(H / c) + 3, int(W / c) + 3)).astype("f4")
    return np.asarray(Image.fromarray(a).resize((int(a.shape[1] * c), int(a.shape[0] * c)), Image.BICUBIC))[:H, :W]


def fbm(us):
    o = 0
    w = 1
    t = 0
    for u in us:
        o = o + noise(u) * w
        t += w
        w *= 0.6
    o = o / t
    return (o - o.mean()) / o.std()


def emboss(h, k):
    return (h - np.roll(h, (1, 1), (0, 1))) * k


def mask(fn, ss=2):
    im = Image.new("L", (W * ss, H * ss))
    fn(ImageDraw.Draw(im), lambda x, y: ((x - X0) * S * ss, (y - Y0) * S * ss), S * ss)
    return np.asarray(im.reduce(ss)).astype("f4") / 255


def mix(a, b, m):
    return a + (np.asarray(b, "f4") - a) * (m[..., None] if m.ndim == 2 else m)


# ---- tracks: a test keeps tracks.json equal to src/core/layout.ts
tracks = [[tuple(q) for q in p] for p in json.loads((HERE / "tracks.json").read_text())[STATION]]


def walk(p, step):
    q = np.array(p)
    d = np.hypot(*np.diff(q, axis=0).T)
    c = np.r_[0, d.cumsum()]
    s = np.arange(0, c[-1], step)
    x = np.interp(s, c, q[:, 0])
    y = np.interp(s, c, q[:, 1])
    k = np.clip(np.searchsorted(c, s, "right") - 1, 0, len(d) - 1)
    v = np.diff(q, axis=0)[k] / d[k][:, None]
    return x, y, v


line = mask(lambda d, T, k: [d.line([T(*a) for a in p], fill=255, width=2) for p in tracks], 1)
dist = EDT(line < 0.3) / S


def bez(a, b, c, e):
    return [
        tuple(((1 - t) ** 3 * np.array(a) + 3 * (1 - t) ** 2 * t * np.array(b) + 3 * (1 - t) * t * t * np.array(c) + t**3 * np.array(e)))
        for t in np.linspace(0, 1, 20)
    ]


OUT, IN, UP, DOWN, TOP, END = (290, 480, 312, 372, 118, 572) if KONKAN else (280, 470, 250, 355, 118, 522)
yp = (
    [(-1000, UP)]
    + bez((OUT, UP), (OUT + 100, UP), (IN - 100, TOP), (IN, TOP))
    + bez((1800 - IN, TOP), (1900 - IN, TOP), (1700 - OUT, UP), (1800 - OUT, UP))
    + [(2800, UP), (2800, DOWN)]
    + bez((1800 - OUT, DOWN), (1700 - OUT, DOWN), (1900 - IN, END), (1800 - IN, END))
    + bez((IN, END), (IN - 100, END), (OUT + 100, DOWN), (OUT, DOWN))
    + [(-1000, DOWN)]
)
yard = mask(lambda d, T, k: d.polygon([T(*a) for a in yp], fill=255), 1) > 0.5
edge = np.where(yard, -EDT(yard), EDT(~yard)) / S
# ---- ground
n1 = fbm([170, 70, 30])
n2 = fbm([26, 11, 5])
n3 = fbm([4, 2, 1.2])
grain = R.normal(0, 1, (H, W)).astype("f4")
fine = G(grain, 0.8) * 2.4
t = np.clip(0.5 + n1 * 0.24 + n2 * 0.16 + n3 * 0.06, 0, 1)[..., None]
a, b, c = [np.array(x, "f4") for x in P["g"]]
img = np.where(t < 0.5, a + (b - a) * t * 2, b + (c - b) * (t * 2 - 1))
img *= (1 + emboss(n3, 0.16) + fine * 0.055 + n2 * 0.035)[..., None]
earth = np.array(P["earth"], "f4") * (1 + n2 * 0.05 + fine * 0.06 + emboss(n3, 0.10))[..., None]
img = mix(img, earth, np.clip((n1 * 0.7 + n2 * 0.8 - 1.55) * 1.6, 0, 0.8))  # bare patches
img = mix(img, earth, np.clip((9 - edge + n2 * 7 + n3 * 3) / 9, 0, 1) ** 1.3)  # worn edge, then the yard
# ballast stones
T = 510
pts = R.random((int((T / 3.5) ** 2), 2)) * T
tree = cKDTree(pts, boxsize=T)
g = np.stack(np.mgrid[:T, :T], -1).reshape(-1, 2) + 0.5
d, i = tree.query(g, k=2)
tone = R.normal(0.56, 0.11, len(pts))
hue = R.normal(0, 0.035, (len(pts), 3))
o = g - pts[i[:, 0]]
o = (o + T / 2) % T - T / 2
lit = 1 - (o[:, 0] + o[:, 1]) * 0.10
gap = np.clip((d[:, 1] - d[:, 0]) / 1.1, 0.32, 1)
stone = (
    ((tone[i[:, 0]][:, None] + hue[i[:, 0]] + np.array([0.03, 0.005, -0.03])) * (lit * gap)[:, None]).reshape(T, T, 3) * 255 * P["stone"]
)
stone = np.tile(stone, (H // T + 1, W // T + 1, 1))[:H, :W].astype("f4") * (1 + n2 * 0.05)[..., None]
rust = np.clip(1 - dist / 9, 0, 1)[..., None]
stone = stone * (1 - rust * np.array([0.12, 0.24, 0.34], "f4"))
sparse = np.clip((n3 + n2 * 0.5 - 0.2) * 2, 0, 1) * (edge < 2) * 0.55
img = mix(img, stone, sparse)
img = mix(img, stone, np.clip((15 + n3 * 2 - dist) / 3, 0, 1))
if LOOK == "monsoon":
    pud = np.clip((n2 * 0.8 + n1 * 0.35 + 0.2 * n3 - 1.3) * 5, 0, 1) * (edge < 4) * (dist > 13)
    img = mix(img, np.array([128, 142, 150], "f4") * (1 + n1 * 0.1)[..., None], G(pud, 1) * 0.8)
shadow = np.zeros((H, W), "f4")


def cast(m, dx, dy, b=1.0):
    global shadow
    shadow = np.maximum(shadow, G(np.roll(m, (round(dy * S), round(dx * S)), (0, 1)), b * S))


def paint(m, col, tex=None):
    global img
    col = np.asarray(col, "f4")
    img = mix(img, col if tex is None else col * tex[..., None], m)


# sleepers and rails
done = []
sl = []
for p in tracks[::2] + tracks[1::2]:
    x, y, v = walk(p, 6.4)
    tr = cKDTree(done) if done else None
    for a_, b_, w in zip(x, y, v):
        if tr is not None and tr.query((a_, b_))[0] < 5:
            continue
        sl.append((a_, b_, w))
    done = [(q[0], q[1]) for q in sl]


def sleepers(o, wid, ln):
    def f(d, T, k):
        for x, y, (vx, vy) in sl:
            d.line([T(x - vy * ln + o, y + vx * ln + o), T(x + vy * ln + o, y - vx * ln + o)], fill=255, width=round(wid * k))

    return mask(f)


paint(sleepers(0.8, 2.9, 8.4) * 0.55, (38, 32, 28))
paint(sleepers(0, 2.5, 8.2), np.array([168, 160, 148]) * (0.8 + 0.2 * P["stone"]), 1 + fine * 0.05 + n2 * 0.07)


def rails(off, wid, o=0):
    def f(d, T, k):
        for p in tracks:
            x, y, v = walk(p, 4)
            d.line(
                [T(a - w[1] * off + o, b + w[0] * off + o) for a, b, w in zip(x, y, v)],
                fill=255,
                width=max(1, round(wid * k)),
                joint="curve",
            )

    return mask(f)


for s_ in (-4.5, 4.5):
    paint(rails(s_, 1.7, 0.9) * 0.6, (30, 24, 20))
    paint(rails(s_, 2.0), (104, 70, 50))
    paint(rails(s_, 0.9), (222, 226, 230))
rect = lambda *r: mask(lambda d, T, k: [d.rectangle([T(a, b), T(c_, e)], fill=255) for a, b, c_, e in r])
yy, xx = np.mgrid[:H, :W].astype("f4")
ux = xx / S + X0
uy = yy / S + Y0
# ---- road, forecourt
road = rect((-1000, -74, 3000, -28))
paint(rect((-1000, -80, 3000, -22)), (158, 148, 132), 1 + fine * 0.05 + n2 * 0.06)
paint(road, np.array([82, 82, 84]) * (0.82 if LOOK == "monsoon" else 1), 1 + fine * 0.06 + n2 * 0.05 + n1 * 0.04)
paint(rect(*[(x, -51.6, x + 16, -50.4) for x in range(-400, 2200, 34)]), (224, 220, 206))
paint(rect((-1000, -72, 3000, -71), (-1000, -31, 3000, -30)), (214, 208, 190))
tile = 1 - 0.16 * ((ux % 8 < 0.8) | (uy % 8 < 0.8))
paint(rect((470, -22, 1330, 84)), (176, 164, 146), tile * (1 + n2 * 0.05 + fine * 0.04))
# ---- platforms
PL = [(84, 46), (230, 62), (392, 46)] if KONKAN else [(84, 46), (230, 62), (324, 52), (510, 46)]
pm = rect(*[(640, y, 1160, y + h) for y, h in PL])
cast(pm, 2.4, 3.4, 0.5)
under = shadow.copy()
stain = np.clip(n2 * 0.6 + n1 * 0.4, -2, 2)
paint(pm, (186, 178, 164), tile * (1 + stain * 0.06 + fine * 0.035))
E = []
Y = []
Q = []
for y, h in PL:
    E += [(640, y, 1160, y + 1.6), (640, y + h - 1.6, 1160, y + h)]
    Y += [(640, y + 4.2, 1160, y + 6.8), (640, y + h - 6.8, 1160, y + h - 4.2)]
paint(rect(*E), (226, 222, 210), 1 + n3 * 0.05)
paint(rect(*Y), (222, 176, 44), (1 - 0.12 * (ux % 3 < 1)) * (1 + stain * 0.07))
shadow_ground = shadow
shadow = np.zeros_like(shadow)
# things on platforms
stalls = []
for j, (y, h) in enumerate(PL):
    stalls += [
        (668 + j * 5, y + h / 2 - 6, 684 + j * 5, y + h / 2 + 6, [(38, 86, 140), (168, 52, 40), (40, 112, 80), (196, 120, 30)][j]),
        (1118 - j * 4, y + h / 2 - 6, 1134 - j * 4, y + h / 2 + 6, [(172, 54, 42), (38, 90, 146), (200, 130, 34), (44, 110, 84)][j]),
    ]
sm = rect(*[q[:4] for q in stalls])
cast(sm, 3, 4, 0.8)
for a_, b_, c_, e, k in stalls:
    paint(rect((a_, b_, c_, e)), k, 1 + fine * 0.03 + 0.14 * ((uy % 3) < 1.2))


def crowd():
    out = []
    cols = [
        (196, 58, 44),
        (232, 150, 40),
        (40, 82, 140),
        (240, 236, 226),
        (110, 40, 110),
        (36, 110, 84),
        (60, 60, 66),
        (214, 84, 130),
        (230, 200, 70),
        (150, 170, 190),
    ]
    for y, h in PL:
        for _ in range(30):
            z = R.random()
            x = 642 + R.random() * 56 if z < 0.42 else 1102 + R.random() * 54 if z < 0.84 else 706 + R.random() * 388
            yyy = y + 8.5 + R.random() * (h - 17) if z < 0.84 else (y + 7.8 if R.random() < 0.5 else y + h - 7.8)
            out.append((x, yyy, R.random() * math.pi, cols[R.integers(len(cols))]))
    return out


people = crowd()
img8 = None


def oval(x, y, a, b, an):
    return [
        (
            x + math.cos(q) * a * math.cos(an) - math.sin(q) * b * math.sin(an),
            y + math.cos(q) * a * math.sin(an) + math.sin(q) * b * math.cos(an),
        )
        for q in np.linspace(0, 2 * math.pi, 14)
    ]


cast(mask(lambda d, T, k: [d.polygon([T(*q) for q in oval(x, y, 2.5, 1.5, an)], fill=255) for x, y, an, _ in people]), 1.6, 2.2, 0.35)


def flush(m=1):
    global img, shadow
    if LOOK != "evening" or m:
        img = img * (1 - shadow * P["sh"])[..., None] * 1.0
        shadow = np.zeros_like(shadow)


img = img * (1 - shadow_ground * P["sh"] * (1 - pm))[..., None]
flush()


def sprite(polys, ss=4, box=None):
    global img
    xs = [p for q, _ in polys for p, _ in q]
    ys = [p for q, _ in polys for _, p in q]
    x0 = int((min(xs) - X0) * S) - 1
    y0 = int((min(ys) - Y0) * S) - 1
    w = int((max(xs) - min(xs)) * S) + 4
    h = int((max(ys) - min(ys)) * S) + 4
    if x0 < 0 or y0 < 0 or x0 + w > W or y0 + h > H:
        return
    im = Image.fromarray(np.clip(img[y0 : y0 + h, x0 : x0 + w], 0, 255).astype("u1")).resize((w * ss, h * ss), Image.NEAREST)
    d = ImageDraw.Draw(im)
    for q, c_ in polys:
        d.polygon([(((x - X0) * S - x0) * ss, ((y - Y0) * S - y0) * ss) for x, y in q], fill=tuple(int(v) for v in c_))
    img[y0 : y0 + h, x0 : x0 + w] = np.asarray(im.reduce(ss)).astype("f4")


for x, y, an, k in people:
    sprite([(oval(x, y, 2.4, 1.4, an), k), (oval(x - 0.1, y - 0.1, 1, 1, 0), (42, 30, 24))])


# ---- roofs
def roof(x0, y0, x1, y1, col, lift, rib, rusty):
    m = rect((x0, y0, x1, y1))
    cast(m, lift, lift * 1.35, 1.0)
    flush()
    mid = (y0 + y1) / 2
    slope = np.where(uy < mid, 1.10, 0.86)
    tex = slope * (1 + 0.10 * np.sin(ux * 2 * math.pi / rib) - 0.12 * ((ux - x0) % 40 < 0.8)) * (1 + stain * 0.05 + fine * 0.02)
    paint(m, col, tex)
    if rusty:
        paint(m * np.clip((G(R.normal(0, 1, (H, W)).astype("f4"), (14, 1.5)) * 9 + n2 * 0.6 - 0.75) * 0.9, 0, 0.6), (140, 84, 54), slope)
    paint(rect((x0, mid - 0.7, x1, mid + 0.7)), (212, 216, 216) if rusty else (206, 130, 100))


for y, h in PL:
    roof(700, y + 9, 1100, y + h - 9, (150, 170, 182), 4, 3.4, 1)


if KONKAN:  # the loading bay of the goods yard
    paint(rect((700, 560, 1100, 600)), (172, 160, 142), 1 + stain * 0.08 + fine * 0.04)
    roof(740, 572, 1060, 604, (128, 142, 150), 6, 4, 1)


def tanks(ts):
    cast(mask(lambda d, T, k: [d.ellipse([T(x - r, y - r), T(x + r, y + r)], fill=255) for x, y, r in ts]), 3, 4, 0.6)
    flush()
    for x, y, r in ts:
        sprite(
            [
                (oval(x, y, r, r, 0), (34, 34, 38)),
                (oval(x - r * 0.15, y - r * 0.15, r * 0.72, r * 0.72, 0), (58, 58, 64)),
                (oval(x - r * 0.25, y - r * 0.25, r * 0.25, r * 0.25, 0), (110, 110, 116)),
            ]
        )


wings = rect((492, 14, 600, 68), (1200, 14, 1308, 68))
cast(wings, 5, 7, 1)
flush()
paint(wings, (158, 82, 56) if KONKAN else (196, 186, 168), 1 + stain * 0.07 + fine * 0.03)
paint(
    rect((492, 14, 600, 16), (492, 66, 600, 68), (492, 14, 494, 68), (1200, 14, 1308, 16), (1200, 66, 1308, 68), (1306, 14, 1308, 68)),
    (224, 216, 200),
)
roof(600, 8, 1200, 74, (172, 74, 48) if KONKAN else (168, 84, 58), 6, 4.2, 0)
paint(rect((600, 8, 1200, 74)) * ((uy % 4.2) < 1), (118, 54, 38))
sol = [(1224 + i * 15, 24 + j * 15, 1236 + i * 15, 36 + j * 15) for i in range(3) for j in range(2)]
cast(rect(*sol), 1.5, 2, 0.4)
flush()
paint(rect(*sol), (30, 48, 92), 1 + 0.35 * ((ux % 4 < 0.6) | (uy % 4 < 0.6)))
tanks([(512, 28, 6), (528, 28, 6), (1290, 30, 6), (1290, 50, 6)])
# ---- houses beyond
keep = np.minimum(edge, 99)
keep[(uy > -92) & (uy < 92) & (ux > 455) & (ux < 1345)] = -9
keep[(uy > -90) & (uy < -12)] = -9
keep[(uy > 70) & (uy < (640 if KONKAN else 570)) & (ux > 600) & (ux < 1200)] = -9
hs = []
for _ in range(900):
    x, y = R.uniform(-380, 2100), R.choice([R.uniform(-480, -130), R.uniform(690, 1100)])
    w, h = R.uniform(44, 86), R.uniform(34, 60)
    if (
        all(
            abs(x - q[0]) > (w + q[2]) / 2 + 22
            and abs(y - q[1]) > -1
            and (abs(x - q[0]) > (w + q[2]) / 2 + 22 or abs(y - q[1]) > (h + q[3]) / 2 + 22)
            or abs(y - q[1]) > (h + q[3]) / 2 + 22
            for q in hs
        )
        and len(hs) < 34
    ):
        hs.append((x, y, w, h))
hc = [(196, 186, 170), (210, 200, 176), (164, 86, 60), (150, 166, 176), (186, 192, 190), (206, 170, 140)]
hm = rect(*[(x - w / 2, y - h / 2, x + w / 2, y + h / 2) for x, y, w, h in hs])
cast(hm, 6, 8, 1.2)
flush()
for n, c_ in enumerate(hc):
    q = [(x - w / 2, y - h / 2, x + w / 2, y + h / 2) for x, y, w, h in hs[n::6]]
    paint(rect(*q), c_, 1 + stain * 0.08 + fine * 0.03 + (0.09 * np.sin(ux * 1.9) if n in (2, 3) else 0))
    paint(
        rect(*[z for a_, b_, cc, e in q for z in ((a_, b_, cc, b_ + 2), (a_, b_, a_ + 2, e), (a_, e - 2, cc, e), (cc - 2, b_, cc, e))]),
        np.minimum(np.array(c_) * 1.14, 240),
    )
tanks([(x + w / 2 - 11, y - h / 2 + 11, 5) for x, y, w, h in hs[::2]])
keep[hm > 0.2] = -9
kd = EDT(keep > 0) / S


# ---- vehicles
def car(x, y, L, Wd, body, glass, flip=1):
    b = [
        (x - L / 2, y - Wd / 2 + 1),
        (x - L / 2 + 1, y - Wd / 2),
        (x + L / 2 - 2, y - Wd / 2),
        (x + L / 2, y - Wd / 2 + 1.6),
        (x + L / 2, y + Wd / 2 - 1.6),
        (x + L / 2 - 2, y + Wd / 2),
        (x - L / 2 + 1, y + Wd / 2),
        (x - L / 2, y + Wd / 2 - 1),
    ]
    r = lambda a0, a1, k: [
        (x + flip * L * a0, y - Wd * k),
        (x + flip * L * a1, y - Wd * k),
        (x + flip * L * a1, y + Wd * k),
        (x + flip * L * a0, y + Wd * k),
    ]
    return [(b, body)] + (
        [
            (r(0.10, 0.24, 0.38), (34, 44, 54)),
            (r(-0.36, -0.28, 0.36), (34, 44, 54)),
            (r(-0.27, 0.09, 0.40), np.minimum(np.array(body) * 1.12 + 6, 250)),
        ]
        if glass
        else [
            (r(-0.44, 0.40, 0.36), np.minimum(np.array(body) * 1.15 + 8, 250)),
            (r(-0.2, -0.05, 0.2), np.array(body) * 0.75),
            (r(0.15, 0.3, 0.2), np.array(body) * 0.75),
        ]
    )


V = []
x = -390
while x < 2180:
    k = R.random()
    y = -40 if R.random() < 0.5 else -62
    f = 1 if y > -50 else -1
    V.append(
        (
            x,
            y,
            *(
                (48, 13, (178, 36, 34), 0)
                if k < 0.12
                else (
                    (15, 9, (232, 186, 40), 1)
                    if k < 0.5
                    else (24, 11, [(236, 236, 234), (70, 74, 80), (150, 34, 34), (52, 82, 124), (186, 190, 194)][R.integers(5)], 1)
                )
            ),
            f,
        )
    )
    x += R.uniform(26, 85)
for i in range(13):
    V.append(
        (
            610 + i * 15 if i < 6 else 1100 + (i - 6) * 14,
            -8,
            13.5,
            8.5,
            (232, 186, 40) if i < 6 else [(236, 236, 234), (60, 64, 72), (160, 40, 36)][i % 3],
            1,
            1,
        )
    )
cast(rect(*[(v[0] - v[2] / 2, v[1] - v[3] / 2, v[0] + v[2] / 2, v[1] + v[3] / 2) for v in V]), 2, 2.8, 0.6)
flush()
for v in V:
    sprite(car(*v))


# ---- trees
def tree_sprite(rp, seed, small):
    r = np.random.default_rng(seed)
    n = int(rp * 2.5)
    yy_, xx_ = np.mgrid[:n, :n] - n / 2
    h = np.zeros((n, n))
    cid = np.zeros((n, n))
    for q in range(16 if small else 54):
        an = r.random() * 6.283
        ra = rp * 0.72 * math.sqrt(r.random())
        b = rp * r.uniform(0.2, 0.42)
        cx, cy = ra * math.cos(an), ra * math.sin(an)
        z = b * b - (xx_ - cx) ** 2 - (yy_ - cy) ** 2
        hh = np.where(z > 0, np.sqrt(np.maximum(z, 0)) + (rp - ra) * 0.55, 0)
        cid = np.where(hh > h, r.random(), cid)
        h = np.maximum(h, hh)
    lf = G(r.normal(0, 1, (n, n)), 0.9)
    hh = h + lf * rp * 0.10
    gy, gx = np.gradient(G(hh, 0.6))
    L = (gx + gy) * 0.62 + 0.75
    L = L / np.sqrt(1 + gx * gx + gy * gy)
    L = np.clip(L * 0.62 + 0.42 * h / h.max() + lf * 0.22 + (cid - 0.5) * 0.16, 0.22, 1.4)
    al = np.clip((h + lf * rp * 0.10 - rp * 0.12) / 1.2, 0, 1)
    return L, al, h / h.max()


tp = [np.array(q, "f4") for q in P["tree"]]
tr = []


def try_tree(r, n, sep, zone):
    for _ in range(n):
        x, y = R.uniform(-395, 2195), R.uniform(*zone)
        i_, j = int((y - Y0) * S), int((x - X0) * S)
        if 0 <= i_ < H and 0 <= j < W:
            rr = R.uniform(*r)
            if kd[i_, j] > rr + 3 and all((x - a_) ** 2 + (y - b_) ** 2 > (sep * (rr + c_)) ** 2 for a_, b_, c_ in tr):
                tr.append((x, y, rr))


try_tree((17, 30), 420, 0.92, (-500, 1140))
try_tree((9, 16), 500, 0.95, (-300, 900))
big = len(tr)
tr2 = tr[:]
try_tree((2.5, 5.5), 900, 1.2, (-120, 760))
for x, y, r in sorted(tr, key=lambda q: q[2]):
    L, al, hh = tree_sprite(r * S, int(x * 7 + y * 13) % 99991, r < 7)
    n = L.shape[0]
    x0 = int((x - X0) * S - n / 2)
    y0 = int((y - Y0) * S - n / 2)
    o = int(r * 0.34 * S)
    if x0 < 0 or y0 < 0 or x0 + n + o >= W or y0 + n + int(o * 1.35) >= H:
        continue
    sy = y0 + int(o * 1.35)
    sx = x0 + o
    img[sy : sy + n, sx : sx + n] *= (1 - G(al, 1.6) * P["sh"] * 1.15)[..., None]
    k = R.random() * 2
    c_ = tp[int(k)] + (tp[min(2, int(k) + 1)] - tp[int(k)]) * (k % 1)
    c_ = c_ * R.uniform(0.88, 1.14)
    img[y0 : y0 + n, x0 : x0 + n] = (
        img[y0 : y0 + n, x0 : x0 + n] * (1 - al[..., None])
        + (c_ * 1.45 * L[..., None] + np.array([26, 24, 0]) * np.clip(L - 0.9, 0, 1)[..., None]) * al[..., None]
    )
def palm(x, y, r):
    sh, fr = [], []
    a0 = R.random() * 6.28
    for q in range(11):
        an = a0 + q * 6.283 / 11 + R.uniform(-0.15, 0.15)
        L_ = r * R.uniform(0.85, 1.1)
        c_, s_ = math.cos(an), math.sin(an)
        nx, ny = -s_, c_
        pts_ = [(0, 0), (0.25, 0.10), (0.55, 0.12), (0.8, 0.07), (1, 0)]
        f_ = [(x + c_ * L_ * u, y + s_ * L_ * u) for u, _ in pts_]
        up = [(x + c_ * L_ * u + nx * L_ * w, y + s_ * L_ * u + ny * L_ * w) for u, w in pts_]
        dn = [(x + c_ * L_ * u - nx * L_ * w, y + s_ * L_ * u - ny * L_ * w) for u, w in pts_]
        k = 1 + 0.3 * -(c_ + s_) * 0.7
        fr += [(up + f_[::-1], np.clip(np.array((78, 126, 50)) * k * (1.18 if ny + nx < 0 else 0.8), 0, 255)), (dn + f_[::-1], np.clip(np.array((78, 126, 50)) * k * (0.8 if ny + nx < 0 else 1.18), 0, 255))]
        sh.append([(a_ + r * 0.55, b_ + r * 0.75) for a_, b_ in up + dn[::-1]])
    return sh, fr


if KONKAN:
    PS = []
    for _ in range(4000):
        x, y = R.uniform(-380, 2180), R.uniform(-480, 1120)
        i_, j = int((y - Y0) * S), int((x - X0) * S)
        if len(PS) < 90 and kd[i_, j] > 16 and all((x - a_) ** 2 + (y - b_) ** 2 > 30**2 for a_, b_, _ in PS):
            PS.append((x, y, R.uniform(17, 25)))
    PP = [palm(*q) for q in PS]
    pm_ = mask(lambda d, T, k: [d.polygon([T(*q) for q in s_], fill=255) for sh, _ in PP for s_ in sh], 1)
    img *= (1 - G(pm_, 1.2) * 0.4)[..., None]
    for _, fr in PP:
        sprite(fr)
    for x, y, r in PS:
        sprite([(oval(x, y, r * 0.09, r * 0.09, 0), (96, 78, 40))])
img *= (1 + n1 * 0.02)[..., None] * np.array(P["warm"], "f4")
if LOOK == "evening":
    light = np.zeros((H, W, 3), "f4") + np.array([0.46, 0.47, 0.64], "f4")

    def lamp(x, y, r, c_, p):
        q = int(r * S * 3)
        i_, j = int((y - Y0) * S), int((x - X0) * S)
        a0, a1, b0, b1 = max(0, i_ - q), min(H, i_ + q), max(0, j - q), min(W, j + q)
        if a1 <= a0 or b1 <= b0:
            return
        d2 = ((yy[a0:a1, b0:b1] - i_) ** 2 + (xx[a0:a1, b0:b1] - j) ** 2) / (r * S) ** 2
        light[a0:a1, b0:b1] += (p * (np.exp(-d2 * 1.2) * 0.7 + np.exp(-d2 * 9) * 0.5))[..., None] * np.array(c_, "f4")

    w = (1.0, 0.78, 0.46)
    cool = (0.85, 0.95, 1.0)
    for y, h in PL:
        for x in (650, 686, 1112, 1150):
            lamp(x, y + h / 2, 34, w, 0.95)
        for x in range(715, 1100, 48):
            lamp(x, y + 3, 17, cool, 0.55)
            lamp(x, y + h - 3, 17, cool, 0.55)
    for x in range(-380, 2200, 130):
        lamp(x, -26, 48, w, 0.8)
    for x in (540, 660, 780, 900, 1020, 1140, 1260):
        lamp(x, -2, 40, w, 0.7)
    for x, y in [(300, 200), (300, 410), (1500, 200), (1500, 410), (470, 320), (1330, 320), (80, 240), (1720, 240)]:
        lamp(x, y, 95, cool, 0.42)
    for v in V[:-13]:
        lamp(v[0] + v[6] * (v[2] / 2 + 9), v[1], 9, (1, 0.93, 0.7), 0.9)
    for x, y, ww, hh in hs:
        lamp(x + ww / 2, y + hh / 2, 24, w, 0.75)
    img = img * np.minimum(light, 1.35)
img = 255 * np.clip(img / 255, 0, 1) ** 0.96
Image.fromarray(img.clip(0, 255).astype("u1")).save(HERE.parent / "src" / "ground" / f"{STATION}-{LOOK}.webp", quality=66, method=6)
