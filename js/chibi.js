/* ============================================================
   pixel-field — 大きい頭身のキャラ（全身 約50px・頭 21px・およそ2.4頭身）
   - 顔を出す絵柄の見比べ用。32px 版の骨組み（sim.js の状態）は使わない。待機と歩きだけ
   - 頭は文字の表（1文字＝1ドット）で持つ。体・腕・脚は式で置く
   - 1人ぶんを小さな板に描いてから、外側に色つきの輪郭を1px足し、画面へ写す
   - game.js から PixelChibi(api) で呼ぶ。色の番号（P）と put などは game.js のものを借りる
   ============================================================ */
(function () {
'use strict';
const SW = 56, SH = 62, OX = 26, FY = 58;      // 板の大きさ、体の中心の列、足の裏の行（右向きで描く）
const HEADH = 21, HY0 = FY - 49;               // 頭の表の高さ、頭のてっぺんの行

// ---- 頭の表（右向き。23列） ----
// オペレーターの頭は、立ち絵（銀のボブ、流した前髪、紫のつり目、片耳のヘッドセットと口元へ伸びるマイク）に合わせたもの
// 表の中の目は置き場所の目印。実際の目は、下の「目の型」で描き直す
// L H h d：髪の明→暗　S s：肌と影　b：頬の赤み　K：まつ毛　I i j：瞳の暗→明　W：瞳の光　m：口　k：ヘッドセット　c：水色の灯り　R r：髪留め
const HEAD_HERO = [
  '.........LLLLL.........',
  '......LLLLLLLLLL.......',
  '....HLLLLLLLLLLLLH.....',
  '...HHLLLLLLLLLLLLLHH...',
  '..HHHLLLLHHHHLLLLLHHH..',
  '.hHHHHHHHHHHHHHHHHHHHH.',
  '.hHHHLLLLLHHHHLLLLHHHH.',
  'hhHHHHLLLHHHHHHLLHHHHHH',
  'hhHHHHHHHHHHHHHHHHHHHHH',
  'hhhHHHHHdHHHHHHdHHHHHHH',
  'hhhHHHHdHHHHHHdHHHHHdHH',
  'dhhHHHdsHHHHHdsSHHHdsHH',
  'dhhHHdsSsHHHdsSSsHdsSHH',
  'dhhHdSSKKKSSSSKKKSSSdHH',
  'dhhHdSSWIISSSSWIISSSdHH',
  '.hhHdSSIijSSSSIijSSSdHH',
  '.hhHdsbbSSSSSSSSSbbsdHh',
  '.hhHdSSSSSSSmmSSSSSSdHh',
  '.hhHHdsSSSSSSSSSSSsdHHh',
  '..hhHHdssSSSSSSSssdHHh.',
  '...hhH..sssssssss.Hhh..',
  '....h.............h....'];
const HEAD_OP = [
  '..........HHHH.........',
  '.......HHHLLLLHHH......',
  '.....HHLLLLLLLLLHHH....',
  '....HHLLLLLLLLhLLLHH...',
  '...HHLLLLHHHhhHLLLLHH..',
  '..HHHHHHHHhhHHHHHLLLHH.',
  '.hHHHHHHhhHHHHHHHHHHHH.',
  '.hHHHHhhHHHHHHHHHHHHHHH',
  'hhHHhhHHHHHHHHHHHHHHHHH',
  'hhhhHHHHHHHHHHHdHHHHHHH',
  'hhHHHHdHHHHHHHsSHHHHHHH',
  'hhhHHdHHHHHHHssSSHHHdHH',
  'hhHHdsKsssHHdsssSKsdHHH',
  'hhkkkSSKKKSSSSKKKSSdHHH',
  'hhkckSSWIISSSSWIISSdHHH',
  'hhkkkSSIijSSSSIijSSdHHH',
  'hhHHdgbbSSSSSSSSSbbdHHh',
  'hhHHdsgSSSSSmmSSSSsdHHh',
  'hhHHHdskSSSSSSSSSsdHHh.',
  'hhHHHHdssSSSSSSSssdHh..',
  'hhHHHHd.sssssssss.dh...',
  'hhHHHd.................',
  '.hhhd..................'];
for (const m of [HEAD_HERO, HEAD_OP]) for (const r of m) if (r.length !== 23) throw new Error('chibi: 頭の表の幅が違う ' + r);

window.PixelChibi = function (api) {
  const P = api.P;
  const buf = new Uint8Array(SW * SH);
  const set = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < SW && y < SH) buf[y * SW + x] = c; };
  const get = (x, y) => (x >= 0 && y >= 0 && x < SW && y < SH) ? buf[y * SW + x] : 0;
  const rect = (x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) set(x + i, y + j, c); };
  // 腕や脚：(x0,y0)→(x1,y1) を幅 w で置く。左端を影、右端を明るい色に（w>=3 のとき）
  function limb(x0, y0, x1, y1, w, c, cs, cl, c2, cut, c2s, c2l) {
    const n = Math.max(1, Math.round(Math.max(Math.abs(y1 - y0), Math.abs(x1 - x0)))), vert = Math.abs(y1 - y0) >= Math.abs(x1 - x0);
    for (let i = 0; i <= n; i++) {
      const u = i / n, x = Math.round(x0 + (x1 - x0) * u), y = Math.round(y0 + (y1 - y0) * u), late = c2 && u >= cut;
      for (let d = 0; d < w; d++) {
        let col = late ? c2 : c; if (d === 0 && w >= 2) col = late ? (c2s || c2) : (cs || c); if (d === w - 1 && w >= 3) col = late ? (c2l || c2) : (cl || c);
        if (vert) set(x - (w >> 1) + d, y, col); else set(x, y - (w >> 1) + (w - 1 - d), col);
      }
    }
  }
  function stamp(map, x, y, leg, sw) { for (let j = 0; j < map.length; j++) { const r = map[j]; for (let i = 0; i < r.length; i++) { const ch = r[i]; if (ch !== '.') set(x + i + (sw && i >= sw[0] && j >= sw[1] ? sw[2] : 0), y + j, leg[ch]); } } }      // sw=[列,行,ずらす量]：その列・行より先（毛先）だけ横へずらす
  // 輪郭：空いている画素のうち、絵に接している所へ、接した色に合わせた暗い色を置く（黒1色にしない）
  const OUT = new Uint8Array(256).fill(P.INK);
  for (const k of ['HR0', 'HR1', 'HR2', 'HRD']) OUT[P[k]] = P.HRO;
  for (const k of ['SK0', 'SK1', 'BLS']) OUT[P[k]] = P.SKO;
  for (const k of ['CK0', 'CK1', 'CK2']) OUT[P[k]] = P.CKO;
  for (const k of ['SC1', 'SC2', 'LTH', 'BK2']) OUT[P[k]] = P.BK0;
  const tmp = new Uint8Array(SW * SH);
  function outline() {
    tmp.set(buf);
    for (let y = 1; y < SH - 1; y++) for (let x = 1; x < SW - 1; x++) {
      const k = y * SW + x; if (tmp[k]) continue;
      const n = tmp[k + SW] || tmp[k - SW] || tmp[k - 1] || tmp[k + 1]; if (!n) continue;
      if (y > FY) continue;                        // 足の裏の下には置かない（地面に線が出るため）
      buf[k] = OUT[n];
    }
  }

  // 胸：0 片側だけ（最初の版。体の前側に1つの形）　1 両胸（左右に1つずつ。手前はばね、奥は少し遅いばね）　2 揺れなし（形は両胸）
  const CHEST = ['片側だけ（前の版）', '両胸', 'オフ'];
  // 形は [手前（明るい側）, 奥]。数字は白の3段。大きさ 0 標準（横4px） 1 大きめ（横5px。体の幅から手前へ2pxはみ出す）
  const BUST = ['標準', '大きめ'];
  const BR = { op: [[['.22.', '2222', '1221', '0110', '.00.'], ['.11.', '1221', '1111', '0110', '.00.']], [['.222.', '22222', '22222', '12221', '01110', '.000.'], ['.111.', '12221', '11211', '11111', '01110', '.000.']]],
    hero: [[['.22.', '2222', '1221', '.00.'], ['.11.', '1221', '1111', '.00.']], [['.222.', '22222', '12221', '01110', '.000.'], ['.111.', '12221', '11111', '01110', '.000.']]] };
  function breast(pat, x, y) { const C3 = [P.CK0, P.CK1, P.CK2]; for (let j = 0; j < pat.length; j++) for (let i = 0; i < pat[j].length; i++) if (pat[j][i] !== '.') set(x + i, y + j, C3[+pat[j][i]]); }
  const list = [];
  function make(kind, x, y, face) {
    const c = { kind, x, y, eye: kind === 'hero' ? 'tare' : 'tsuri', face: face || 1, walk: 0, phase: 0, t: (Math.random() * 200) | 0, blink: 0, nextBlink: 60 + ((Math.random() * 150) | 0), bob: 0, expr: 0, exprNow: 0, cy: 0, cv: 0, oy: 0, cy2: 0, cv2: 0, oy2: 0, chest: 1, bust: 0,
      pony: api.mkChain(8, 2.5), label: '' };
    list.push(c); return c;
  }
  const LEG_HERO = { L: P.HR2, H: P.HR1, h: P.HR0, d: P.HRD, S: P.SK1, s: P.SK0, b: P.BLS, K: P.INK, I: P.IB0, i: P.IB1, j: P.IB2, W: P.CK2, m: P.MTH, R: P.SC1, r: P.SC2, k: P.INK, c: P.BL2, g: P.CKO };
  const LEG_OP = Object.assign({}, LEG_HERO, { I: P.IV0, i: P.IV1, j: P.IV2 });

  // 1コマ進める：歩きの位相、呼吸、まばたき、髪の尾、胸のばね
  function step(c, t, wind) {
    c.t++;
    if (c.walk) c.phase += 0.21; else c.phase = 0;
    const breathe = Math.sin(c.t * 0.045) > 0.25 ? 1 : 0;
    c.bob = c.walk ? (Math.abs(Math.cos(c.phase)) > 0.82 ? 1 : 0) : breathe;        // 歩き：足が開ききった所で1px沈む　待機：呼吸で1px
    if (c.blink > 0) c.blink--; else if (--c.nextBlink <= 0) { c.blink = 7; c.nextBlink = 120 + ((Math.random() * 160) | 0); if (Math.random() < 0.22) c.nextBlink = 14; }   // ときどき2回続けて
    { const g = (c.t + (c.kind === 'op' ? 0 : 260)) % 900; c.exprNow = c.expr ? c.expr - 1 : g > 250 && g < 370 ? 1 : g > 560 && g < 700 ? 2 : g > 800 && g < 860 ? 3 : 0; }      // 自動のときは、ときどき横目・微笑み・にっこり
    const goal = c.bob; c.cv = (c.cv + (goal - c.cy) * 0.12) * 0.84; c.cy += c.cv; c.oy = Math.max(-1, Math.min(1, Math.round((c.cy - goal) * 1.6)));
    c.cv2 = (c.cv2 + (goal - c.cy2) * 0.085) * 0.87; c.cy2 += c.cv2; c.oy2 = Math.max(-1, Math.min(1, Math.round((c.cy2 - goal) * 1.6)));      // 奥の胸：少し遅れて揺れる
    if (c.chest === 2) c.oy = c.oy2 = 0;
    if (c.kind === 'hero') { const ax = c.x + c.face * (-12), ay = c.y - 1 - (FY - (HY0 + 5 + c.bob));
      api.simChain(c.pony, ax, ay, 0.26, -c.face * (0.03 + c.walk * 0.05) + wind * 0.04 + Math.sin(c.t * 0.11) * 0.02, c.y - 2); }
  }

  // ---- 目の型 ----
  // この頭身（頭21px・顔は縦8行ほど）の基準は、瞳が横3×縦2px の3種：つり目・たれ目・半目。瞳は共通で、まつ毛の外側の端 1〜2px だけで性格を分ける
  // （外の端を1px上げる＝つり目、1px下げる＝たれ目、線を外へ1px伸ばして光を下の段へ＝半目）。瞳3段の big は、幼いキャラ・丸い目が要る役のための例外枠
  // [横, 行, 色]。横は瞳の左端から数える（左目の形で書く。まつ毛 K と白目 w だけ、右目では左右を返す）。行は頭の表の行。光（W）は両目とも同じ側
  const K = 'K', I = 'I', i_ = 'i', j_ = 'j', w_ = 'w', W_ = 'W';
  const lash = [[0, 13, K], [1, 13, K], [2, 13, K]], iris2 = [[0, 14, W_], [1, 14, I], [2, 14, I], [0, 15, I], [1, 15, i_], [2, 15, j_]];
  const EYE = {
    tsuri: { name: 'つり目', base: true, rows: 2, px: [[-1, 12, K], ...lash, ...iris2] },
    tare: { name: 'たれ目', base: true, rows: 2, px: [...lash, [-1, 14, K], ...iris2] },
    han: { name: '半目', base: true, rows: 2, px: [[-1, 13, K], ...lash, [0, 14, I], [1, 14, I], [2, 14, I], [0, 15, j_], [1, 15, W_], [2, 15, j_]] },
    big: { name: '瞳を大きく', rows: 3, px: [[-1, 12, K], ...lash, [0, 14, W_], [1, 14, I], [2, 14, I], [0, 15, I], [1, 15, i_], [2, 15, I], [0, 16, j_], [1, 16, j_], [2, 16, i_]] },
    // 以下は見比べで外した形（compare/chibi-eyes.html に記録として残す）
    white: { name: '白目あり', rows: 2, px: [[-1, 12, K], [-1, 13, K], ...lash, [-1, 14, w_], [0, 14, W_], [1, 14, I], [2, 14, w_], [0, 15, i_], [1, 15, j_]] },
    round: { name: '丸い目', rows: 3, px: [...lash, [-1, 14, K], [3, 14, K], [0, 14, W_], [1, 14, I], [2, 14, I], [0, 15, I], [1, 15, i_], [2, 15, I], [0, 16, j_], [1, 16, j_], [2, 16, j_]] } };
  const EYE_BASE = ['tsuri', 'tare', 'han'];
  const EYELIST = [['tsuri', 'A つり目（基準）'], ['big', 'B 瞳を大きく（例外枠）'], ['white', 'C 白目あり'], ['tare', 'D たれ目（基準）'], ['round', 'E 丸い目'], ['han', 'F 半目（基準）']];
  const isHair = v => v === P.HR0 || v === P.HR1 || v === P.HR2 || v === P.HRD;
  function clearEye(hx, hy, ex, rows) {          // 目のまわりを肌に戻す（髪は残す。前髪の下の行は影色）
    for (let dy = 12; dy <= 15; dy++) for (let dx = -1; dx <= 3; dx++) { const x = hx + ex + dx, y = hy + dy; if (!isHair(get(x, y))) set(x, y, dy === 12 ? P.SK0 : P.SK1); }
    if (rows > 2) for (let dx = 0; dx <= 2; dx++) set(hx + ex + dx, hy + 16, P.SK1);
  }
  function eyeVar(c, hx, hy, lx, rx, leg) {
    const v = EYE[c.eye] || EYE.tsuri;
    for (const ex of [lx, rx]) { clearEye(hx, hy, ex, v.rows);
      for (const q of v.px) { const mir = ex === rx && (q[2] === K || q[2] === w_); set(hx + ex + (mir ? 2 - q[0] : q[0]), hy + q[1], q[2] === w_ ? P.CK2 : leg[q[2]]); } }
    return v.rows;
  }

  // 表情：0 通常　1 横目　2 微笑み　3 にっこり。まばたきは別に重ねる。rows=瞳の行数、my=口の行、I/i=瞳の色
  const EXPR = ['自動', '通常', '横目', '微笑み', 'にっこり'];
  function face(c, hx, hy, lx, rx, rows, my, I) {
    const e = c.exprNow | 0, shut = c.blink > 0 || e === 3;
    if (e === 1) for (const ex of [lx, rx]) { for (let r = 0; r < rows; r++) set(hx + ex, hy + 14 + r, P.CK2); set(hx + ex + 1, hy + 14, P.CK2); set(hx + ex + 2, hy + 14, I); if (rows > 2) set(hx + ex + 1, hy + 15, I); }
    if (shut) for (const ex of [lx, rx]) { clearEye(hx, hy, ex, rows);
      if (e === 3) { set(hx + ex, hy + 15, P.INK); set(hx + ex + 1, hy + 14, P.INK); set(hx + ex + 2, hy + 15, P.INK); }      // にっこり：山なりの線
      else { for (let i = 0; i < 3; i++) set(hx + ex + i, hy + 15, P.INK); } }
    if (e >= 2) { set(hx + 12, hy + my, P.SK1); set(hx + 13, hy + my, P.SK1); set(hx + 11, hy + my, P.MTH); set(hx + 12, hy + my + 1, P.MTH); set(hx + 13, hy + my + 1, P.MTH); set(hx + 14, hy + my, P.MTH);
      if (e === 3) for (const [x, y] of [[6, my - 1], [7, my - 1], [17, my - 1], [18, my - 1]]) set(hx + x, hy + y, P.BLS); }
  }

  function composeHero(c) {
    const b = c.bob, th = c.phase, w = c.walk, HY = HY0 + b, TY = HY + HEADH, hx = OX - 11;
    const sw = w ? Math.sin(th) : 0, f1x = sw * 4, f2x = -sw * 4, f1l = w ? Math.max(0, Math.cos(th)) * 2 : 0, f2l = w ? Math.max(0, -Math.cos(th)) * 2 : 0;
    // 髪の尾（世界の座標の紐を、板の座標に直して置く）
    { const q = c.pony.p, L = p => [OX + (p.x - c.x) * c.face, FY - (c.y - 1 - p.y)];
      for (let i = 1; i < c.pony.n; i++) { const a = L(q[i - 1]), d = L(q[i]), wd = i < 5 ? 4 : i < 7 ? 3 : 2;
        limb(a[0], a[1], d[0], d[1], wd, P.HR1, P.HR0, i < 5 ? P.HR2 : P.HR1); }
      rect(OX - 13, HY + 3, 3, 4, P.HR1); set(OX - 13, HY + 6, P.HR0); set(OX - 12, HY + 3, P.HR2); }      // 尾の付け根のふくらみ
    // 奥の腕（体の向こう側）
    limb(OX + 4, TY + 1, OX + 4 - sw * 2, TY + 9, 3, P.CK0, P.CK0, P.CK1, P.NV0, 0.6, P.NV0, P.NV1); rect(OX + 3 - Math.round(sw * 2), TY + 10, 3, 2, P.SK0);
    // 奥の脚
    limb(OX - 2, TY + 11, OX - 2 + f2x, FY - 3 - f2l, 3, P.NV0, P.NV0, P.NV1, P.CK0, 0.5, P.CK0, P.CK1);
    { const fx = Math.round(OX - 2 + f2x), fy = Math.round(FY - f2l); rect(fx - 1, fy - 2, 4, 3, P.CK0); set(fx + 3, fy, P.CK0); set(fx + 3, fy - 1, P.CK0); }
    // 胴：短い白の上着、下は紺のスーツ
    for (let y = 0; y < 13; y++) { const top = y < 6, x0 = OX - (y < 6 ? 4 : y < 9 ? 3 : 4), x1 = OX + (y < 6 ? 4 : y < 9 ? 3 : 4);
      for (let x = x0; x <= x1; x++) { let col = top ? P.CK1 : P.NV1; if (x === x0) col = top ? P.CK0 : P.NV0; if (x >= x1 - 1) col = top ? P.CK2 : P.NV2; if (y === 6) col = P.INK; set(x, TY + y, col); } }
    set(OX, TY, P.SK0); set(OX + 1, TY, P.SK0); set(OX + 1, TY + 1, P.NV1);          // 首もとと襟
    if (c.chest) { const g = c.bust | 0, B = BR.hero[g]; breast(B[1], OX - 3 - g, TY + 2 - g + c.oy2); breast(B[0], OX + 1, TY + 2 - g + c.oy); if (!g) { set(OX + 5, TY + 3 + c.oy, P.CK2); set(OX + 5, TY + 4 + c.oy, P.CK1); } for (let x = OX - 3; x <= OX + 3; x++) set(x, TY + 6, P.INK); }      // 下がったときに帯へ重なる分は、帯を上から引き直して切る
    else { const oy = c.oy; for (const q of [[3, 2, P.CK2], [4, 2, P.CK2], [5, 2, P.CK2], [3, 3, P.CK2], [4, 3, P.CK2], [5, 3, P.CK2], [6, 3, P.CK2], [3, 4, P.CK1], [4, 4, P.CK2], [5, 4, P.CK2], [6, 4, P.CK1], [3, 5, P.CK0], [4, 5, P.CK0], [5, 5, P.CK0]]) set(OX + q[0], TY + q[1] + oy, q[2]); }
    // 手前の脚（腿に水色の線）と靴
    limb(OX + 2, TY + 11, OX + 2 + f1x, FY - 3 - f1l, 3, P.NV1, P.NV0, P.NV2, P.CK1, 0.5, P.CK0, P.CK2);
    limb(OX + 2, TY + 12, OX + 2 + f1x * 0.45, TY + 12 + (FY - 3 - f1l - TY - 12) * 0.42, 1, P.BL2);
    { const fx = Math.round(OX + 2 + f1x), fy = Math.round(FY - f1l); rect(fx - 1, fy - 2, 4, 3, P.CK1); set(fx + 3, fy, P.CK2); set(fx + 3, fy - 1, P.CK2); for (let i = -1; i <= 2; i++) set(fx + i, fy - 2, P.CK2); set(fx - 1, fy, P.CK0); }
    // 頭
    stamp(HEAD_HERO, hx, HY, LEG_HERO); face(c, hx, HY, 7, 14, eyeVar(c, hx, HY, 7, 14, LEG_HERO), 17, P.IB0);
    set(hx + 10, HY - 1, P.HR2); set(hx + 11, HY - 2, P.HR2); set(hx + 12, HY - 2, P.HR1);        // 頭のてっぺんの跳ねた毛
    rect(hx + 2, HY + 5, 2, 3, P.SC1); set(hx + 3, HY + 5, P.SC2);                                    // 髪留め
    // 手前の腕（上腕に赤い腕章、手は紺の手袋から先だけ肌）
    { const ax = OX - 5, hxx = ax + sw * 2.4; limb(ax, TY + 1, hxx, TY + 9, 3, P.CK1, P.CK0, P.CK2, P.NV1, 0.62, P.NV0, P.NV2);
      const u = 0.36; for (let d = -1; d <= 1; d++) { set(Math.round(ax + (hxx - ax) * u) + d, TY + 4, d < 0 ? P.SC1 : P.SC2); }
      rect(Math.round(hxx) - 1, TY + 10, 3, 2, P.SK1); set(Math.round(hxx) - 1, TY + 11, P.SK0); }
  }

  // オペレーター：白い立ち襟の上着（水色の縁と前の線）、黒のインナー、濃い色のパンツ。奥の手を胸もとに添える
  function composeOp(c, wind) {
    const b = c.bob, th = c.phase, w = c.walk, HY = HY0 + b, TY = HY + HEADH, hx = OX - 11, TR = P.IB2;
    const sw = w ? Math.sin(th) : 0, f1x = sw * 3.5, f2x = -sw * 3.5, f1l = w ? Math.max(0, Math.cos(th)) * 2 : 0, f2l = w ? Math.max(0, -Math.cos(th)) * 2 : 0;
    // 脚（奥、手前）と靴
    for (const [ox, fx, fl, near] of [[-2, f2x, f2l, 0], [2, f1x, f1l, 1]]) {
      limb(OX + ox, TY + 11, OX + ox + fx, FY - 2 - fl, 3, near ? P.NV0 : P.INK, P.INK, near ? P.NV1 : P.NV0);
      const x = Math.round(OX + ox + fx), y = Math.round(FY - fl); rect(x - 1, y - 1, 4, 2, P.INK); set(x + 3, y, P.INK); if (near) { set(x + 2, y - 1, P.CKO); set(x + 3, y, P.CKO); }
    }
    // 腰（パンツ）
    for (let y = 10; y <= 13; y++) for (let d = -4; d <= 4; d++) set(OX + d, TY + y, d <= -3 ? P.INK : d >= 3 ? P.NV1 : P.NV0);
    // 上着：肩 → くびれ → 裾で少し広がる
    for (let y = 0; y <= 10; y++) { const hw = y < 6 ? 4 : y < 9 ? 3 : 4;
      for (let d = -hw; d <= hw; d++) { let col = P.CK1; if (d === -hw) col = P.CK0; if (d >= hw - 1) col = P.CK2; if (y === 10) col = d <= 0 ? P.CK0 : P.CK1; set(OX + d, TY + y, col); } }
    for (let y = 2; y <= 10; y++) set(OX + 1, TY + y, TR);                                  // 前の線
    set(OX, TY, P.INK); set(OX + 1, TY, P.INK); set(OX + 2, TY, P.INK);                     // 黒のインナー
    set(OX - 1, TY, TR); set(OX + 3, TY, TR); set(OX, TY + 1, TR); set(OX + 2, TY + 1, TR); set(OX - 2, TY, P.CK2); set(OX - 1, TY + 1, P.CK2); set(OX + 3, TY + 1, P.CK2);     // 立ち襟
    // 胸（ばねで遅れる）
    if (c.chest) { const g = c.bust | 0, B = BR.op[g]; breast(B[1], OX - 3 - g, TY + 3 + c.oy2); breast(B[0], OX + 2, TY + 3 + c.oy); if (!g) { set(OX + 6, TY + 4 + c.oy, P.CK2); set(OX + 6, TY + 5 + c.oy, P.CK1); } set(OX + 1, TY + 3, TR); set(OX + 1, TY + 4, TR); }
    else { const oy = c.oy; for (const q of [[2, 3, P.CK2], [3, 3, P.CK2], [4, 3, P.CK2], [5, 3, P.CK2], [2, 4, P.CK2], [3, 4, P.CK2], [4, 4, P.CK2], [5, 4, P.CK2], [6, 4, P.CK2], [2, 5, P.CK1], [3, 5, P.CK2], [4, 5, P.CK2], [5, 5, P.CK2], [6, 5, P.CK1], [2, 6, P.CK0], [3, 6, P.CK1], [4, 6, P.CK1], [5, 6, P.CK1], [6, 6, P.CK0], [3, 7, P.CK0], [4, 7, P.CK0], [5, 7, P.CK0]]) set(OX + q[0], TY + q[1] + oy, q[2]);
      for (let y = 3; y <= 6; y++) set(OX + 1, TY + y + oy, TR); }
    // 奥の腕：待機では手を胸もとへ。歩くときは下ろして振る
    if (w) { const ax = OX + 5, hxx = ax - sw * 2; limb(ax, TY + 1, hxx, TY + 9, 3, P.CK1, P.CK0, P.CK2); for (let d = -1; d <= 1; d++) set(Math.round(hxx) + d, TY + 9, TR); rect(Math.round(hxx) - 1, TY + 10, 3, 2, P.SK1); }
    else { limb(OX + 5, TY + 1, OX + 6, TY + 6, 3, P.CK1, P.CK0, P.CK2); limb(OX + 6, TY + 7, OX + 3, TY + 3, 2, P.CK1, P.CK0); set(OX + 3, TY + 3, TR); set(OX + 3, TY + 4, TR);
      rect(OX + 1, TY + 2, 2, 2, P.SK1); set(OX + 1, TY + 3, P.SK0); }
    // 頭。前の房は風で1pxなびく
    stamp(HEAD_OP, hx, HY, LEG_OP, wind ? [18, 17, 1] : null); face(c, hx, HY, 7, 14, eyeVar(c, hx, HY, 7, 14, LEG_OP), 17, P.IV0);
    // 手前の腕（袖口に水色の縁）
    { const ax = OX - 6, hxx = ax + sw * 2.2; limb(ax, TY + 1, hxx, TY + 9, 3, P.CK1, P.CK0, P.CK1); for (let y = 3; y <= 8; y++) set(Math.round(ax + (hxx - ax) * (y - 1) / 8) + 2, TY + y, P.CK0);
      for (let d = -1; d <= 1; d++) set(Math.round(hxx) + d, TY + 9, TR); rect(Math.round(hxx) - 1, TY + 10, 3, 2, P.SK1); set(Math.round(hxx) - 1, TY + 11, P.SK0); }
  }

  function draw(c, cx, cy, wind) {
    const X0 = Math.round(c.x) - cx, Y0 = Math.round(c.y) - cy - 1;
    if (X0 < -SW || X0 > api.W() + SW) return;
    buf.fill(0); c.lightAt = null;
    if (c.kind === 'hero') composeHero(c); else composeOp(c, wind);
    outline();
    const f = c.face;
    for (let y = 0; y < SH; y++) for (let x = 0; x < SW; x++) { const v = buf[y * SW + x]; if (v) api.put(X0 + f * (x - OX), Y0 - (FY - y), v, 5); }
    if (c.lightAt) api.addLight(X0 + f * (c.lightAt[0] - OX + 1), Y0 - (FY - c.lightAt[1]) + 1, 2, 4, 8, 2);
  }
  return { list, make, step, draw, EXPR, EYE, EYE_BASE, EYELIST, CHEST, BUST };
};
})();
