"""Draws McLuhanTube's original TV logo. Run: python3 scripts/make-art.py"""
from pathlib import Path
SITE = Path(__file__).resolve().parent.parent / "site"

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
