/* ============================================================
 * render.js — Canvas 渲染器
 *   摄像机 / 地块 / 角色 / 特效 / 昼夜光照 / 天气粒子
 * ============================================================ */
(function (root) {
  'use strict';

  const U = root.U, DATA = root.DATA, World = root.World, Sprites = root.Sprites;
  const R = {};

  R.canvas = null;
  R.ctx = null;
  R.cam = { x: 0, y: 0, tx: 0, ty: 0 };
  R.zoom = 3;                 // 每世界像素放大倍数
  R.time = 0;
  R.weatherParticles = [];
  R.lightning = 0;

  R.init = function (canvas) {
    R.canvas = canvas;
    R.ctx = canvas.getContext('2d');
    R.ctx.imageSmoothingEnabled = false;
    R.resize();
    window.addEventListener('resize', R.resize);
  };

  R.resize = function () {
    const c = R.canvas;
    if (!c) return;
    /* 用视口尺寸而非 clientWidth：元素隐藏时 clientWidth 为 0 */
    const w = c.clientWidth || (c.parentElement && c.parentElement.clientWidth) || window.innerWidth;
    const h = c.clientHeight || (c.parentElement && c.parentElement.clientHeight) || window.innerHeight;
    if (w <= 0 || h <= 0) return;
    /* 内部分辨率 = 视口 / 缩放，保证像素锐利 */
    const iw = Math.ceil(w / R.zoom), ih = Math.ceil(h / R.zoom);
    if (c.width !== iw || c.height !== ih) {
      c.width = iw; c.height = ih;
      R.ctx.imageSmoothingEnabled = false;
    }
  };

  /* ============================================================
   *  光照 / 色调
   * ============================================================ */
  /** 根据小时返回 {r,g,b,a} 覆盖色 */
  R.ambient = function (hour) {
    const h = hour;
    if (h < 4.5) return { r: 12, g: 16, b: 48, a: 0.60 };
    if (h < 6.5) { const t = (h - 4.5) / 2; return { r: 40 + t * 120, g: 40 + t * 90, b: 80 + t * 40, a: 0.52 - t * 0.30 }; }
    if (h < 8) { const t = (h - 6.5) / 1.5; return { r: 160 + t * 60, g: 150 + t * 60, b: 130 + t * 70, a: 0.22 - t * 0.14 }; }
    if (h < 16.5) return { r: 255, g: 250, b: 230, a: 0.04 };
    if (h < 18.5) { const t = (h - 16.5) / 2; return { r: 255, g: 200 - t * 60, b: 140 - t * 40, a: 0.05 + t * 0.18 }; }
    if (h < 20) { const t = (h - 18.5) / 1.5; return { r: 220 - t * 160, g: 130 - t * 90, b: 90 - t * 40, a: 0.23 + t * 0.29 }; }
    if (h < 22) { const t = (h - 20) / 2; return { r: 60 - t * 48, g: 50 - t * 34, b: 88 - t * 40, a: 0.52 + t * 0.06 }; }
    const t = (h - 22) / 2.5;
    return { r: 12, g: 16, b: 48, a: 0.60 - t * 0.02 };
  };

  R.weatherTint = function (weather) {
    const w = DATA.WEATHERS[weather];
    if (w.rain) return { r: 70, g: 85, b: 110, a: 0.18 * Math.min(1.4, w.rain) };
    if (w.snow) return { r: 200, g: 215, b: 235, a: 0.14 };
    if (w.fog) return { r: 200, g: 205, b: 210, a: 0.16 };
    if (w.cloud > 0.5) return { r: 150, g: 155, b: 165, a: 0.08 };
    return null;
  };

  /* ============================================================
   *  主绘制
   * ============================================================ */
  R.draw = function (G, dt) {
    const ctx = R.ctx, c = R.canvas;
    R.time += dt;
    const world = G.world;
    if (!world) return;

    /* --- 摄像机跟随 --- */
    const p = G.player;
    R.cam.tx = p.x + p.w / 2 - c.width / 2;
    R.cam.ty = p.y + p.h / 2 - c.height / 2;
    R.cam.x = U.lerp(R.cam.x, R.cam.tx, Math.min(1, dt * 9));
    R.cam.y = U.lerp(R.cam.y, R.cam.ty, Math.min(1, dt * 9));
    /* 边界钳制（世界小于视口时居中） */
    const maxX = world.w * World.TILE - c.width, maxY = world.h * World.TILE - c.height;
    R.cam.x = maxX <= 0 ? maxX / 2 : U.clamp(R.cam.x, 0, maxX);
    R.cam.y = maxY <= 0 ? maxY / 2 : U.clamp(R.cam.y, 0, maxY);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    /* 底色 */
    ctx.fillStyle = world.kind === 'dungeon' ? '#0e0e14' : '#3a5a2a';
    ctx.fillRect(0, 0, c.width, c.height);

    /* 屏幕震动 */
    let sx = 0, sy = 0;
    if (G.shake > 0) {
      G.shake = Math.max(0, G.shake - dt * 22);
      sx = U.rand(-G.shake, G.shake);
      sy = U.rand(-G.shake, G.shake);
    }

    ctx.save();
    ctx.translate(-Math.round(R.cam.x) + sx, -Math.round(R.cam.y) + sy);

    R.drawTiles(G, world);
    R.drawDrops(G);
    R.drawEntities(G, world);
    R.drawParticles(G);
    R.drawFloaters(G);

    ctx.restore();

    /* --- 天气与光照覆盖 --- */
    R.drawWeather(G, dt);
    R.drawLight(G);

    /* --- 屏幕提示 --- */
    R.drawOverlays(G);
  };

  /* ---------- 地块绘制 ---------- */
  R.drawTiles = function (G, world) {
    const ctx = R.ctx, c = R.canvas;
    const T = World.TILE;
    const x0 = Math.max(0, Math.floor(R.cam.x / T) - 1);
    const y0 = Math.max(0, Math.floor(R.cam.y / T) - 1);
    const x1 = Math.min(world.w - 1, Math.ceil((R.cam.x + c.width) / T) + 1);
    const y1 = Math.min(world.h - 1, Math.ceil((R.cam.y + c.height) / T) + 1);

    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const id = world.grid.get(x, y);
        const tex = Sprites.tex(id);
        if (tex) ctx.drawImage(tex, x * T, y * T);
      }
    }

    /* 墙体顶边高光：让俯视视角的墙/地界限清晰 */
    if (world.kind === 'dungeon') {
      ctx.fillStyle = 'rgba(190,190,215,0.20)';
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const def = DATA.TILES[world.grid.get(x, y)];
          if (!def || !def.solid || def.kind !== 'wall') continue;
          const above = DATA.TILES[world.grid.get(x, y - 1)];
          if (above && !above.solid) ctx.fillRect(x * T, y * T, T, 1);
        }
      }
    }

    /* 作物绘制 */
    if (world.kind === 'farm' && world.farm) {
      for (const k in world.farm.plots) {
        const plot = world.farm.plots[k];
        if (!plot.crop) continue;
        const crop = DATA.CROPS[plot.crop];
        if (!crop) continue;
        const [px, py] = k.split(',').map(Number);
        if (px < x0 - 1 || px > x1 + 1 || py < y0 - 1 || py > y1 + 1) continue;
        const stage = Math.min(crop.stages, plot.stage);
        const tex = Sprites.cropTex(plot.crop, stage, crop.stages);
        ctx.drawImage(tex, px * T, py * T);
        /* 成熟标记 */
        if (plot.stage >= crop.stages) {
          if (Math.floor(R.time * 2) % 2 === 0) {
            ctx.fillStyle = 'rgba(255,240,140,0.85)';
            ctx.fillRect(px * T + 12, py * T + 1, 2, 2);
          }
        }
      }
    }
  };

  /** 稳定 key（作物在存档中以字符串键存储） */
  function cropKey(crop) {
    if (typeof crop === 'string') return crop;
    for (const k in DATA.CROPS) if (DATA.CROPS[k] === crop) return k;
    return 'wheat';
  }
  R.cropKey = cropKey;

  /* ---------- 掉落物 ---------- */
  R.drawDrops = function (G) {
    const ctx = R.ctx;
    for (const d of G.drops) {
      const bob = Math.sin(R.time * 4 + d.x * 0.1) * 1.5;
      const y = d.y + bob;
      /* 阴影 */
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(Math.round(d.x) - 3, Math.round(d.y) + 5, 7, 2);
      if (d.gold) {
        ctx.fillStyle = '#e0b53c';
        ctx.fillRect(Math.round(d.x) - 2, Math.round(y) - 2, 4, 4);
        ctx.fillStyle = '#f7dc7a';
        ctx.fillRect(Math.round(d.x) - 2, Math.round(y) - 2, 2, 2);
      } else {
        const ic = Sprites.itemIcon(d.id);
        ctx.drawImage(ic, Math.round(d.x) - 8, Math.round(y) - 8, 16, 16);
      }
    }
  };

  /* ---------- 实体（按 y 排序绘制） ---------- */
  R.drawEntities = function (G, world) {
    const ctx = R.ctx;
    const list = [];
    for (const m of G.monsters) list.push({ y: m.centerY(), kind: 'monster', o: m });
    list.push({ y: G.player.centerY(), kind: 'player', o: G.player });
    list.sort((a, b) => a.y - b.y);

    for (const it of list) {
      if (it.kind === 'monster') R.drawMonster(G, it.o);
      else R.drawPlayer(G, it.o);
    }
  };

  R.drawPlayer = function (G, p) {
    const ctx = R.ctx;
    if (p.hurtFlash > 0 && Math.floor(p.hurtFlash * 20) % 2 === 0) return;

    /* 冲刺残影 */
    if (p.dashing > 0) {
      ctx.globalAlpha = 0.3;
      const tex = Sprites.playerTex(p.dir, 0, false, G.armorColor);
      ctx.drawImage(tex, Math.round(p.x - p.w / 2 - p.dashDx * 10), Math.round(p.y - 10));
      ctx.globalAlpha = 1;
    }

    /* 影子 */
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(Math.round(p.x + 1), Math.round(p.y + p.h - 2), 10, 2);

    const frame = p.moving ? (Math.floor(R.time * 8) % 4 < 2 ? 1 : 2) : 0;
    const tex = Sprites.playerTex(p.dir, frame, p.swing > 0, G.armorColor);
    const dx = Math.round(p.x + p.w / 2 - 8);
    const dy = Math.round(p.y + p.h - 24);
    ctx.drawImage(tex, dx, dy);

    /* 武器 */
    if (G.equipped.weapon) {
      const wdef = DATA.ITEMS[G.equipped.weapon];
      if (wdef && wdef.kind === 'weapon') {
        ctx.save();
        ctx.translate(dx + 8, dy + 12);
        if (p.dir === 2) ctx.scale(-1, 1);
        if (p.swing > 0) {
          /* 挥击弧线 */
          const ang = p.dir === 0 ? -Math.PI / 2 : p.dir === 3 ? Math.PI / 2 : p.dir === 1 ? 0 : 0;
          const prog = 1 - p.swing / 0.22;
          ctx.strokeStyle = 'rgba(255,255,255,' + (0.75 * (1 - prog)) + ')';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, 17, ang - 1.1 + prog * 1.4, ang - 1.1 + prog * 1.4 + 0.9);
          ctx.stroke();
        }
        ctx.fillStyle = '#c8ccd4';
        ctx.fillRect(6, -12, 2, 12);
        ctx.fillStyle = '#8a6a3a';
        ctx.fillRect(6, -1, 2, 3);
        ctx.restore();
      }
    }

    /* 无敌帧闪烁 */
    if (p.invuln > 0 && Math.floor(p.invuln * 18) % 2 === 0) {
      ctx.globalAlpha = 0.5;
      ctx.drawImage(tex, dx, dy);
      ctx.globalAlpha = 1;
    }

    /* 状态图标 */
    if (p.burn > 0) {
      ctx.fillStyle = 'rgba(240,120,40,0.6)';
      ctx.fillRect(dx + 4, dy + 2, 8, 10);
    }
    if (p.chill > 0) {
      ctx.fillStyle = 'rgba(120,200,240,0.5)';
      ctx.fillRect(dx + 4, dy + 4, 8, 8);
    }
  };

  R.drawMonster = function (G, m) {
    const ctx = R.ctx;
    if (m.dead) {
      /* 死亡淡出 */
      const t = m.deadT;
      if (t > 0.6) return;
      ctx.globalAlpha = 1 - t / 0.6;
    }
    if (m.hurtFlash > 0 && Math.floor(m.hurtFlash * 24) % 2 === 0) ctx.globalAlpha = 0.55;
    if (m.spawnT > 0) ctx.globalAlpha = 0.55;

    /* 影子 */
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(Math.round(m.x + m.w / 2 - m.w / 2), Math.round(m.y + m.h - 2), m.w, 2);

    const frame = m.state === 'chase' ? (Math.floor(R.time * 7) % 4 < 2 ? 1 : 2) : 0;
    let tex = Sprites.monsterTex(m.kind, m.dir, frame);
    if (m.state === 'windup') {
      /* 起手闪烁 */
      const f2 = Math.floor(m.hurtFlash * 30) % 2 === 0 ? 0 : 1;
      tex = Sprites.monsterTex(m.kind, m.dir, f2);
    }
    const scale = m.def.boss ? 1.6 : 1;
    const w = 16 * scale, h = 24 * scale;
    const dx = Math.round(m.centerX() - w / 2);
    const dy = Math.round(m.y + m.h - h);
    ctx.drawImage(tex, dx, dy, w, h);

    /* Boss 血条 */
    if (m.def.boss && !m.dead) {
      const bw = 46, bh = 4;
      const bx = Math.round(m.centerX() - bw / 2), by = dy - 8;
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
      ctx.fillStyle = '#8a2a3a';
      ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = '#e04a5a';
      ctx.fillRect(bx, by, Math.round(bw * Math.max(0, m.hp / m.maxHp)), bh);
    }

    /* 普通怪血条 */
    if (!m.def.boss && !m.dead && m.hp < m.maxHp) {
      const bw = 16, bh = 2;
      const bx = Math.round(m.centerX() - bw / 2), by = dy - 4;
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = '#e04a5a';
      ctx.fillRect(bx, by, Math.round(bw * Math.max(0, m.hp / m.maxHp)), bh);
    }

    ctx.globalAlpha = 1;
  };

  /* ---------- 粒子 ---------- */
  R.drawParticles = function (G) {
    const ctx = R.ctx;
    for (const pt of G.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.max);
      ctx.fillStyle = pt.color;
      const s = Math.max(1, Math.round(pt.size));
      ctx.fillRect(Math.round(pt.x), Math.round(pt.y), s, s);
    }
    ctx.globalAlpha = 1;
  };

  /* ---------- 飘字 ---------- */
  R.drawFloaters = function (G) {
    const ctx = R.ctx;
    for (const f of G.floaters) {
      ctx.globalAlpha = Math.min(1, f.life * 2);
      const w = U.pixelTextWidth(f.text, 1);
      U.pixelText(ctx, f.text, Math.round(f.x - w / 2), Math.round(f.y), f.color, 1);
    }
    ctx.globalAlpha = 1;
  };

  /* ---------- 天气粒子 ---------- */
  R.drawWeather = function (G, dt) {
    const ctx = R.ctx, c = R.canvas;
    const w = DATA.WEATHERS[G.time.weather];
    if (!w) return;

    if (w.rain || w.snow) {
      const n = w.rain ? Math.floor(60 * Math.min(1.6, w.rain)) : 50;
      while (R.weatherParticles.length < n) {
        R.weatherParticles.push({
          x: U.rand(0, c.width), y: U.rand(0, c.height),
          vx: w.rain ? U.rand(-1.5, -0.3) : U.rand(-0.4, 0.4),
          vy: w.rain ? U.rand(3.5, 6) : U.rand(0.5, 1.3),
          snow: !!w.snow
        });
      }
      ctx.fillStyle = w.snow ? 'rgba(255,255,255,0.75)' : 'rgba(180,210,240,0.55)';
      for (const pt of R.weatherParticles) {
        pt.x += pt.vx * dt * 60;
        pt.y += pt.vy * dt * 60;
        if (pt.y > c.height) { pt.y = -4; pt.x = U.rand(0, c.width); }
        if (pt.x < -4) pt.x = c.width + 4;
        if (pt.x > c.width + 4) pt.x = -4;
        if (pt.snow) {
          ctx.fillRect(Math.round(pt.x), Math.round(pt.y), 1, 1);
        } else {
          ctx.fillRect(Math.round(pt.x), Math.round(pt.y), 1, 3);
        }
      }
    } else if (R.weatherParticles.length) {
      R.weatherParticles.length = 0;
    }

    /* 闪电 */
    if (w.lightning && Math.random() < dt * 0.12) R.lightning = 0.18;
    if (R.lightning > 0) {
      R.lightning -= dt;
      ctx.fillStyle = 'rgba(255,255,255,' + (R.lightning * 2.4) + ')';
      ctx.fillRect(0, 0, c.width, c.height);
    }
  };

  /* ---------- 光照覆盖 ---------- */
  R.drawLight = function (G) {
    const ctx = R.ctx, c = R.canvas;
    const world = G.world;
    let tint = null;

    if (world.kind === 'farm') {
      const amb = R.ambient(G.time.hour);
      tint = { r: amb.r, g: amb.g, b: amb.b, a: amb.a };
      const season = DATA.SEASONS[G.time.season];
      tint.a += season.tintAmt;
    } else {
      /* 地牢：固定黑暗 + 火把光 */
      tint = { r: 10, g: 12, b: 26, a: 0.50 };
    }

    const wt = R.weatherTint(G.time.weather);
    if (wt && world.kind === 'farm') {
      tint.r = (tint.r + wt.r) / 2; tint.g = (tint.g + wt.g) / 2; tint.b = (tint.b + wt.b) / 2;
      tint.a = Math.max(tint.a, wt.a);
    }

    if (tint) {
      ctx.fillStyle = 'rgba(' + Math.round(tint.r) + ',' + Math.round(tint.g) + ',' + Math.round(tint.b) + ',' + tint.a.toFixed(3) + ')';
      ctx.fillRect(0, 0, c.width, c.height);
    }

    /* 火把光源（地牢 + 夜晚农场） */
    const torchList = [];
    const T = World.TILE;
    const x0 = Math.max(0, Math.floor(R.cam.x / T) - 2);
    const y0 = Math.max(0, Math.floor(R.cam.y / T) - 2);
    const x1 = Math.min(world.w - 1, Math.ceil((R.cam.x + c.width) / T) + 2);
    const y1 = Math.min(world.h - 1, Math.ceil((R.cam.y + c.height) / T) + 2);
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        if (world.grid.get(x, y) === 'torch_wall') torchList.push({ x: x * T + 8, y: y * T + 8 });
      }
    }
    if (torchList.length) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const t of torchList) {
        const sx = Math.round(t.x - R.cam.x), sy = Math.round(t.y - R.cam.y);
        const flick = 0.85 + Math.sin(R.time * 9 + t.x) * 0.15;
        const grad = ctx.createRadialGradient(sx, sy, 0, sx, sy, 46 * flick);
        grad.addColorStop(0, 'rgba(255,200,110,0.55)');
        grad.addColorStop(1, 'rgba(255,180,80,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(sx - 50, sy - 50, 100, 100);
      }
      ctx.restore();
    }

    /* 玩家手提光 */
    if (world.kind === 'dungeon') {
      const p = G.player;
      const sx = Math.round(p.centerX() - R.cam.x), sy = Math.round(p.centerY() - R.cam.y);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const grad = ctx.createRadialGradient(sx, sy, 0, sx, sy, 86);
      grad.addColorStop(0, 'rgba(255,244,210,0.46)');
      grad.addColorStop(0.45, 'rgba(255,235,190,0.22)');
      grad.addColorStop(1, 'rgba(255,240,200,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(sx - 90, sy - 90, 180, 180);
      ctx.restore();
    }
  };

  /* ---------- 屏幕覆盖提示 ---------- */
  R.drawOverlays = function (G) {
    const ctx = R.ctx, c = R.canvas;
    if (G.bossBar && G.bossBar.hp > 0) {
      const bw = Math.min(220, c.width - 40), bh = 8;
      const bx = Math.round((c.width - bw) / 2), by = 6;
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.fillRect(bx - 2, by - 2, bw + 4, bh + 4);
      ctx.fillStyle = '#5a1f2a';
      ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = '#d84a5a';
      ctx.fillRect(bx, by, Math.round(bw * G.bossBar.hp), bh);
      U.pixelText(ctx, G.bossBar.name, bx + 2, by + bh + 3, '#ffd0d8', 1);
    }
    if (G.targetInfo) {
      const info = G.targetInfo;
      const w = U.pixelTextWidth(info, 1);
      U.pixelText(ctx, info, Math.round((c.width - w) / 2), c.height - 12, '#ffe08a', 1);
    }
  };

  root.Render = R;
})(typeof window !== 'undefined' ? window : globalThis);
