from glass import *
CW, CH = 320, 480
import cairocffi
def rect_mask(w, h, r=22):
    m = np.zeros((h * S, w * S), np.uint8); r *= S; o = 3 * S; cv2.rectangle(m, (o + r, o), (w * S - o - r, h * S - o), 255, -1); cv2.rectangle(m, (o, o + r), (w * S - o, h * S - o - r), 255, -1)
    for x in (o + r, w * S - o - r):
        for y in (o + r, h * S - o - r): cv2.circle(m, (x, y), r, 255, -1)
    return m > 0
def frame(s, cols, pal):
    b = 26
    for i in range(6):
        y = i * CH / 6; s.P([(0, y), (b, y), (b, y + CH / 6), (0, y + CH / 6)], cols[i % 2]); s.P([(CW - b, y), (CW, y), (CW, y + CH / 6), (CW - b, y + CH / 6)], cols[(i + 1) % 2])
    for i in range(4):
        x = b + i * (CW - 2 * b) / 4; w = (CW - 2 * b) / 4; s.P([(x, 0), (x + w, 0), (x + w, b), (x, b)], cols[i % 2]); s.P([(x, CH - b), (x + w, CH - b), (x + w, CH), (x, CH)], cols[(i + 1) % 2])
    for x in (0, CW - b):
        for y in (0, CH - b): s.P([(x, y), (x + b, y), (x + b, y + b), (x, y + b)], pal)
def make(name, deep, light, pal, kind, seed, power=1.05):
    s = Win(CW, CH, seed); x0, y0 = CW / 2, CH / 2; s.c.rectangle(0, 0, CW, CH); s.pane(deep[0]); t = 2 * math.pi
    if kind == 'diamond':
        for j in range(-1, 7):
            for i in range(-1, 5): x = i * 80 + (40 if j % 2 else 0); y = j * 80; s.P([(x, y - 80), (x + 40, y), (x, y + 80), (x - 40, y)], deep[(i + j * 2) % len(deep)])
        s.P([(x0, 70), (x0 + 112, y0), (x0, CH - 70), (x0 - 112, y0)], light[0])
        for m in (-1, 1):
            for n in (-1, 1): s.P([(x0, y0 + n * 170), (x0 + m * 112, y0), (x0 + m * 84, y0), (x0, y0 + n * 128)], light[1 + (m == n)])
    elif kind == 'wave':
        for j in range(9):
            y = j * 62 - 20; s.B([(-30, y), (50, y - 26), (120, y), (200, y + 26), (270, y), (350, y - 20), (350, y + 90), (-30, y + 90)], deep[j % len(deep)])
        for x in (75, 160, 245): s.P([(x - 3, 0), (x + 3, 0), (x + 3, 0.1), (x - 3, 0.1)], deep[0])
        s.B([(x0, 82), (x0 + 74, 195), (x0 + 96, 285), (x0 + 58, 372), (x0, 396), (x0 - 58, 372), (x0 - 96, 285), (x0 - 74, 195)], light[1]); s.B([(x0, 122), (x0 + 56, 212), (x0 + 72, 285), (x0 + 42, 350), (x0, 368), (x0 - 42, 350), (x0 - 72, 285), (x0 - 56, 212)], light[0])
    elif kind == 'leaf':
        for i in range(12): s.arcs(x0, CH + 60, 0, 700, -math.pi + i * math.pi / 12, -math.pi + (i + 1) * math.pi / 12, deep[i % len(deep)])
        for i in range(7):
            for m in (-1, 1): y = 80 + i * 56; s.B([(x0 + m * 10, y + 40), (x0 + m * 60, y - 14), (x0 + m * 128, y - 24), (x0 + m * 92, y + 34)], [deep[1], light[2]][(i + (m > 0)) % 2])
        s.B([(x0, 62), (x0 + 84, 168), (x0 + 92, 270), (x0 + 46, 370), (x0, 420), (x0 - 46, 370), (x0 - 92, 270), (x0 - 84, 168)], light[1]); s.B([(x0, 100), (x0 + 62, 184), (x0 + 68, 268), (x0 + 34, 348), (x0, 384), (x0 - 34, 348), (x0 - 68, 268), (x0 - 62, 184)], light[0])
    elif kind == 'sun':
        for i in range(24): s.arcs(x0, y0, 0, 420, i * t / 24, (i + 1) * t / 24, deep[i % len(deep)])
        for i in range(12): a = i * t / 12; s.P([(x0 + 150 * math.cos(a), y0 + 150 * math.sin(a)), (x0 + 100 * math.cos(a + .2), y0 + 100 * math.sin(a + .2)), (x0 + 100 * math.cos(a - .2), y0 + 100 * math.sin(a - .2))], light[2])
        for i in range(16): s.arcs(x0, y0, 84, 108, i * t / 16, (i + 1) * t / 16, light[1 + i % 2])
        s.C(x0, y0, 88, light[0])
    elif kind == 'star':
        for i in range(16): s.arcs(x0, y0, 0, 420, (i + .5) * t / 16, (i + 1.5) * t / 16, deep[i % len(deep)])
        for sc, col in ((1.3, light[1]), (1, light[0])): s.P([(x0 + (118 if i % 2 == 0 else 74) * sc * math.cos(i * t / 16 - math.pi / 2), y0 + (118 if i % 2 == 0 else 74) * sc * math.sin(i * t / 16 - math.pi / 2)) for i in range(16)], col)
    elif kind == 'clear':
        for j in range(-1, 9):
            for i in range(-1, 6): x = i * 64 + (32 if j % 2 else 0); y = j * 56; s.P([(x, y - 37), (x + 32, y - 18), (x + 32, y + 18), (x, y + 37), (x - 32, y + 18), (x - 32, y - 18)], deep[(i * 2 + j) % len(deep)])
        for i in range(8): s.arcs(x0, y0, 0, 112, i * t / 8, (i + 1) * t / 8, ['#f7a8b4', '#a6cdf4', '#aee6c4', '#fae0a0', '#dabcf2'][i % 5])
        s.C(x0, y0, 80, light[0])
    elif kind == 'bless':
        for i in range(20): s.arcs(x0, 210, 0, 500, i * t / 20, (i + 1) * t / 20, deep[i % len(deep)])
        for i in range(20): s.arcs(x0, 205, 116, 132, i * t / 20, (i + 1) * t / 20, light[1 + i % 2])
        s.P([(26, 366), (CW - 26, 366), (CW - 26, CH - 26), (26, CH - 26)], light[0])
    elif kind == 'back':
        for j in range(-1, 9):
            for i in range(-1, 6): x = i * 64 + (32 if j % 2 else 0); y = j * 56; s.P([(x, y - 56), (x + 32, y), (x, y + 56), (x - 32, y)], deep[(i + j) % len(deep)])
        s.C(x0, y0, 76, light[1]); 
        for i in range(9): a = i * t / 9; s.B([(x0 + 14 * math.cos(a - .3), y0 + 14 * math.sin(a - .3)), (x0 + 46 * math.cos(a - .28), y0 + 46 * math.sin(a - .28)), (x0 + 64 * math.cos(a), y0 + 64 * math.sin(a)), (x0 + 46 * math.cos(a + .28), y0 + 46 * math.sin(a + .28))], light[0])
        s.C(x0, y0, 15, light[2])
    frame(s, (deep[0], deep[1]), pal); im = s.render(rect_mask(CW, CH), lead=4.6, power=power); cv2.imwrite(f'{OUT}/cards/{name}.webp', im, [cv2.IMWRITE_WEBP_QUALITY, 86]); return im
