"""Lift the seeds off their dark table, so they can lie on any colour: python source/cut.py

The seeds are warm, the table is blue, and a dark contact shadow parts each seed from the glow
it throws on the table. So: keep warm pixels, take the piece the seed's middle belongs to, fill it.
"""
from pathlib import Path
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = Path("assets/cuts")
W, H = 2688, 1520
CUTS = {  # still, a point inside the seed, how warm, how bright, where it touches the table (left, right, top, bottom), output widths
    "almond-closed": ("08-closed", (1700, 900), -4, 11, None, (1400, 160)),
    "almond-open": ("03-open", (1700, 600), 0, 24, (1200, 1950, 1290, 1350), (2100, 1000)),
    "carob": ("05-carob", (1000, 1230), 0, 17, (450, 1700, 1310, 1370), (2300, 1000)),
    "bean": ("06-bean", (2100, 1050), -4, 22, (800, 1750, 1295, 1350), (2300, 1000)),
    "sunflower": ("09-sunflower", (1200, 1000), 0, 24, (800, 1950, 1370, 1445), (2000, 1000, 240)),
}


def hull(mask):
    """The closed almond has no hollows, so a ragged edge in its own shadow can be drawn straight."""
    rows, columns = np.nonzero(np.asarray(mask) > 127)
    points = sorted({(int(x), int(y)) for y in np.unique(rows) for x in (columns[rows == y].min(), columns[rows == y].max())})
    half = lambda path: [path[0]] + _turn(path)
    outline = half(points)[:-1] + half(points[::-1])[:-1]
    shape = Image.new("L", mask.size)
    ImageDraw.Draw(shape).polygon(outline, fill=255)
    return shape


def _turn(path):
    kept = []
    for x, y in path:
        while len(kept) > 1 and (kept[-1][0] - kept[-2][0]) * (y - kept[-2][1]) - (kept[-1][1] - kept[-2][1]) * (x - kept[-2][0]) <= 0:
            kept.pop()
        kept.append((x, y))
    return kept[1:]


def cut(still, inside, warm, bright, touch):
    picture = Image.open(f"stills/{still}.png").convert("RGB")
    soft = np.asarray(picture.filter(ImageFilter.GaussianBlur(1.6)), np.float32)
    keep = (soft[..., 0] - soft[..., 2] > warm) & (soft.max(axis=2) > bright)
    if touch:  # follow the darkest line of the contact shadow
        left, right, top, bottom = touch
        darkest = soft[top:bottom, left:right].max(axis=2).argmin(axis=0) + top
        darkest = np.array([np.median(darkest[max(0, i - 40):i + 41]) for i in range(len(darkest))])
        keep[:, left:right] &= np.arange(H)[:, None] < darkest
    small = Image.fromarray((keep * 255).astype(np.uint8)).resize((W // 2, H // 2), Image.BOX).point(lambda v: 255 if v > 127 else 0)
    small = small.filter(ImageFilter.MedianFilter(5))
    small = small.filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.MinFilter(5))
    ImageDraw.floodfill(small, (inside[0] // 2, inside[1] // 2), 128)
    piece = small.point(lambda v: 255 if v == 128 else 0)
    ImageDraw.floodfill(piece, (0, 0), 64)  # whatever the outside cannot reach is a hole
    body = piece.point(lambda v: 0 if v == 64 else 255).filter(ImageFilter.MedianFilter(7))
    if not touch:
        body = hull(body)
    body = body.resize((W, H), Image.BICUBIC)
    # One step in from the edge, where the blue of the table still mixes with the seed
    alpha = body.filter(ImageFilter.MinFilter(5)).filter(ImageFilter.GaussianBlur(1.3))
    picture.putalpha(alpha)
    return picture.crop(alpha.point(lambda v: 255 if v > 8 else 0).getbbox())


for name, (still, inside, warm, bright, touch, widths) in CUTS.items():
    if sys.argv[1:] and name not in sys.argv[1:]:
        continue
    seed = cut(still, inside, warm, bright, touch)
    print(name, seed.size)
    for width in widths:
        image = seed.resize((width, round(seed.height * width / seed.width)), Image.LANCZOS)
        image.save(OUT / f"{name}-{width}.webp", quality=84, method=5)
