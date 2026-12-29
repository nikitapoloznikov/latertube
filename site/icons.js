// 12x12 pixel icons. "#" takes the text colour; letters are palette colours.
const INK = { k: "#1e1008", w: "#fff0c0", r: "#c23a28", o: "#e06a1c", y: "#f0b030", b: "#9a5c30", u: "#33608c", s: "#a8a090", d: "#6a6258", "#": "currentColor" };
const blank = "............", bar = "############";
const ART = {
  close: [blank, ".##......##.", ".###....###.", "..###..###..", "...######...", "....####....", "....####....", "...######...", "..###..###..", ".###....###.", ".##......##.", blank],
  search: ["..####......", ".#....#.....", "#......#....", "#......#....", "#......#....", "#......#....", ".#....#.....", "..#####.....", ".......##...", "........##..", ".........##.", "..........##"],
  add: [blank, ".....##.....", ".....##.....", ".....##.....", ".....##.....", ".##########.", ".##########.", ".....##.....", ".....##.....", ".....##.....", ".....##.....", blank],
  theme: ["....yyyy....", "..yyyyuuuu..", ".yyyyyuuuuu.", ".yyyyyuuuuu.", "yyyyyyuuuuuu", "yyyyyyuuuuuu", "yyyyyyuuuuuu", "yyyyyyuuuuuu", ".yyyyyuuuuu.", ".yyyyyuuuuu.", "..yyyyuuuu..", "....yyyy...."],
  tv: ["...#....#...", "....#..#....", "bbbbbbbbbbbb", "bkkkkkkkkbyb", "bkuuuuuukbbb", "bkuwuuuukbyb", "bkuwwuuukbbb", "bkuwuuuukbbb", "bkuuuuuukbbb", "bkkkkkkkkbbb", "bbbbbbbbbbbb", ".bb......bb."],
  next: [blank, ".#.....#..##", ".##....##.##", ".###...#####", ".####..#####", ".###########", ".###########", ".####..#####", ".###...#####", ".##....##.##", ".#.....#..##", blank],
  full: ["####....####", "####....####", "##........##", "##........##", blank, blank, blank, blank, "##........##", "##........##", "####....####", "####....####"],
  home: [".....rr..dd.", "....rrrr.dd.", "...rrrrrrdd.", "..rrrrrrrr..", ".rrrrrrrrrr.", "rrrrrrrrrrrr", ".wwwwwwwwww.", ".wyywwwbbbw.", ".wyywwwbbbw.", ".wwwwwwbybw.", ".wwwwwwbbbw.", ".wwwwwwbbbw."],
  later: [".bbbbbbbbbb.", "..wwwwwwww..", "..wyyyyyyw..", "...wyyyyw...", "....wyyw....", ".....yy.....", ".....yy.....", "....wywww...", "...wwywww...", "..wwyyyyww..", "..wyyyyyyw..", ".bbbbbbbbbb."],
  like: [blank, ".rrr....rrr.", "rrrrr..rrrrr", "rwwrrrrrrrrr", "rwrrrrrrrrrr", "rrrrrrrrrrrr", ".rrrrrrrrrr.", "..rrrrrrrr..", "...rrrrrr...", "....rrrr....", ".....rr.....", blank],
  history: [".uuuuuuuuuu.", ".uyyyyyyyyu.", ".uyuuuuuuyu.", ".uyuyyyyuyu.", ".uyuuuuuuyu.", ".uyuuuuuuyu.", ".uyyyyyyyyu.", ".uuuuuuuuuu.", ".uwwwwwwwww.", ".uwwwwwwwww.", ".uuuuuuuuuu.", blank],
  settings: ["....####....", ".##.####.##.", ".##########.", "..########..", "#####..#####", "####....####", "####....####", "#####..#####", "..########..", ".##########.", ".##.####.##.", "....####...."],
  check: [blank, "..........##", ".........###", "........###.", ".......###..", "##....###...", "###..###....", ".######.....", "..####......", "...##.......", blank, blank],
  open: ["....########", "..........##", ".........###", "........#.##", ".......#..##", "......#...##", ".....#....##", "....#.....##", "...#......##", "..#.........", ".#..........", "#..........."],
  more: [blank, ".....##.....", ".....##.....", blank, blank, ".....##.....", ".....##.....", blank, blank, ".....##.....", ".....##.....", blank],
  trash: ["....####....", ".##########.", blank, "..########..", "..#.#..#.#..", "..#.#..#.#..", "..#.#..#.#..", "..#.#..#.#..", "..#.#..#.#..", "..#.#..#.#..", "..########..", blank],
};
const draw = (rows) => Object.entries(INK).map(([key, color]) => {
  const d = rows.flatMap((row, y) => [...row.matchAll(new RegExp(`${key}+`, "g"))].map((run) => `M${run.index} ${y}h${run[0].length}v1h-${run[0].length}z`)).join("");
  return d && `<path fill="${color}" d="${d}"/>`;
}).join("");
const cache = {};
export const icon = (name) => cache[name] ??= `<svg viewBox="0 0 12 12" shape-rendering="crispEdges" aria-hidden="true">${draw(ART[name])}</svg>`;
