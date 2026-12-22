# Packs the baked light passes into the textures the game loads. usage: python pack.py render_dir
import cv2, numpy as np, json, sys, os
R = sys.argv[1]; O = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets/nave'); os.makedirs(O, exist_ok=True); M = {}
for v, size in (('portrait', (900, 1950)), ('landscape', (1920, 1080))):
    def g(p):
        f = f'{R}/{v}-{p}.png'
        if not os.path.exists(f): f = f'{R}/portrait-C.png'; print('missing', v, p)
        return cv2.resize(cv2.imread(f, -1)[..., :3].astype(np.float32) / 65535, size, interpolation=cv2.INTER_CUBIC).clip(0, 1)
    w = lambda n, i: cv2.imwrite(f'{O}/{v}-{n}.webp', (i.clip(0, 1) * 255 + np.random.rand(*i.shape) - .5).clip(0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 82])
    L, C = g('L').max(2), g('C').max(2); w('lights', np.dstack([L[:, ::-1], C, L])); w('moon', g('moon')); w('wax', g('candles'))
    j = json.load(open(f'{R}/{v}.json')); j['aspect'] = size[0] / size[1]; M[v] = j
json.dump(M, open(O + '/map.json', 'w'))
