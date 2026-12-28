// The den: a small pixel scene for the sidebar. The window follows the theme; the fire and the cat move.
const W = 104, H = 70;
export function createDen() {
  const canvas = document.createElement("canvas");
  Object.assign(canvas, { width: W, height: H, className: "den" });
  canvas.setAttribute("aria-hidden", "true");
  const g = canvas.getContext("2d");
  const box = (color, x, y, w = 1, h = 1) => { g.fillStyle = color; g.fillRect(x, y, w, h); };
  function paint(tick) {
    const night = document.documentElement.dataset.theme === "dark", flick = [0, 2, 1, 3, 1, 2][tick % 6];
    // wall, skirting, floor
    box(night ? "#4a2c22" : "#a8683c", 0, 0, W, 52);
    for (let x = 0; x < W; x += 8) box(night ? "#432720" : "#9e6036", x, 0, 4, 52);
    box(night ? "#2c1710" : "#6c3c20", 0, 49, W, 3);
    box(night ? "#5a341e" : "#8a5430", 0, 52, W, 18);
    for (let y = 56; y < H; y += 5) box(night ? "#472816" : "#744424", 0, y, W, 1);
    // window
    box("#2c170c", 5, 7, 28, 25); box("#c08a4c", 6, 8, 26, 23); box(night ? "#16264a" : "#8cc4d8", 8, 10, 22, 19);
    if (night) {
      box("#f4e8b8", 23, 12, 4, 4); box("#16264a", 22, 12, 2, 2);
      for (const [x, y, n] of [[11, 13, 0], [17, 11, 2], [14, 18, 4], [20, 19, 1]]) box((tick + n) % 7 ? "#d8d8f0" : "#5870a0", x, y);
      box("#0e2030", 8, 24, 22, 5); box("#0e2030", 12, 22, 9, 2); box("#f0b030", 15, 25, 2, 2);
    } else {
      box("#fff0b0", 23, 12, 4, 4); box("#ffffff", 10 + (tick >> 3) % 9, 14, 6, 2); box("#ffffff", 12 + (tick >> 3) % 9, 13, 3, 1);
      box("#5c9448", 8, 24, 22, 5); box("#74ac58", 12, 22, 9, 2);
    }
    box("#c08a4c", 18, 10, 2, 19); box("#c08a4c", 8, 19, 22, 1); box("#7c4a28", 4, 31, 30, 2);
    box("#a83428", 3, 6, 5, 24); box("#c84a38", 4, 6, 1, 24); box("#a83428", 30, 6, 5, 24); box("#c84a38", 31, 6, 1, 24); box("#f0b030", 2, 5, 34, 1);
    // bookshelf
    box("#2c170c", 76, 5, 25, 45); box("#6c3c20", 77, 6, 23, 43);
    const spines = ["#c23a28", "#33608c", "#f0b030", "#4c7c48", "#e8d8a8", "#7c4470", "#e06a1c"];
    for (let s = 0; s < 4; s++) {
      box("#34190c", 78, 7 + s * 11, 21, 9);
      for (let b = 0; b < 9; b++) if ((s * 5 + b * 3) % 11 !== 4) { const h = 6 + (s + b * 2) % 3; box(spines[(s * 3 + b * 2) % 7], 79 + b * 2, 16 + s * 11 - h, 2, h); box("#00000040", 80 + b * 2, 16 + s * 11 - h, 1, h); }
    }
    // fireplace
    box("#3c3430", 39, 20, 33, 32); box("#8c8478", 40, 21, 31, 31);
    for (let y = 24; y < 52; y += 4) { box("#6a6258", 40, y, 31, 1); for (let x = 42 + (y % 8 ? 0 : 4); x < 71; x += 8) box("#6a6258", x, y - 3, 1, 3); }
    box("#2c170c", 36, 17, 39, 5); box("#a4683a", 37, 18, 37, 2);
    box("#180c08", 45, 30, 21, 22);
    // mantel: clock, candle
    box("#f0b030", 53, 11, 6, 6); box("#fff0c0", 54, 12, 4, 4); box("#1e1008", 56, 12, 1, 3);
    box("#fff0c0", 42, 13, 2, 4); box(tick % 4 ? "#f0b030" : "#e06a1c", 42, 11, 1, 2);
    // fire
    const columns = [3, 6, 9, 12, 10, 13, 9, 7, 4];
    columns.forEach((height, i) => {
      const h = Math.max(2, height + [0, 2, 1, 3, 1, 2][(tick + i * 2) % 6] - 2), x = 46 + i * 2;
      box("#c23a28", x, 48 - h, 2, h); box("#e86c1c", x, 48 - (h * .7 | 0), 2, h * .7 | 0); box("#fcc840", x, 48 - (h * .38 | 0), 2, h * .38 | 0);
    });
    box("#6c3c20", 47, 48, 17, 2); box("#34190c", 49, 50, 13, 2);
    // glow on the floor
    box(`rgba(250,150,50,${(night ? .2 : .1) + flick * .03})`, 41, 52, 29, 6); box(`rgba(250,150,50,${(night ? .12 : .05) + flick * .02})`, 34, 52, 43, 11);
    // rug and cat
    box("#842c24", 34, 60, 44, 8); box("#c89040", 36, 61, 40, 1); box("#c89040", 36, 66, 40, 1);
    const breath = tick % 12 < 6 ? 0 : 1;
    box("#34302e", 48, 57 - breath, 14, 7 + breath); box("#34302e", 50, 56 - breath, 10, 1); box("#34302e", 44, 58, 7, 6);
    box("#34302e", 44, 56, 2, 2); box("#34302e", 49, 56, 2, 2); box("#fff0c0", 45, 61); box("#fff0c0", 48, 61); box("#d88478", 46, 62, 2, 1);
    box("#4c4642", 52, 58 - breath, 2, 4); box("#4c4642", 56, 58 - breath, 2, 4);
    const tail = tick % 24 > 20 ? 1 : 0; box("#34302e", 61, 62, 4, 2); box("#34302e", 64, 60 - tail, 2, 3 + tail);
    // little TV
    box("#1e1008", 8, 39, 20, 15); box("#b06a34", 9, 40, 18, 13); box("#1e1008", 10, 41, 12, 11);
    box(tick % 9 ? "#3c8c84" : "#58a89c", 11, 42, 10, 9); box("#fff0c0", 14, 44, 2, 5); box("#fff0c0", 16, 45, 1, 3); box("#fff0c0", 17, 46);
    box("#f0b030", 24, 42, 2, 2); box("#f0b030", 24, 46, 2, 2); box("#1e1008", 14, 35, 1, 4); box("#1e1008", 20, 34, 1, 5); box("#1e1008", 10, 54, 3, 2); box("#1e1008", 23, 54, 3, 2);
  }
  let tick = 0;
  paint(tick);
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  setInterval(() => { if (document.hidden || still.matches || !canvas.offsetParent) return; paint(++tick); }, 180);
  return { canvas, repaint: () => paint(tick) };
}