os.makedirs(OUT + '/cards', exist_ok=True)
R = [make('ruby', ['#a0142e', '#c42440', '#85102a'], ['#e8475c', '#f4808a', '#d8304a'], '#f0b04a', 'diamond', 3),
 make('sapphire', ['#114f9e', '#1c68c0', '#0d3f82', '#2f82d6'], ['#3f97e8', '#8cc6f6', '#66b0f0'], '#dfe9f6', 'wave', 5),
 make('emerald', ['#0f5f38', '#1a7d4a', '#0b4c2e'], ['#2fa866', '#7fd49c', '#46b878'], '#e8d070', 'leaf', 7),
 make('amber', ['#c9780e', '#e39420', '#b0650a'], ['#f7b93c', '#ffd878', '#ffe6a4'], '#b8402c', 'sun', 9),
 make('amethyst', ['#4f2088', '#6a34aa', '#40186f'], ['#9a5ad6', '#cfa4f2', '#b67ee6'], '#e6b94c', 'star', 11),
 make('clear', ['#c9d6dc', '#dbe6ea', '#b4c5ce', '#e8f0f2'], ['#fbfdfd', '#e8f2f6'], '#e9c56a', 'clear', 13, 1.0),
 make('bless', ['#3a2a18', '#4b3820', '#2e2012'], ['#efdcb0', '#e2ac3e', '#f5cf78'], '#d2324a', 'bless', 15),
 make('back', ['#1c2438', '#27324e', '#151b2c'], ['#5f7fb4', '#2f4066', '#dcb45a'], '#dcb45a', 'back', 17, 1.1)]
sh = np.hstack([(i[..., :3] * (i[..., 3:] / 255.)).astype(np.uint8) for i in R]); cv2.imwrite('/tmp/cards.png', cv2.resize(sh, None, fx=.6, fy=.6, interpolation=cv2.INTER_AREA))
