"""Draws McLuhanTube's original pixel art: tiling textures and the TV logo. Run: python3 scripts/make-art.py"""
import math, random, struct, zlib
from pathlib import Path
SITE = Path(__file__).resolve().parent.parent / "site"
rgb = lambda h: tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))

def png(name, w, h, pixel):
    raw = b"".join(b"\0" + bytes(c for x in range(w) for c in pixel(x, y)) for y in range(h))
    chunk = lambda t, d: struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d))
    (SITE / "art" / name).write_bytes(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0)) + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b""))

BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]
def dithered(colors, size, seed):
    """Seamless blotches, ordered-dithered down to a few colours like a VGA background."""
    r = random.Random(seed)
    waves = [(r.randint(-3, 3), r.randint(-3, 3), r.random() * 6.28) for _ in range(9)]
    def at(x, y):
        n = sum(math.sin(6.283 * (a * x + b * y) / size + p) for a, b, p in waves) / 9 + .5
        level = max(0, min(.999, n)) * (len(colors) - 1) + BAYER[y % 4][x % 4] / 16 - .5
        return colors[max(0, min(len(colors) - 1, round(level)))]
    return at
png("parchment.png", 128, 128, dithered([rgb(c) for c in ("cfb27c", "d8bd88", "dfc794")], 128, 4))
png("night.png", 128, 128, dithered([rgb(c) for c in ("1d1311", "231714", "2a1c17")], 128, 4))

WOOD = [rgb(c) for c in ("2c170c", "54301a", "643a1f", "744626", "85532f")]
r = random.Random(11)
grain = {(p, row): [r.random() for _ in range(3)] for p in range(4) for row in range(16)}
joints = [20, 84, 52, 112]
def wood(x, y):
    plank, row = y // 16, y % 16
    if row == 15 or x == joints[plank]: return WOOD[0]
    if row == 0 or x == (joints[plank] + 1) % 128: return WOOD[4]
    a, b, c = grain[plank, row]
    wave = math.sin(6.283 * (x / 128 * (1 + int(b * 2)) + a)) + .6 * math.sin(6.283 * (x / 128 * 3 + c))
    return WOOD[2 + (wave > .75) - (wave < -.7)]
png("wood.png", 128, 64, wood)

TV = """....k......k....
.....k....k.....
......k..k......
kkkkkkkkkkkkkkkk
kbbbbbbbbbbbbbbk
kbkkkkkkkkkkbbbk
kbkttttttttkbybk
kbkttwwttttkbbbk
kbkttwwwwttkbybk
kbkttwwwwttkbbbk
kbkttwwttttkbkbk
kbkttttttttkbkbk
kbkkkkkkkkkkbbbk
kbbbbbbbbbbbbbbk
kkkkkkkkkkkkkkkk
..kk........kk..""".split("\n")
INK = {"k": "#1e1008", "b": "#b06a34", "t": "#2c6e6a", "w": "#fff0c0", "y": "#f4b83c"}
rects = "".join(f'<path fill="{color}" d="' + "".join(f"M{x} {y}h1v1h-1z" for y, line in enumerate(TV) for x, c in enumerate(line) if c == key) + '"/>' for key, color in INK.items())
(SITE / "icon.svg").write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges">{rects}</svg>\n')
