/* ============================================================
 * util.js — 通用工具（数学、随机、DOM、格式化）
 * 纯函数式，无副作用依赖，可在 Node 下单独测试
 * ============================================================ */
(function (root) {
  'use strict';

  const U = {};

  /* ---------- 数学 ---------- */
  U.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  U.lerp = (a, b, t) => a + (b - a) * t;
  U.rand = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
  U.randInt = (a, b) => Math.floor(U.rand(a, b + 1));
  U.pick = (arr) => arr[(Math.random() * arr.length) | 0];
  U.chance = (p) => Math.random() < p;
  U.sgn = (v) => (v > 0 ? 1 : v < 0 ? -1 : 0);
  U.dist2 = (ax, ay, bx, by) => { const dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; };
  U.dist = (ax, ay, bx, by) => Math.sqrt(U.dist2(ax, ay, bx, by));
  U.norm = (x, y) => { const l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
  U.round2 = (v) => Math.round(v * 100) / 100;
  U.sign = (v) => (v >= 0 ? '+' : '') + v;

  /* ---------- 时间 ---------- */
  U.now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  U.fmtTime = (h, m) => String(((h % 24) + 24) % 24).padStart(2, '0') + ':' + String(m | 0).padStart(2, '0');
  U.fmtNum = (n) => Number(n).toLocaleString('zh-CN');

  /* ---------- 随机 ---------- */
  U.mulberry32 = function (a) {
    a |= 0;
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  U.hashStr = function (s) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  };

  /** 可序列化的随机器：同一个种子必得同一世界 */
  U.RNG = function (seed) {
    const r = U.mulberry32(typeof seed === 'string' ? U.hashStr(seed) : (seed | 0));
    return {
      f: r,
      next: r,
      range: (a, b) => a + r() * (b - a),
      int: (a, b) => Math.floor(a + r() * (b - a + 1)),
      pick: (arr) => arr[(r() * arr.length) | 0],
      chance: (p) => r() < p,
      shuffle(arr) {
        const a2 = arr.slice();
        for (let i = a2.length - 1; i > 0; i--) {
          const j = (r() * (i + 1)) | 0;
          const t = a2[i]; a2[i] = a2[j]; a2[j] = t;
        }
        return a2;
      }
    };
  };

  /* ---------- 碰撞 ---------- */
  U.aabb = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  U.rectHit = (ax, ay, aw, ah, bx, by, bw, bh) => ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;

  /* ---------- DOM ---------- */
  U.el = function (tag, cls, txt) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt !== undefined && txt !== null) e.textContent = txt;
    return e;
  };
  U.$ = (sel, p) => (p || document).querySelector(sel);
  U.$$ = (sel, p) => Array.from((p || document).querySelectorAll(sel));
  U.clear = (node) => { while (node && node.firstChild) node.removeChild(node.firstChild); return node; };

  /* ---------- 3x5 像素字模（画布内文字用） ---------- */
  const FONT = {
    '0': ['111', '101', '101', '101', '111'],
    '1': ['010', '110', '010', '010', '111'],
    '2': ['111', '001', '111', '100', '111'],
    '3': ['111', '001', '111', '001', '111'],
    '4': ['101', '101', '111', '001', '001'],
    '5': ['111', '100', '111', '001', '111'],
    '6': ['111', '100', '111', '101', '111'],
    '7': ['111', '001', '010', '010', '010'],
    '8': ['111', '101', '111', '101', '111'],
    '9': ['111', '101', '111', '001', '111'],
    '+': ['000', '010', '111', '010', '000'],
    '-': ['000', '000', '111', '000', '000'],
    '!': ['010', '010', '010', '000', '010'],
    '?': ['111', '001', '011', '000', '010'],
    ':': ['000', '010', '000', '010', '000'],
    ' ': ['000', '000', '000', '000', '000'],
    'A': ['111', '101', '111', '101', '101'],
    'B': ['110', '101', '110', '101', '110'],
    'C': ['111', '100', '100', '100', '111'],
    'D': ['110', '101', '101', '101', '110'],
    'E': ['111', '100', '111', '100', '111'],
    'F': ['111', '100', '111', '100', '100'],
    'G': ['111', '100', '101', '101', '111'],
    'H': ['101', '101', '111', '101', '101'],
    'I': ['111', '010', '010', '010', '111'],
    'K': ['101', '101', '110', '101', '101'],
    'L': ['100', '100', '100', '100', '111'],
    'M': ['101', '111', '111', '101', '101'],
    'N': ['101', '111', '111', '111', '101'],
    'O': ['111', '101', '101', '101', '111'],
    'P': ['111', '101', '111', '100', '100'],
    'R': ['111', '101', '111', '110', '101'],
    'S': ['111', '100', '111', '001', '111'],
    'T': ['111', '010', '010', '010', '010'],
    'U': ['101', '101', '101', '101', '111'],
    'V': ['101', '101', '101', '101', '010'],
    'W': ['101', '101', '111', '111', '101'],
    'X': ['101', '101', '010', '101', '101'],
    'Y': ['101', '101', '010', '010', '010'],
    'Z': ['111', '001', '010', '100', '111']
  };

  /** 在 ctx 上绘制像素文字（scale 为像素放大倍数） */
  U.pixelText = function (ctx, text, x, y, color, scale) {
    scale = scale || 1;
    ctx.fillStyle = color || '#fff';
    let cx = Math.round(x);
    for (let i = 0; i < text.length; i++) {
      const ch = text[i].toUpperCase();
      const g = FONT[ch];
      if (g) {
        for (let r = 0; r < 5; r++) {
          const row = g[r];
          for (let c = 0; c < 3; c++) {
            if (row[c] === '1') ctx.fillRect(cx + c * scale, y + r * scale, scale, scale);
          }
        }
      }
      cx += 4 * scale;
    }
    return cx - x;
  };
  U.pixelTextWidth = (text, scale) => text.length * 4 * (scale || 1);

  root.U = U;
})(typeof window !== 'undefined' ? window : globalThis);
