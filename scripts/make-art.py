"""Draws McLuhanTube's original pixel art: the grass tile and the TV logo. Run: python3 scripts/make-art.py"""
import random, struct, zlib
from pathlib import Path
SITE = Path(__file__).resolve().parent.parent / "site"
rgb = lambda h: tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))

def png(name, w, h, pixel):
    raw = b"".join(b"\0" + bytes(c for x in range(w) for c in pixel(x, y)) for y in range(h))
    chunk = lambda t, d: struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d))
    (SITE / "art" / name).write_bytes(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0)) + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b""))

def grass(base, line, tuft):
    """One 64x32 isometric tile: flat colour, faint grid, a few tufts."""
    r = random.Random(3)
    tufts = {(r.randrange(64), r.randrange(32)) for _ in range(26)}
    def at(x, y):
        edge = abs(x - 31.5) / 2 + abs(y - 15.5)
        return line if 15.2 <= edge < 16.2 else tuft if (x, y) in tufts else base
    return at
png("grass.png", 64, 32, grass(rgb("56742c"), rgb("4c6826"), rgb("648436")))
png("grass-night.png", 64, 32, grass(rgb("26361c"), rgb("202e18"), rgb("2e4022")))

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
