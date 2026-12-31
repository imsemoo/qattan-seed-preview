"""Turn the approved stills into web images. Run from the project folder: python source/pack.py

Every still sits on its own slightly different blue. The page shows them side by side on one
table, so each picture's edges are pulled towards one shared vertical colour profile, and that
profile is saved for the page to paint the table between the seeds.
"""
import subprocess
import tempfile
from pathlib import Path
import numpy as np
from PIL import Image

STILLS = {"almond-closed": "08-closed", "almond-open": "03-open", "carob": "05-carob", "bean": "06-bean", "sunflower": "09-sunflower"}
OUT = Path("assets/seeds")
W, H = 2688, 1520

pictures = {name: np.asarray(Image.open(f"stills/{file}.png").convert("RGB").resize((W, H)), np.float32) for name, file in STILLS.items()}


def smooth(column, sigma):
    reach = sigma * 3
    weights = np.exp(-0.5 * (np.arange(-reach, reach + 1) / sigma) ** 2)
    padded = np.pad(column, ((reach, reach), (0, 0)), mode="edge")
    return np.stack([np.convolve(padded[:, c], weights / weights.sum(), mode="valid") for c in range(3)], axis=1)


def edge(picture, side):
    strip = picture[:, :24] if side == "left" else picture[:, -24:]
    return smooth(np.median(strip, axis=1), 22)


# The pods almost touch the frame, so the median over all edges ignores the ones a stem crosses.
shared = np.median([edge(p, s) for p in pictures.values() for s in ("left", "right")], axis=0)
shared = smooth(shared, 30)
x = np.linspace(0, 1, W)
near_left = np.clip(1 - x / 0.3, 0, 1)[None, :, None] ** 1.5
near_right = np.clip(1 - (1 - x) / 0.3, 0, 1)[None, :, None] ** 1.5

rng = np.random.default_rng(7)


def level(picture):
    background = np.clip(1 - np.abs(picture - shared[:, None]).max(axis=2, keepdims=True) / 60, 0, 1)
    for side, near in (("left", near_left), ("right", near_right)):
        picture = picture + (shared - edge(picture, side))[:, None] * near * background
    picture = picture + rng.uniform(-0.5, 0.5, picture.shape)
    return Image.fromarray(np.clip(picture, 0, 255).astype(np.uint8))


for name, picture in pictures.items():
    image = level(picture)
    image.save(OUT / f"{name}.webp", quality=84, method=6)
    image.resize((1792, 1013), Image.LANCZOS).save(OUT / f"{name}-small.webp", quality=80, method=6)

rows = np.linspace(0, H - 1, 64).astype(int)
Image.fromarray(np.clip(shared[rows], 0, 255).astype(np.uint8)[:, None]).save(OUT / "table.png")

# The opening film, as pictures the page can turn in either direction with the scroll.
# The film holds most poses for two frames; only the first of each pose is kept.
FILM = Path("assets/film")
FILM.mkdir(exist_ok=True)
for old in FILM.glob("*.webp"):
    old.unlink()
with tempfile.TemporaryDirectory() as folder:
    subprocess.run(["ffmpeg", "-v", "error", "-i", "video/01-open.mp4", "-vf", f"scale={W}:{H}:flags=lanczos", f"{folder}/%03d.png"], check=True)
    frames = sorted(Path(folder).glob("*.png"))
    thumb = lambda path: np.asarray(Image.open(path).convert("L").resize((672, 380)), np.float32)
    first = np.asarray(Image.open(frames[0]).convert("RGB"), np.float32)
    lift = (pictures["almond-closed"] - first).mean(axis=(0, 1))  # the film came back slightly darker than the stills
    last, count = thumb(frames[0]), 0
    for path in frames[1:]:
        small = thumb(path)
        if np.abs(small - last).mean() < 0.9:
            continue
        last, count = small, count + 1
        image = level(np.asarray(Image.open(path).convert("RGB"), np.float32) + lift)
        image.resize((1600, 905), Image.LANCZOS).save(FILM / f"{count:02d}.webp", quality=74, method=5)
        image.resize((1120, 633), Image.LANCZOS).save(FILM / f"{count:02d}-small.webp", quality=68, method=5)
print("film frames:", count)
