// ステージ（練習場）。ルール側（sim.js）の buildLevel から呼ばれる。
// t: 1=当たりあり 0=空。mat: 1=土 2=石（絵のための材質。石は必ず当たりのある足場・壁にする）
(function (G) {
'use strict';
G.PixelLevel = function (T) {
  // ドット絵フィールド用の練習場。mat: 1=土 2=石（石は必ず当たりのある足場・壁）
  const W = 112, H = 30, GY = 22, UY = 12, t = new Uint8Array(W * H), mat = new Uint8Array(W * H), ents = [], signs = [], gates = [];
  const rect = (x, y, w, h, v, m) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (i >= 0 && j >= 0 && i < W && j < H) { t[j * W + i] = v; mat[j * W + i] = v === 1 ? (m || 1) : 0; } };
  const put = (type, col, row, extra) => ents.push(Object.assign({ type, x: col * T + 8, y: row * T }, extra));
  rect(0, GY, W, H - GY, 1, 1);             // ground
  rect(0, 12, 2, GY - 12, 1, 2);            // left ruin wall
  rect(26, GY, 6, 1, 0);                    // shallow pond: wade through
  rect(48, GY, 7, 5, 0);                    // pit: a dash jump clears it; or drop in and kick out
  rect(64, GY - 7, 9, 7, 1, 2);             // ruin tower: climbed by kicking up its face
  rect(86, 5, 2, 14, 1, 2);                 // shaft, left wall (a doorway is left open at the bottom)
  rect(91, UY, W - 91, H - UY, 1, 1);       // upper ground
  rect(91, UY, 3, GY - UY, 1, 2);           // its stone face is the shaft's right wall
  rect(W - 2, 2, 2, UY - 2, 1, 2);          // right end wall
  put('start', 5, GY);
  put('dummy', 11, GY); put('dummy', 15, GY);
  put('patrol', 38, GY, { x0: 34 * T, x1: 45 * T });
  put('check', 58, GY);
  put('patrol', 68, GY - 7, { x0: 65 * T, x1: 72 * T });
  put('patrol', 79, GY, { x0: 75 * T, x1: 84 * T });
  put('check', 96, UY);
  put('dummy', 100, UY);
  put('patrol', 105, UY, { x0: 102 * T, x1: 108 * T });
  put('goal', 400, -40);                    // no goal in this test: out of reach
  return { W, H, t, mat, ents, signs, gates, GY, UY };
};
})(typeof globalThis !== 'undefined' ? globalThis : this);
