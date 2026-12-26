/* ============================================================
 * sprites.js — 程序化像素美术
 *   所有贴图在运行时用 Canvas 逐像素绘制，生成缓存，
 *   保证统一的方块/像素风格且无需外部图片资源。
 * ============================================================ */
(function (root) {
  'use strict';

  const S = {};
  const TS = 16;            // 地块贴图尺寸
  const cache = {};

  /* ---------- 工具 ---------- */
  function mk(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    return { c, g };
  }
  S.mk = mk;

  function px(g, x, y, color) { g.fillStyle = color; g.fillRect(x, y, 1, 1); }
  function rect(g, x, y, w, h, color) { g.fillStyle = color; g.fillRect(x, y, w, h); }
  S.px = px; S.rect = rect;

  function rnd(seed) {
    let a = seed | 0;
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  S.rnd = rnd;

  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    let r = (n >> 16) & 255, gg = (n >> 8) & 255, b = n & 255;
    r = Math.max(0, Math.min(255, Math.round(r + amt)));
    gg = Math.max(0, Math.min(255, Math.round(gg + amt)));
    b = Math.max(0, Math.min(255, Math.round(b + amt)));
    return '#' + ((1 << 24) + (r << 16) + (gg << 8) + b).toString(16).slice(1);
  }
  S.shade = shade;

  /* ============================================================
   *  地块贴图
   * ============================================================ */
  function tex(key) {
    if (cache[key]) return cache[key];
    const { c, g } = mk(TS, TS);
    const r = rnd(hashStr(key));
    let fn = TEX[key];
    if (!fn) fn = TEX.__default;
    fn(g, r, key);
    cache[key] = c;
    return c;
  }
  S.tex = tex;

  function hashStr(s) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }

  const TEX = {
    __default(g, r) { rect(g, 0, 0, TS, TS, '#888'); rect(g, 0, 0, TS, 1, '#999'); },

    grass(g, r) {
      rect(g, 0, 0, TS, TS, '#5aa845');
      for (let i = 0; i < 26; i++) px(g, (r() * TS) | 0, (r() * TS) | 0, r() > 0.5 ? '#4d9639' : '#6cbb52');
      for (let i = 0; i < 6; i++) { const x = (r() * TS) | 0, y = (r() * TS) | 0; px(g, x, y, '#7ccc60'); px(g, x, y + 1, '#6cbb52'); }
    },
    soil(g, r) {
      rect(g, 0, 0, TS, TS, '#8b6a43');
      for (let i = 0; i < 30; i++) px(g, (r() * TS) | 0, (r() * TS) | 0, r() > 0.5 ? '#7a5c39' : '#9c7a4f');
      rect(g, 0, 0, TS, 1, '#6f5334');
    },
    dirt(g, r) {
      rect(g, 0, 0, TS, TS, '#8b6a43');
      for (let i = 0; i < 34; i++) px(g, (r() * TS) | 0, (r() * TS) | 0, r() > 0.5 ? '#7a5c39' : '#9c7a4f');
    },
    farmland(g, r) {
      rect(g, 0, 0, TS, TS, '#7d5f3c');
      for (let y = 2; y < TS; y += 4) rect(g, 0, y, TS, 2, '#6a4f31');
      for (let i = 0; i < 14; i++) px(g, (r() * TS) | 0, (r() * TS) | 0, '#8f6d45');
    },
    wetland(g, r) {
      rect(g, 0, 0, TS, TS, '#4f3a24');
      for (let y = 2; y < TS; y += 4) rect(g, 0, y, TS, 2, '#3f2d1c');
      for (let i = 0; i < 10; i++) px(g, (r() * TS) | 0, (r() * TS) | 0, '#5b4429');
    },
    path(g, r) {
      rect(g, 0, 0, TS, TS, '#b8a279');
      for (let i = 0; i < 22; i++) {
        const x = (r() * TS) | 0, y = (r() * TS) | 0;
        px(g, x, y, r() > 0.5 ? '#a89165' : '#c8b48c');
      }
    },
    sand(g, r) {
      rect(g, 0, 0, TS, TS, '#e2d2a0');
      for (let i = 0; i < 24; i++) px(g, (r() * TS) | 0, (r() * TS) | 0, r() > 0.5 ? '#d6c48f' : '#efe0b4');
    },
    water(g, r) {
      rect(g, 0, 0, TS, TS, '#3a7bd5');
      for (let y = 3; y < TS; y += 5) {
        const off = (r() * 4) | 0;
        for (let x = off; x < TS; x += 4) px(g, x, y, '#5c95e8');
      }
      rect(g, 0, 0, TS, 1, '#2f66b5');
    },
    log(g, r) {
      rect(g, 0, 0, TS, TS, '#7a5230');
      rect(g, 2, 0, 12, TS, '#8f6238');
      for (let y = 2; y < TS; y += 4) rect(g, 2, y, 12, 1, '#6d4826');
      rect(g, 0, 0, 2, TS, '#5d3d20');
    },
    leaf(g, r) {
      rect(g, 0, 0, TS, TS, '#3f8c34');
      for (let i = 0; i < 30; i++) px(g, (r() * TS) | 0, (r() * TS) | 0, r() > 0.5 ? '#4fa342' : '#357a2c');
      for (let i = 0; i < 8; i++) px(g, (r() * TS) | 0, (r() * TS) | 0, '#2b6624');
    },
    bush(g, r) {
      rect(g, 0, 0, TS, TS, 'rgba(0,0,0,0)');
      for (let i = 0; i < 46; i++) {
        const x = (r() * TS) | 0, y = (r() * TS) | 0;
        if (y > 12) continue;
        px(g, x, y, r() > 0.6 ? '#4f9c40' : '#38782d');
      }
    },
    workbench(g, r) {
      rect(g, 0, 0, TS, TS, 'rgba(0,0,0,0)');
      rect(g, 1, 4, 14, 8, '#8f6539');
      rect(g, 1, 4, 14, 2, '#a97c4e');
      rect(g, 2, 12, 2, 4, '#6f4c28');
      rect(g, 12, 12, 2, 4, '#6f4c28');
      rect(g, 3, 6, 4, 3, '#b0b4bc');
      rect(g, 9, 6, 3, 3, '#8a6339');
      px(g, 5, 7, '#e0e0e8');
    },
    chest_block(g, r) {
      rect(g, 1, 3, 14, 12, '#8a6339');
      rect(g, 2, 4, 12, 10, '#a97c4e');
      rect(g, 2, 8, 12, 1, '#6f4c28');
      rect(g, 6, 8, 4, 3, '#e0c060');
      px(g, 8, 9, '#6f4c28');
    },
    furnace(g, r) {
      rect(g, 1, 2, 14, 13, '#7d7d84');
      rect(g, 3, 6, 10, 9, '#3a3a42');
      rect(g, 4, 9, 8, 6, '#d9481f');
      rect(g, 5, 11, 6, 3, '#f5a623');
      rect(g, 2, 2, 12, 2, '#a3a3a9');
    },
    flower(g, r) {
      const colors = ['#e8556d', '#f2c94c', '#8f7ae6', '#f28f3c', '#fff'];
      const col = colors[(r() * colors.length) | 0];
      rect(g, 0, 0, TS, TS, 'rgba(0,0,0,0)');
      px(g, 7, 12, '#3f8c34'); px(g, 8, 11, '#3f8c34');
      px(g, 7, 8, col); px(g, 8, 8, col); px(g, 6, 9, col); px(g, 9, 9, col); px(g, 7, 10, col); px(g, 8, 10, col);
      px(g, 7, 9, '#f7e07a');
    },
    herb(g, r) {
      rect(g, 0, 0, TS, TS, 'rgba(0,0,0,0)');
      px(g, 6, 10, '#4f9c40'); px(g, 9, 9, '#4f9c40');
      px(g, 6, 8, '#9fe06a'); px(g, 9, 7, '#9fe06a');
      px(g, 5, 9, '#6fb84e'); px(g, 10, 8, '#6fb84e');
    },
    rock(g, r) {
      rect(g, 0, 0, TS, TS, 'rgba(0,0,0,0)');
      for (let i = 0; i < 52; i++) {
        const x = 1 + ((r() * 14) | 0), y = 3 + ((r() * 12) | 0);
        px(g, x, y, r() > 0.5 ? '#8e8e94' : '#76767c');
      }
      rect(g, 3, 4, 9, 1, '#a3a3a9');
      rect(g, 5, 11, 7, 1, '#5c5c62');
    },
    wood_floor(g, r) {
      rect(g, 0, 0, TS, TS, '#a97c4e');
      for (let y = 0; y < TS; y += 4) {
        rect(g, 0, y, TS, 1, '#8a6339');
        for (let x = (y % 8 === 0 ? 0 : 7); x < TS; x += 8) rect(g, x, y, 1, 4, '#8a6339');
      }
      for (let i = 0; i < 10; i++) px(g, (r() * TS) | 0, (r() * TS) | 0, '#b98a58');
    },
    plank_wall(g, r) {
      rect(g, 0, 0, TS, TS, '#8f6539');
      for (let y = 0; y < TS; y += 5) { rect(g, 0, y, TS, 1, '#6f4c28'); rect(g, 0, y + 1, TS, 1, '#a57844'); }
      for (let i = 0; i < 8; i++) px(g, (r() * TS) | 0, (r() * TS) | 0, '#9c7040');
    },
    stone_wall(g, r) {
      rect(g, 0, 0, TS, TS, '#7d7d84');
      for (let y = 0; y < TS; y += 8) {
        rect(g, 0, y, TS, 1, '#5e5e64');
        const off = (y % 16 === 0) ? 0 : 8;
        for (let x = off; x < TS; x += 16) rect(g, x, y, 1, 8, '#5e5e64');
      }
      for (let i = 0; i < 20; i++) px(g, (r() * TS) | 0, (r() * TS) | 0, r() > 0.5 ? '#8c8c93' : '#6d6d74');
    },
    brick(g, r) {
      rect(g, 0, 0, TS, TS, '#a04b3a');
      for (let y = 0; y < TS; y += 4) {
        rect(g, 0, y, TS, 1, '#cbb5a5');
        const off = (y % 8 === 0) ? 0 : 8;
        rect(g, off, y, 1, 4, '#cbb5a5');
      }
    },
    glass(g, r) {
      rect(g, 0, 0, TS, TS, 'rgba(190,225,240,0.35)');
      rect(g, 0, 0, TS, 1, '#bcd9e6'); rect(g, 0, TS - 1, TS, 1, '#bcd9e6');
      rect(g, 0, 0, 1, TS, '#bcd9e6'); rect(g, TS - 1, 0, 1, TS, '#bcd9e6');
      rect(g, 4, 4, 1, 6, 'rgba(255,255,255,0.5)');
    },
    iron_ore(g, r) {
      TEX.stone_wall(g, r);
      for (let i = 0; i < 8; i++) {
        const x = 2 + ((r() * 12) | 0), y = 2 + ((r() * 12) | 0);
        rect(g, x, y, 2, 2, '#c9a48b');
        px(g, x, y, '#e3c4ad');
      }
    },
    coal_ore(g, r) {
      TEX.stone_wall(g, r);
      for (let i = 0; i < 8; i++) {
        const x = 2 + ((r() * 12) | 0), y = 2 + ((r() * 12) | 0);
        rect(g, x, y, 2, 2, '#26262a');
      }
    },
    gold_ore(g, r) {
      TEX.stone_wall(g, r);
      for (let i = 0; i < 8; i++) {
        const x = 2 + ((r() * 12) | 0), y = 2 + ((r() * 12) | 0);
        rect(g, x, y, 2, 2, '#e0b53c');
        px(g, x, y, '#f7dc7a');
      }
    },
    door(g, r) {
      rect(g, 3, 1, 10, 15, '#6f4c28');
      rect(g, 4, 2, 8, 13, '#a97c4e');
      rect(g, 5, 4, 6, 5, '#8a6339');
      px(g, 10, 9, '#e0c060');
    },
    window(g, r) {
      rect(g, 0, 0, TS, TS, '#8f6539');
      rect(g, 3, 3, 10, 10, '#a8d4e8');
      rect(g, 3, 3, 10, 1, '#c9e8f6');
      rect(g, 8, 3, 1, 10, '#8f6539');
      rect(g, 3, 8, 10, 1, '#8f6539');
    },
    roof(g, r) {
      rect(g, 0, 0, TS, TS, '#7a5230');
      for (let y = 0; y < TS; y += 4) { rect(g, 0, y, TS, 1, '#5d3d20'); rect(g, 0, y + 1, TS, 2, '#8b5f38'); }
    },
    fence(g, r) {
      rect(g, 0, 0, TS, TS, 'rgba(0,0,0,0)');
      rect(g, 2, 3, 3, 13, '#8f6539'); rect(g, 11, 3, 3, 13, '#8f6539');
      rect(g, 0, 7, TS, 2, '#a97c4e'); rect(g, 0, 11, TS, 2, '#a97c4e');
    },
    bed(g, r) {
      rect(g, 1, 4, 14, 11, '#a97c4e');
      rect(g, 2, 6, 12, 8, '#d64f5f');
      rect(g, 2, 3, 12, 3, '#f0f0f0');
      rect(g, 3, 12, 10, 1, '#b83c4c');
    },
    shop_counter(g, r) {
      rect(g, 0, 0, TS, TS, '#8f6539');
      rect(g, 0, 0, TS, 4, '#a97c4e');
      rect(g, 0, 4, TS, 1, '#6f4c28');
      for (let i = 0; i < 4; i++) rect(g, 2 + i * 4, 8, 3, 3, ['#e8c05a', '#7fc4e8', '#e87a7a', '#8ee89a'][i]);
    },
    sign(g, r) {
      rect(g, 0, 0, TS, TS, 'rgba(0,0,0,0)');
      rect(g, 7, 8, 2, 8, '#6f4c28');
      rect(g, 2, 2, 12, 7, '#a97c4e');
      rect(g, 3, 4, 9, 1, '#6f4c28'); rect(g, 3, 6, 6, 1, '#6f4c28');
    },
    rift(g, r) {
      rect(g, 0, 0, TS, TS, '#1a1526');
      for (let i = 0; i < 30; i++) {
        const x = (r() * TS) | 0, y = (r() * TS) | 0;
        px(g, x, y, r() > 0.6 ? '#5b3fa8' : '#31205a');
      }
      rect(g, 5, 3, 6, 10, '#0d0a16');
      for (let i = 0; i < 6; i++) px(g, 5 + ((r() * 6) | 0), 4 + ((r() * 8) | 0), '#9b6fff');
    },
    well(g, r) {
      rect(g, 0, 0, TS, TS, '#7d7d84');
      rect(g, 2, 2, 12, 12, '#5e5e64');
      rect(g, 4, 4, 8, 8, '#3a7bd5');
      rect(g, 0, 0, TS, 2, '#a97c4e');
      rect(g, 7, 0, 2, 5, '#6f4c28');
    },
    sprinkler(g, r) {
      rect(g, 0, 0, TS, TS, 'rgba(0,0,0,0)');
      rect(g, 6, 6, 4, 8, '#8a8a92');
      rect(g, 4, 4, 8, 3, '#b8b8c0');
      px(g, 3, 3, '#7fd0f0'); px(g, 12, 3, '#7fd0f0');
      px(g, 2, 5, '#a8e4ff'); px(g, 13, 5, '#a8e4ff');
    },
    torch_wall(g, r) {
      rect(g, 0, 0, TS, TS, 'rgba(0,0,0,0)');
      rect(g, 7, 7, 2, 9, '#6f4c28');
      rect(g, 6, 4, 4, 4, '#f0a93a');
      px(g, 7, 3, '#ffe08a');
    },

    /* ---- 地下城 ---- */
    dfloor(g, r) {
      rect(g, 0, 0, TS, TS, '#6b6b76');
      for (let i = 0; i < 26; i++) px(g, (r() * TS) | 0, (r() * TS) | 0, r() > 0.5 ? '#5e5e69' : '#787884');
      rect(g, 0, 0, TS, 1, '#565660');
    },
    dwall(g, r) {
      rect(g, 0, 0, TS, TS, '#3d3d48');
      for (let y = 0; y < TS; y += 8) {
        rect(g, 0, y, TS, 1, '#2b2b35');
        const off = (y % 16 === 0) ? 0 : 8;
        for (let x = off; x < TS; x += 16) rect(g, x, y, 1, 8, '#2b2b35');
      }
      for (let i = 0; i < 16; i++) px(g, (r() * TS) | 0, (r() * TS) | 0, '#48485a');
    },
    dfloor_moss(g, r) { TEX.dfloor(g, r); for (let i = 0; i < 22; i++) px(g, (r() * TS) | 0, (r() * TS) | 0, r() > 0.6 ? '#3f6b34' : '#4e8040'); },
    dwall_moss(g, r) { TEX.dwall(g, r); for (let i = 0; i < 20; i++) px(g, (r() * TS) | 0, (r() * TS) | 0, r() > 0.6 ? '#3f6b34' : '#4e8040'); },
    dfloor_ember(g, r) { TEX.dfloor(g, r); for (let i = 0; i < 18; i++) px(g, (r() * TS) | 0, (r() * TS) | 0, r() > 0.6 ? '#7a3a20' : '#5c5a63'); },
    dwall_ember(g, r) { TEX.dwall(g, r); for (let i = 0; i < 16; i++) px(g, (r() * TS) | 0, (r() * TS) | 0, r() > 0.6 ? '#8a3a18' : '#33333c'); },
    dfloor_frost(g, r) { TEX.dfloor(g, r); for (let i = 0; i < 22; i++) px(g, (r() * TS) | 0, (r() * TS) | 0, r() > 0.6 ? '#8fc4dc' : '#5a5a63'); },
    dwall_frost(g, r) { TEX.dwall(g, r); for (let i = 0; i < 18; i++) px(g, (r() * TS) | 0, (r() * TS) | 0, r() > 0.6 ? '#8fc4dc' : '#33333c'); },
    dfloor_abyss(g, r) { TEX.dfloor(g, r); for (let i = 0; i < 20; i++) px(g, (r() * TS) | 0, (r() * TS) | 0, r() > 0.6 ? '#4a2c6b' : '#5a5a63'); },
    dwall_abyss(g, r) { TEX.dwall(g, r); for (let i = 0; i < 16; i++) px(g, (r() * TS) | 0, (r() * TS) | 0, r() > 0.6 ? '#5b3fa8' : '#33333c'); },
    lava(g, r) {
      rect(g, 0, 0, TS, TS, '#d9481f');
      for (let i = 0; i < 22; i++) px(g, (r() * TS) | 0, (r() * TS) | 0, r() > 0.6 ? '#f5a623' : '#b33413');
      for (let i = 0; i < 5; i++) px(g, (r() * TS) | 0, (r() * TS) | 0, '#ffe08a');
    },
    ice(g, r) {
      rect(g, 0, 0, TS, TS, '#a8d8f0');
      for (let i = 0; i < 18; i++) px(g, (r() * TS) | 0, (r() * TS) | 0, r() > 0.5 ? '#c4e8f8' : '#8fc4dc');
      rect(g, 0, 0, TS, 1, '#d8f0ff');
    },
    spikes(g, r) {
      rect(g, 0, 0, TS, TS, 'rgba(0,0,0,0)');
      for (let i = 0; i < 4; i++) {
        const x = 2 + i * 4;
        rect(g, x, 8, 2, 6, '#b8b8c0');
        px(g, x, 7, '#e8e8f0');
      }
    },
    stairs(g, r) {
      rect(g, 0, 0, TS, TS, '#1a1a22');
      for (let i = 0; i < 4; i++) rect(g, 1 + i * 3, 13 - i * 4, 4 - i, 2, '#6a6a78');
      rect(g, 1, 13, 14, 2, '#3d3d47');
    },
    locked_door(g, r) {
      rect(g, 1, 1, 14, 14, '#2a2a34');
      rect(g, 3, 2, 10, 12, '#5c4a8a');
      rect(g, 7, 5, 2, 6, '#e0c060');
      for (let i = 0; i < 4; i++) rect(g, 2, 3 + i * 3, 12, 1, '#3d2f63');
    },
    rune(g, r) {
      rect(g, 0, 0, TS, TS, 'rgba(0,0,0,0)');
      rect(g, 6, 4, 4, 9, '#8a8a94');
      rect(g, 4, 2, 8, 4, '#b8b8c0');
      rect(g, 5, 3, 6, 2, '#7fd0f0');
      px(g, 7, 1, '#a8e4ff');
    },
    crate(g, r) {
      rect(g, 1, 1, 14, 14, '#a97c4e');
      rect(g, 2, 2, 12, 12, '#c1915c');
      rect(g, 2, 2, 12, 1, '#8a6339'); rect(g, 2, 13, 12, 1, '#8a6339');
      rect(g, 2, 2, 1, 12, '#8a6339'); rect(g, 13, 2, 1, 12, '#8a6339');
      rect(g, 4, 4, 8, 8, '#b1854f');
    },
    rubble(g, r) {
      rect(g, 0, 0, TS, TS, 'rgba(0,0,0,0)');
      for (let i = 0; i < 22; i++) px(g, 2 + ((r() * 12) | 0), 5 + ((r() * 10) | 0), r() > 0.5 ? '#7d7d84' : '#5a5a63');
    },
    bedrock(g, r) { rect(g, 0, 0, TS, TS, '#1c1c22'); for (let i = 0; i < 12; i++) px(g, (r() * TS) | 0, (r() * TS) | 0, '#33333c'); }
  };

  /* ============================================================
   *  作物贴图（按阶段）
   * ============================================================ */
  const CROP_COLORS = {
    turnip: '#e05a6a', potato: '#c9a45c', wheat: '#e8c14a', tomato: '#e04a3a',
    corn: '#f0c93a', cranberry: '#c9384f', pumpkin: '#e08030', frostberry: '#7fc8e8'
  };

  function cropTex(cropId, stage, stages) {
    const key = 'crop_' + cropId + '_' + stage + '_' + stages;
    if (cache[key]) return cache[key];
    const { c, g } = mk(TS, TS);
    const r = rnd(hashStr(key));
    const col = CROP_COLORS[cropId] || '#7fd04a';
    const t = stages <= 1 ? 1 : stage / (stages - 1);
    /* 茎 */
    const h = Math.round(3 + t * 9);
    const baseY = TS - 1;
    /* 叶片 */
    if (stage > 0) {
      const ly = baseY - h + 1;
      rect(g, 5, ly, 2, 1, '#4f9c40');
      rect(g, 9, ly, 2, 1, '#4f9c40');
      rect(g, 4, ly + 1, 2, 1, '#5fae4d');
      rect(g, 10, ly + 1, 2, 1, '#5fae4d');
      rect(g, 6, ly - 1, 1, 1, '#5fae4d');
      rect(g, 9, ly - 1, 1, 1, '#5fae4d');
    }
    /* 果实（越大越醒目） */
    if (t > 0.45) {
      const size = 2 + Math.round((t - 0.45) * 3.4);   /* 2..5 → 边长 4..10 */
      const cx = 8, cy = baseY - h - size + 1;
      /* 深色描边 */
      rect(g, cx - size - 1, cy - 1, size * 2 + 2, size * 2 + 2, shade(col, -55));
      rect(g, cx - size, cy, size * 2, size * 2, col);
      /* 高光与暗面 */
      rect(g, cx - size + 1, cy + 1, 2, 2, shade(col, 45));
      rect(g, cx + size - 2, cy + size - 2, 2, 2, shade(col, -30));
    }
    /* 成熟标记：顶部闪光点 */
    if (t >= 1) {
      px(g, 3, 2, '#ffe08a');
      px(g, 12, 3, '#ffe08a');
      px(g, 8, 1, '#fff8d0');
    }
    cache[key] = c;
    return c;
  }
  S.cropTex = cropTex;
  S.CROP_COLORS = CROP_COLORS;

  /* ============================================================
   *  角色 / 怪物贴图
   * ============================================================ */
  /* 方向: 0=下 1=左 2=右 3=上；帧: 0 静止 1 迈步A 2 迈步B */
  function charTex(key, painter) {
    const ck = 'ch_' + key;
    if (cache[ck]) return cache[ck];
    const { c, g } = mk(16, 24);
    painter(g);
    cache[ck] = c;
    return c;
  }
  S.charTex = charTex;

  function drawHuman(g, o) {
    /* dir: 0下 1左 3上。dir=2(右) 复用 dir=1 的绘制，由外部 flipTex 做镜像。 */
    const dir = o.dir === 2 ? 1 : o.dir;
    const frame = o.frame || 0;
    const skin = o.skin || '#f0c8a0', hair = o.hair || '#5a3a22';
    const shirt = o.shirt || '#4a7fc4', pants = o.pants || '#3a3a52';
    const step = frame === 1 ? 1 : frame === 2 ? -1 : 0;

    /* 影子 */
    g.fillStyle = 'rgba(0,0,0,0.25)';
    g.fillRect(4, 22, 8, 2);

    /* 腿 */
    const legY = 16;
    if (dir === 3) {
      rect(g, 5, legY, 3, 6, pants); rect(g, 8, legY, 3, 6, pants);
      rect(g, 5, 21, 3, 1, '#2a2a38'); rect(g, 8, 21, 3, 1, '#2a2a38');
    } else {
      rect(g, 5, legY + (step > 0 ? -1 : 0), 3, 6, pants);
      rect(g, 8, legY + (step < 0 ? -1 : 0), 3, 6, pants);
      rect(g, 5, 21 + (step > 0 ? -1 : 0), 3, 1, '#2a2a38');
      rect(g, 8, 21 + (step < 0 ? -1 : 0), 3, 1, '#2a2a38');
    }

    /* 身体 */
    rect(g, 4, 9, 8, 8, shirt);
    rect(g, 4, 9, 8, 1, shade(shirt, 30));
    rect(g, 4, 16, 8, 1, shade(shirt, -30));
    if (o.belt) rect(g, 4, 15, 8, 1, o.belt);

    /* 手臂 */
    if (dir === 1) { rect(g, 2, 10, 2, 6, skin); }
    else if (dir === 2) { rect(g, 12, 10, 2, 6, skin); }
    else { rect(g, 2, 10, 2, 6, skin); rect(g, 12, 10, 2, 6, skin); }

    /* 头 */
    rect(g, 4, 2, 8, 8, skin);
    rect(g, 4, 2, 8, 3, hair);
    rect(g, 3, 4, 1, 4, hair);
    if (dir === 3) { rect(g, 4, 2, 8, 8, hair); }
    else {
      /* 眼睛 */
      if (dir === 0) { rect(g, 6, 6, 1, 2, '#22222c'); rect(g, 9, 6, 1, 2, '#22222c'); }
      else if (dir === 1) { rect(g, 5, 6, 1, 2, '#22222c'); }
      else { rect(g, 10, 6, 1, 2, '#22222c'); }
    }
    /* 帽子 */
    if (o.hat) { rect(g, 2, 1, 12, 2, o.hat); rect(g, 4, 0, 8, 1, o.hat); }
    if (o.beard) rect(g, 5, 8, 6, 2, '#e8e8e8');
  }
  S.drawHuman = drawHuman;

  /* 直接生成翻转版本（在画布上下文上做镜像，无需像素读回） */
  function flipTex(key, painter) {
    const ck = 'chf_' + key;
    if (cache[ck]) return cache[ck];
    const { c, g } = mk(16, 24);
    g.translate(16, 0); g.scale(-1, 1);
    painter(g);
    cache[ck] = c;
    return c;
  }
  S.flipTex = flipTex;

  /* 为角色贴图添加描边，保证在深色背景上清晰可见 */
  function outlined(src, outlineColor, key) {
    const ck = 'ol_' + key;
    if (cache[ck]) return cache[ck];
    const { c, g } = mk(src.width, src.height);
    const col = outlineColor || 'rgba(18,18,28,0.9)';
    /* 8 向描边 */
    const offs = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]];
    for (const [dx, dy] of offs) g.drawImage(src, dx, dy);
    /* 描边色：以原图为遮罩着色 */
    const tmp = mk(src.width, src.height);
    tmp.g.drawImage(src, 0, 0);
    tmp.g.globalCompositeOperation = 'source-in';
    tmp.g.fillStyle = col;
    tmp.g.fillRect(0, 0, src.width, src.height);
    g.drawImage(tmp.c, 0, 0);
    /* 再画原图 */
    g.drawImage(src, 0, 0);
    cache[ck] = c;
    return c;
  }
  S.outlined = outlined;

  /* 玩家贴图接口 */
  S.playerTex = function (dir, frame, swing, armorColor) {
    const key = 'p' + dir + frame + (swing ? 's' : '') + (armorColor || '');
    const painter = (g) => drawHuman(g, {
      dir, frame, swing,
      skin: '#f0c8a0', hair: '#4a2f1a',
      shirt: armorColor || '#3f8f5a',
      pants: '#3a4a68',
      belt: '#6a4a28',
      hat: '#c94f3a'
    });
    const base = dir === 2 ? flipTex(key, painter) : charTex(key, painter);
    return outlined(base, 'rgba(18,18,28,0.9)', key + (dir === 2 ? '_f' : ''));
  };

  /* 怪物贴图 */
  S.monsterTex = function (kind, dir, frame) {
    const key = 'm_' + kind + '_' + dir + '_' + frame;
    if (cache[key]) return cache[key];
    const def = root.DATA.MONSTERS[kind];
    const { c, g } = mk(16, 24);
    const col = def.color, dark = def.dark;
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(3, 21, 10, 2);

    if (kind === 'slime') {
      const wob = frame === 1 ? 1 : frame === 2 ? 2 : 0;
      const w = 12 - wob, h = 9 + wob;
      rect(g, 8 - w / 2, 20 - h, w, h, col);
      rect(g, 8 - w / 2, 20 - h, w, 2, shade(col, 40));
      rect(g, 6, 12, 2, 2, '#fff'); rect(g, 9, 12, 2, 2, '#fff');
      rect(g, 6, 13, 1, 1, '#111'); rect(g, 9, 13, 1, 1, '#111');
      rect(g, 6, 17, 4, 1, dark);
    } else if (kind === 'bat') {
      const flap = frame === 1 ? -2 : frame === 2 ? 2 : 0;
      rect(g, 7, 10, 3, 5, col);
      rect(g, 1, 8 + flap, 6, 3, dark); rect(g, 10, 8 + flap, 5, 3, dark);
      px(g, 7, 11, '#ffe060'); px(g, 9, 11, '#ffe060');
    } else if (kind === 'skeleton') {
      drawHuman(g, { dir, frame, skin: '#e8e6da', hair: '#e8e6da', shirt: '#c9c2b4', pants: '#9d9a88' });
      /* 骨剑 */
      rect(g, dir === 1 ? 1 : 12, 11, 2, 9, '#d0d0d8');
      rect(g, dir === 1 ? 1 : 12, 11, 2, 2, '#8a6a3a');
    } else if (kind === 'spider') {
      rect(g, 5, 12, 7, 6, col);
      rect(g, 6, 9, 5, 4, dark);
      for (let i = 0; i < 3; i++) {
        const sp = frame === 1 ? 1 : frame === 2 ? -1 : 0;
        rect(g, 2 - sp, 12 + i * 2, 3, 1, dark);
        rect(g, 12 + sp, 12 + i * 2, 3, 1, dark);
      }
      px(g, 7, 10, '#ff5a5a'); px(g, 9, 10, '#ff5a5a');
    } else if (kind === 'golem') {
      rect(g, 2, 8, 12, 10, col);
      rect(g, 4, 1, 8, 7, col);
      rect(g, 4, 1, 8, 2, shade(col, 30));
      rect(g, 6, 4, 2, 2, '#ff6a3a'); rect(g, 9, 4, 2, 2, '#ff6a3a');
      rect(g, 1, 9, 3, 7, shade(col, -18)); rect(g, 12, 9, 3, 7, shade(col, -18));
      rect(g, 3, 18, 4, 3, shade(col, -25)); rect(g, 9, 18, 4, 3, shade(col, -25));
      for (let i = 0; i < 6; i++) px(g, 3 + ((i * 3) % 10), 9 + ((i * 5) % 8), '#5a5a63');
    } else if (kind === 'ash_wraith') {
      rect(g, 5, 8, 6, 9, col);
      rect(g, 6, 4, 4, 5, col);
      rect(g, 4, 12, 8, 6, dark);
      rect(g, 6, 6, 2, 2, '#ffe060'); rect(g, 9, 6, 2, 2, '#ffe060');
      rect(g, 3, 16, 3, 4, dark); rect(g, 10, 16, 3, 4, dark);
    } else if (kind === 'frost_shade') {
      rect(g, 5, 8, 6, 9, col);
      rect(g, 6, 4, 4, 5, col);
      rect(g, 4, 12, 8, 6, dark);
      rect(g, 6, 6, 2, 2, '#eaffff'); rect(g, 9, 6, 2, 2, '#eaffff');
      rect(g, 3, 16, 3, 4, dark); rect(g, 10, 16, 3, 4, dark);
    } else if (kind === 'boss_king') {
      rect(g, 0, 8, 16, 12, col);
      rect(g, 3, 0, 10, 9, col);
      rect(g, 3, 0, 10, 2, dark);
      /* 头冠 */
      rect(g, 2, 0, 3, 3, '#e0c060'); rect(g, 6, 0, 3, 4, '#e0c060'); rect(g, 11, 0, 3, 3, '#e0c060');
      rect(g, 4, 6, 3, 2, '#ff4a6a'); rect(g, 9, 6, 3, 2, '#ff4a6a');
      /* 肩甲 */
      rect(g, 0, 8, 4, 4, dark); rect(g, 12, 8, 4, 4, dark);
      /* 触须 */
      rect(g, 1, 4, 2, 5, dark); rect(g, 13, 4, 2, 5, dark);
    } else {
      drawHuman(g, { dir, frame, skin: col, hair: dark, shirt: col, pants: dark });
    }
    cache[key] = c;
    return outlined(c, 'rgba(16,16,24,0.9)', key);
  };

  /* ============================================================
   *  物品图标：按类型绘制 16x16 图标
   * ============================================================ */
  S.itemIcon = function (id) {
    const key = 'icon_' + id;
    if (cache[key]) return cache[key];
    const { c, g } = mk(16, 16);
    const item = root.DATA.ITEMS[id];
    const r = rnd(hashStr(id));
    const kind = item ? item.kind : 'material';

    if (kind === 'block') {
      const tname = item.tile;
      const t = TEX[tname];
      if (t) {
        const tmp = mk(16, 16);
        t(tmp.g, rnd(hashStr(tname)), tname);
        g.drawImage(tmp.c, 0, 0);
      } else { rect(g, 2, 2, 12, 12, '#a0a0a8'); }
    } else if (kind === 'weapon') {
      rect(g, 3, 10, 2, 5, '#6a4a28');
      rect(g, 2, 9, 4, 1, '#8a6a3a');
      rect(g, 4, 2, 2, 8, '#c8ccd4');
      px(g, 4, 2, '#f0f4f8');
    } else if (kind === 'armor') {
      rect(g, 4, 3, 8, 9, '#7a8fa8');
      rect(g, 2, 4, 2, 5, '#93a7bd');
      rect(g, 12, 4, 2, 5, '#93a7bd');
      rect(g, 4, 3, 8, 2, '#a8bcd0');
    } else if (kind === 'tool') {
      if (item.tool === 'can') {
        rect(g, 4, 5, 7, 8, '#9aa8b8');
        rect(g, 4, 5, 7, 2, '#b8c4d0');
        rect(g, 11, 6, 4, 2, '#7a8794');
        px(g, 3, 3, '#7fd0f0');
      } else if (item.tool === 'hoe') {
        rect(g, 7, 5, 2, 9, '#8a6339');
        rect(g, 3, 4, 7, 2, '#b0b4bc');
      } else if (item.tool === 'sickle') {
        rect(g, 8, 6, 2, 8, '#8a6339');
        rect(g, 4, 3, 6, 4, '#c8ccd4');
      } else if (item.tool === 'axe') {
        rect(g, 8, 5, 2, 9, '#8a6339');
        rect(g, 3, 4, 5, 5, '#b0b4bc');
      } else if (item.tool === 'pickaxe') {
        rect(g, 7, 6, 2, 8, '#8a6339');
        rect(g, 2, 4, 11, 2, '#b0b4bc');
      } else {
        rect(g, 6, 5, 4, 9, '#8a6339');
      }
    } else if (kind === 'seed') {
      rect(g, 6, 5, 4, 9, '#a97c4e');
      rect(g, 5, 4, 6, 2, '#c1915c');
      px(g, 8, 2, '#5fae4d'); px(g, 7, 3, '#5fae4d'); px(g, 9, 3, '#4f9c40');
    } else if (kind === 'food') {
      if (id === 'bread') { rect(g, 2, 6, 12, 7, '#c99a52'); rect(g, 3, 5, 10, 2, '#e0b46a'); }
      else {
        const cc = CROP_COLORS[id] || '#e05a6a';
        rect(g, 5, 5, 7, 8, cc);
        rect(g, 6, 3, 4, 3, '#4f9c40');
        px(g, 5, 5, shade(cc, 40));
      }
    } else if (kind === 'potion') {
      rect(g, 6, 2, 4, 3, '#c8c0a8');
      rect(g, 4, 5, 8, 9, '#d84a5a');
      rect(g, 5, 6, 2, 5, '#f07a8a');
      rect(g, 7, 3, 2, 1, '#8a8478');
    } else if (kind === 'upgrade') {
      rect(g, 3, 3, 10, 10, '#e0c060');
      rect(g, 4, 4, 8, 8, '#f5e09a');
      rect(g, 7, 6, 2, 4, '#a06a20');
    } else {
      /* 材料 / 杂项 */
      const cols = ['#b0b4bc', '#8a6a3a', '#c9a45c', '#7fc4e8', '#e08030'];
      const col = cols[hashStr(id) % cols.length];
      for (let i = 0; i < 5; i++) {
        const x = 3 + ((r() * 8) | 0), y = 4 + ((r() * 8) | 0);
        rect(g, x, y, 2 + ((r() * 2) | 0), 2, col);
      }
    }
    cache[key] = c;
    return c;
  };

  /* 裁剪图标到 DOM 元素 */
  S.iconDataURL = function (id) {
    const c = S.itemIcon(id);
    const out = document.createElement('canvas');
    out.width = 32; out.height = 32;
    const g = out.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.drawImage(c, 0, 0, 16, 16, 0, 0, 32, 32);
    return out.toDataURL();
  };

  root.Sprites = S;
})(typeof window !== 'undefined' ? window : globalThis);
