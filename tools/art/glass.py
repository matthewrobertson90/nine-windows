# Draws the twelve windows and the card glass. Every shape is one pane; lead runs wherever two panes meet.
import cairocffi as cairo, numpy as np, cv2, math, sys, json, colorsys, os
S = 2; OUT = os.path.join(os.path.dirname(__file__), '../../assets')
def hexc(h): h = h.lstrip('#'); return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))
def mix(a, b, t): a, b = [hexc(x) if isinstance(x, str) else x for x in (a, b)]; return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))
class Win:
    def __init__(s, w, h, seed):
        s.w, s.h = w * S, h * S; s.sf = cairo.ImageSurface(cairo.FORMAT_RGB24, s.w, s.h); s.c = cairo.Context(s.sf); s.c.set_antialias(cairo.ANTIALIAS_NONE); s.c.scale(S, S)
        s.cols = [(0, 0, 0)]; s.ink = cairo.ImageSurface(cairo.FORMAT_A8, s.w, s.h); s.k = cairo.Context(s.ink); s.k.scale(S, S); s.rng = np.random.default_rng(seed)
    def pane(s, col):
        if isinstance(col, str): col = hexc(col)
        s.cols.append(col); i = len(s.cols) - 1; s.c.set_source_rgb((i >> 8) / 255, (i & 255) / 255, 0); s.c.fill()
    def path(s, pts, smooth, c=None, close=True):
        c = c or s.c; n = len(pts)
        if not smooth:
            c.move_to(*pts[0]); [c.line_to(*p) for p in pts[1:]]
        else:
            c.move_to(*pts[0])
            for i in range(n if close else n - 1):
                g = lambda k: pts[k % n] if close else pts[max(0, min(n - 1, k))]
                a, b, d, e = g(i - 1), g(i), g(i + 1), g(i + 2)
                c.curve_to(b[0] + (d[0] - a[0]) / 6, b[1] + (d[1] - a[1]) / 6, d[0] - (e[0] - b[0]) / 6, d[1] - (e[1] - b[1]) / 6, *d)
        if close: c.close_path()
    def P(s, pts, col): s.path(pts, False); s.pane(col)
    def B(s, pts, col): s.path(pts, True); s.pane(col)
    def C(s, x, y, r, col, sy=1): s.c.save(); s.c.translate(x, y); s.c.scale(1, sy); s.c.arc(0, 0, r, 0, 2 * math.pi); s.c.restore(); s.pane(col)
    def arcs(s, x, y, r0, r1, a0, a1, col):
        s.c.arc(x, y, r1, a0, a1); s.c.arc_negative(x, y, r0, a1, a0) if r0 > 0 else s.c.line_to(x, y); s.c.close_path(); s.pane(col)
    def spline(s, pts, n):
        out = []; m = len(pts) - 1
        for k in range(n + 1):
            t = k / n * m; i = min(int(t), m - 1); u = t - i; g = lambda j: np.array(pts[max(0, min(m, j))], float); a, b, c, d = g(i - 1), g(i), g(i + 1), g(i + 2)
            out.append(.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u ** 3))
        return np.array(out)
    def tube(s, pts, widths, n, cols, sub=6):
        # A body along a curve, cut into n panes with rounded joins like overlapping plates.
        q = s.spline(pts, n * sub); t = np.gradient(q, axis=0); t /= np.linalg.norm(t, axis=1)[:, None] + 1e-9; nn = np.stack([-t[:, 1], t[:, 0]], 1)
        w = np.interp(np.linspace(0, 1, len(q)), np.linspace(0, 1, len(widths)), widths)[:, None]; L, R = q + nn * w, q - nn * w
        for i in range(n):
            a, b = i * sub, (i + 1) * sub; tip = q[b] + t[b] * w[b] * .45; pts2 = [*L[a:b + 1], tip, *R[a:b + 1][::-1]]
            s.P([tuple(p) for p in pts2], cols[i % len(cols)])
        return q
    def feathers(s, x, y, a0, a1, n, r0, r1, wid, cols, curve=.0, taper=1.0):
        for i in range(n):
            t = i / max(1, n - 1); a = math.radians(a0 + (a1 - a0) * t); r = r0 + (r1 - r0) * t; ca, sa = math.cos(a), math.sin(a); w = wid * (1 - (1 - taper) * t)
            f = lambda u, v: (x + ca * u - sa * v, y + sa * u + ca * v)
            s.B([f(0, 0), f(r * .35, -w), f(r * .8, -w * .95 + curve * r * .1), f(r, curve * r * .2), f(r * .8, w * .9 + curve * r * .1), f(r * .35, w)], cols[i % len(cols)])
    def line(s, pts, w=2.2, a=.85, smooth=True): s.k.set_source_rgba(0, 0, 0, a); s.k.set_line_width(w); s.k.set_line_cap(cairo.LINE_CAP_ROUND); s.path(pts, smooth, s.k, False); s.k.stroke()
    def dot(s, x, y, r): s.k.set_source_rgba(0, 0, 0, 1); s.k.arc(x, y, r, 0, 7); s.k.fill()
    def eye(s, x, y, r=9, col='#ffe08a'): s.C(x, y, r, col); s.dot(x, y, r * .45)
    def render(s, mask, lead=4.2, glow=(.5, .5), power=1.0):
        s.sf.flush(); b = np.frombuffer(s.sf.get_data(), np.uint8).reshape(s.h, s.w, 4); ids = b[..., 2].astype(np.int32) * 256 + b[..., 1]; ids = np.where(mask, ids, 0)
        pal = np.array(s.cols, np.float32); n = len(pal); r = s.rng
        lum = (1 + r.normal(0, .13, n)).clip(.7, 1.35)[:, None]; tint = 1 + r.normal(0, .05, (n, 3)); pal = (pal ** 2.2 * lum * tint).clip(0, 1).astype(np.float32)
        img = pal[ids]
        def noise(sx, sy, k): m = cv2.resize(r.random((max(2, int(s.h / sy)), max(2, int(s.w / sx)))).astype(np.float32), (s.w, s.h), interpolation=cv2.INTER_CUBIC); return (m - .5) * k
        # Each pane is its own sheet, so streaks shift from pane to pane.
        ang = r.integers(0, 3, n)[ids]; st = np.choose(ang, [noise(90, 9, .5) + noise(30, 4, .22), noise(9, 90, .5) + noise(4, 30, .22), noise(40, 40, .5) + noise(9, 9, .25)])
        yy, xx = np.mgrid[0:s.h, 0:s.w].astype(np.float32); d = np.hypot((xx / s.w - glow[0]) * s.w / s.h * 1.6, yy / s.h - glow[1]); back = 1.28 - .75 * np.clip(d, 0, 1.2)
        img *= ((1 + st) * back * power)[..., None]; bub = (r.random((s.h, s.w)) > .99985).astype(np.uint8); bub = cv2.GaussianBlur(cv2.dilate(bub, np.ones((3, 3), np.uint8)).astype(np.float32), (0, 0), 1.6); img += img * (bub * 1.6)[..., None]
        e = np.zeros(ids.shape, np.uint8); e[:, 1:] |= ids[:, 1:] != ids[:, :-1]; e[1:] |= ids[1:] != ids[:-1]
        dist = cv2.distanceTransform(1 - e, cv2.DIST_L2, 5) / S; k = np.clip((dist - lead * .5) / 9, 0, 1); img *= (.5 + .5 * k ** .7)[..., None]
        rim = np.exp(-((dist - lead * .5 - 2.2) / 1.1) ** 2); img += (img * .55 + .012) * rim[..., None]
        s.ink.flush(); ink = np.frombuffer(s.ink.get_data(), np.uint8).reshape(s.h, s.ink.get_stride())[:, :s.w].astype(np.float32) / 255; img *= (1 - ink * .93)[..., None]
        a = np.clip((lead * .5 - dist) * 1.6 + .5, 0, 1); hgt = np.clip(1 - dist / (lead * .5), 0, 1); hgt = cv2.GaussianBlur(hgt.astype(np.float32), (0, 0), 1.5); gy = cv2.Sobel(hgt, cv2.CV_32F, 0, 1, ksize=3) + cv2.Sobel(hgt, cv2.CV_32F, 1, 0, ksize=3)
        ld = np.clip(.02 + gy * .035, .004, .12)[..., None] * np.array([1.0, .95, .92], np.float32); img = img * (1 - a[..., None]) + ld * a[..., None]
        img = np.clip(img, 0, None); img = img / (1 + np.clip(img - .75, 0, None)); out = (np.clip(img, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)
        al = cv2.GaussianBlur((mask * 255).astype(np.uint8), (0, 0), 1); full = np.dstack([out[..., ::-1], al])
        return cv2.resize(full, (s.w // S, s.h // S), interpolation=cv2.INTER_AREA)
def lancet(w, h, inset=0):
    yy, xx = np.mgrid[0:h * S, 0:w * S].astype(np.float32); xx = xx / S; yy = yy / S; W2 = w - 2 * inset; r = W2; sh = inset + W2 * math.sqrt(3) / 2
    ins = (xx > inset) & (xx < w - inset) & (yy < h - inset); top = (np.hypot(xx - inset, yy - sh) < r) & (np.hypot(xx - (w - inset), yy - sh) < r)
    return ins & ((yy >= sh) | top)
W, H = 640, 1280; CX, CY = 320, 690
def ground(w, rays, ring, border, low, nr=20, halo=None):
    # Common architecture: border strip, tracery, rays, halo and a lower panel. Colours and counts differ per window.
    s = Win(W, H, hash(ring) % 9999 if False else sum(map(ord, ring + low[0]))); s.c.rectangle(0, 0, W, H); s.pane(rays[0])
    for i in range(nr):
        a0, a1 = 2 * math.pi * i / nr - math.pi / 2, 2 * math.pi * (i + 1) / nr - math.pi / 2
        for k, (r0, r1) in enumerate([(0, 330), (330, 480), (480, 1100)]): s.arcs(CX, CY - 40, r0, r1, a0 + (k % 2) * math.pi / nr, a1 + (k % 2) * math.pi / nr, rays[(i + k) % len(rays)])
    for i in range(24): s.arcs(CX, CY - 40, 262, 292, math.pi * 2 * i / 24, math.pi * 2 * (i + 1) / 24, ring if i % 2 else mix(ring, '#ffffff', .25))
    # Head tracery
    s.C(CX, 205, 92, ring)
    for i in range(6): a = math.pi * 2 * i / 6 - math.pi / 2; s.C(CX + 50 * math.cos(a), 205 + 50 * math.sin(a), 29, border[i % 2])
    s.C(CX, 205, 24, halo or '#fff0c0')
    # Lower panel
    for j in range(4):
        y = 1050 + j * 56; n = 5 + j % 2
        for i in range(-1, n + 1): x = (i + (.5 if j % 2 else 0)) * W / 5; s.B([(x - 70, y + 60), (x - 46, y + 8), (x, y - 14), (x + 46, y + 8), (x + 70, y + 60), (x, y + 70)], low[(i + j) % len(low)])
    return s
def finish(s, name, border, glow=(.5, .5)):
    inner = lancet(W, H, 34); s.sf.flush(); b = np.frombuffer(s.sf.get_data(), np.uint8).reshape(s.h, s.w, 4).copy()
    # Border strip: short panes following the edge
    yy, xx = np.mgrid[0:s.h, 0:s.w]; m = ~inner; t = np.where(yy < 555 * S, np.degrees(np.arctan2(555 * S - yy, xx - s.w / 2)) // 9 + 40, yy // (62 * S) + (xx > s.w / 2) * 100).astype(int)
    base = len(s.cols); u = np.unique(t[m]); lut = {v: base + i for i, v in enumerate(u)}
    for i, v in enumerate(u): s.cols.append(hexc(border[int(v) % len(border)]))
    idn = np.vectorize(lut.get, otypes=[int])(t[m]); b[..., 2][m] = idn >> 8; b[..., 1][m] = idn & 255
    s.sf = cairo.ImageSurface.create_for_data(bytearray(b.tobytes()), cairo.FORMAT_RGB24, s.w, s.h)
    im = s.render(lancet(W, H, 2), glow=glow); cv2.imwrite(f'{OUT}/windows/{name}.webp', im, [cv2.IMWRITE_WEBP_QUALITY, 84])
    lit = im[..., :3][im[..., 3] > 200].astype(np.float32); lit = lit[lit.max(1) > 90]; c = lit.mean(0)[::-1]; return [round(float(v) / 255, 3) for v in c]
