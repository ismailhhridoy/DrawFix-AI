"""Cuts the five team photos from the posters: face centred, equal head size. Run from pitch-deck-v3/."""
from PIL import Image, ImageFilter
import numpy as np
K = 2.7  # poster is 1080 wide; the numbers below were read on a 400-wide copy
# name: (face centre x, hair top y, chin y)
P = {'ismail': (190, 78, 227), 'alhin': (214, 55, 197), 'montasin': (196, 60, 247), 'barkat': (201, 70, 188), 'arafat': (200, 73, 224)}
for n, (cx, top, chin) in P.items():
    im = Image.open(f'../public/team/{n}-poster.jpg').convert('RGB')
    a = np.array(im).astype(float)
    # Paint out the logo and the "Hackathon Team" pill with the background colour beside them.
    for x0, y0, x1, y1 in ((30, 24, 136, 48), (31, 72, 120, 96)):
        x0, y0, x1, y1 = (int(v * K) for v in (x0, y0, x1, y1))
        box = a[y0:y1, x0:x1]
        bright = box.max(axis=2) > 60
        if n == 'montasin' and y0 > 100: bright[:, int(88 * K):] = False
        m = Image.fromarray((bright * 255).astype('uint8')).filter(ImageFilter.MaxFilter(15))
        w = np.array(m)[..., None] / 255
        if y0 > 100: w[:, : int(88 * K)] = 1
        a[y0:y1, x0:x1] = box * (1 - w) + a[y0:y1, x0 - 6:x0 - 2].mean(axis=1, keepdims=True) * w
    im = Image.fromarray(a.astype('uint8'))
    h = (chin - top) / 0.56; w = h * 0.8; y = top - h * 0.1; x = cx - w / 2
    im.resize((640, 800), Image.LANCZOS, box=[v * K for v in (x, y, x + w, y + h)]).save(f'team/{n}-card.jpg', quality=92)
