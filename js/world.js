/* ============================================================
 * world.js — 世界生成与地块查询
 *   Farm   : 农场（草地、房屋、商店、农田、池塘、树林、裂隙）
 *   Dungeon: 随机地牢（房间 + 走廊 + 陷阱 + 宝箱 + Boss 房）
 * ============================================================ */
(function (root) {
  'use strict';

  const U = root.U, DATA = root.DATA;
  const W = {};

  W.TILE = 16;              // 每格世界像素
  W.FARM_W = 80;
  W.FARM_H = 60;
  W.DUN_W = 64;
  W.DUN_H = 60;

  /* ---------- 通用：网格容器 ---------- */
  function Grid(w, h, fill) {
    this.w = w; this.h = h;
    this.cells = new Array(w * h);
    for (let i = 0; i < w * h; i++) this.cells[i] = fill;
  }
  Grid.prototype.get = function (x, y) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return 'bedrock';
    return this.cells[y * this.w + x];
  };
  Grid.prototype.set = function (x, y, v) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    this.cells[y * this.w + x] = v;
  };
  Grid.prototype.fillRect = function (x, y, w, h, v) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.set(i, j, v);
  };
  W.Grid = Grid;

  /* ============================================================
   *  农场生成
   * ============================================================ */
  W.genFarm = function (seed) {
    const rng = U.RNG('farm-' + seed);
    const g = new Grid(W.FARM_W, W.FARM_H, 'grass');

    /* --- 中央农田（可扩建），初始 12×8 --- */
    const farm = {
      x0: 26, y0: 24, w: 12, h: 8,
      level: 1,             // 扩建等级
      plots: {}             // "x,y" -> {crop,stage,watered,dead}
    };
    W.farmLayout = farm;

    /* 农田底土 */
    g.fillRect(farm.x0, farm.y0, farm.w, farm.h, 'soil');

    /* --- 房屋（玩家出生点）--- */
    const hx = 8, hy = 34, hw = 12, hh = 10;
    g.fillRect(hx, hy, hw, hh, 'plank_wall');
    g.fillRect(hx + 1, hy + 1, hw - 2, hh - 2, 'wood_floor');
    g.set(hx + 5, hy + hh - 1, 'door');
    g.set(hx + 2, hy + 2, 'bed');
    g.set(hx + 4, hy + 2, 'workbench');
    g.set(hx + 5, hy + 2, 'furnace');
    g.set(hx + 8, hy + 2, 'chest_block');
    g.set(hx + 3, hy + 3, 'torch_wall');
    g.set(hx + 8, hy + 3, 'torch_wall');
    g.set(hx + 9, hy + hh - 2, 'window');
    g.set(hx + 2, hy + hh - 2, 'window');
    /* 屋顶装饰 */
    g.fillRect(hx - 1, hy - 1, hw + 2, 1, 'roof');
    W.house = { x: hx, y: hy, w: hw, h: hh, spawn: { x: hx + 5, y: hy + 6 } };

    /* --- 商店 --- */
    const sx = 54, sy = 12, sw = 11, sh = 9;
    g.fillRect(sx, sy, sw, sh, 'plank_wall');
    g.fillRect(sx + 1, sy + 1, sw - 2, sh - 2, 'wood_floor');
    g.set(sx + 5, sy + sh - 1, 'door');
    g.set(sx + 4, sy + 2, 'shop_counter');
    g.set(sx + 6, sy + 2, 'shop_counter');
    g.set(sx + 5, sy + 3, 'torch_wall');
    g.fillRect(sx - 1, sy - 1, sw + 2, 1, 'roof');
    W.shop = { x: sx, y: sy, w: sw, h: sh, counter: { x: sx + 5, y: sy + 4 } };

    /* --- 水井 --- */
    g.fillRect(18, 12, 3, 3, 'stone_wall');
    g.set(19, 13, 'water');
    W.well = { x: 19, y: 13 };

    /* --- 池塘 --- */
    const px = 58, py = 40, pr = 6;
    for (let j = -pr; j <= pr; j++) {
      for (let i = -pr; i <= pr; i++) {
        const d = Math.sqrt(i * i + j * j);
        if (d <= pr - 0.4 + rng.range(-0.5, 0.5)) {
          const tx = px + i, ty = py + j;
          if (g.get(tx, ty) === 'grass') g.set(tx, ty, 'water');
        }
      }
    }
    W.pond = { x: px, y: py, r: pr };

    /* --- 裂隙（进入地牢）--- */
    const rx = 68, ry = 26;
    g.set(rx, ry, 'rift');
    g.set(rx + 1, ry, 'rift');
    g.set(rx, ry + 1, 'rift');
    g.set(rx + 1, ry + 1, 'rift');
    W.rift = { x: rx, y: ry };

    /* --- 道路：房屋 → 农田 → 商店 → 裂隙 --- */
    const path = (x1, y1, x2, y2) => {
      let x = x1, y = y1;
      while (x !== x2) { if (g.get(x, y) === 'grass') g.set(x, y, 'path'); x += U.sgn(x2 - x); }
      while (y !== y2) { if (g.get(x, y) === 'grass') g.set(x, y, 'path'); y += U.sgn(y2 - y); }
    };
    path(20, 40, farm.x0 + 2, farm.y0 + farm.h);
    path(farm.x0 + farm.w - 2, farm.y0 + 2, sx + 5, sy + sh);
    path(sx + 8, sy + sh, rx, ry + 3);
    path(rx, ry + 3, 19, 14);

    /* --- 树林 / 石头 / 花草散布 --- */
    const scatter = (n, tile, chanceSolid, nearFarm) => {
      for (let i = 0; i < n; i++) {
        const x = rng.int(3, W.FARM_W - 4), y = rng.int(3, W.FARM_H - 4);
        if (g.get(x, y) !== 'grass') continue;
        if (nearFarm && x > farm.x0 - 4 && x < farm.x0 + farm.w + 4 && y > farm.y0 - 4 && y < farm.y0 + farm.h + 4) continue;
        if (rng.chance(chanceSolid)) {
          const h = rng.int(1, 3);
          for (let k = 0; k < h; k++) {
            if (k === 0) { g.set(x, y, 'log'); }
            else { const lx = x + rng.int(-1, 1), ly = y + k; if (g.get(lx, ly) === 'grass') g.set(lx, ly, 'leaf'); }
          }
          /* 树冠 */
          for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
            const lx = x + i, ly = y - 2 + j;
            if (g.get(lx, ly) === 'grass' && rng.chance(0.75)) g.set(lx, ly, 'leaf');
          }
        } else {
          g.set(x, y, tile);
        }
      }
    };
    scatter(46, 'bush', 0.45, true);
    scatter(22, 'rock', 1, true);
    scatter(90, 'flower', 0, false);
    scatter(55, 'herb', 0, false);

    /* 农田边界栅栏（随扩建变化，运行时重建） */
    W.buildFarmFence = function (farmRef) {
      const f = farmRef || W.farmLayout;
      /* 清除旧栅栏（含上一轮扩建留下的） */
      for (let y = f.y0 - 4; y < f.y0 + f.h + 4; y++) {
        for (let x = f.x0 - 4; x < f.x0 + f.w + 4; x++) {
          if (g.get(x, y) === 'fence') g.set(x, y, 'path');
        }
      }
      const x1 = f.x0 + f.w - 1, y1 = f.y0 + f.h - 1;
      const canFence = (x, y) => {
        const t = g.get(x, y);
        return t === 'grass' || t === 'path' || t === 'soil';
      };
      for (let x = f.x0 - 1; x <= x1 + 1; x++) {
        if (canFence(x, f.y0 - 1)) g.set(x, f.y0 - 1, 'fence');
        if (canFence(x, y1 + 1)) g.set(x, y1 + 1, 'fence');
      }
      for (let y = f.y0 - 1; y <= y1 + 1; y++) {
        if (canFence(f.x0 - 1, y)) g.set(f.x0 - 1, y, 'fence');
        if (canFence(x1 + 1, y)) g.set(x1 + 1, y, 'fence');
      }
    };

    /* 农田外围铺一圈土路，避免草地直接贴栅栏 */
    g.fillRect(farm.x0 - 1, farm.y0 - 1, farm.w + 2, 1, 'path');
    g.fillRect(farm.x0 - 1, farm.y0 + farm.h, farm.w + 2, 1, 'path');
    g.fillRect(farm.x0 - 1, farm.y0, 1, farm.h, 'path');
    g.fillRect(farm.x0 + farm.w, farm.y0, 1, farm.h, 'path');
    W.buildFarmFence(farm);

    /* 商店柜台旁放一块告示牌，作为交互提示 */
    g.set(sx + 5, sy + 4, 'sign');

    return {
      kind: 'farm',
      grid: g,
      w: W.FARM_W, h: W.FARM_H,
      farm: farm,
      house: { x: hx, y: hy, w: hw, h: hh, spawn: { x: hx + 5, y: hy + 6 } },
      shop: { x: sx, y: sy, w: sw, h: sh, counterX: sx + 5, counterY: sy + 4 },
      rift: { x: rx, y: ry },
      well: { x: 19, y: 13 },
      spawn: { x: hx + 5, y: hy + 6 }
    };
  };

  /* ============================================================
   *  地牢生成：房间 + 走廊
   * ============================================================ */
  W.genDungeon = function (floor, seed) {
    const rng = U.RNG('dun-' + floor + '-' + seed);
    const theme = DATA.FLOORS[floor - 1];
    const g = new Grid(W.DUN_W, W.DUN_H, theme.wall);
    const rooms = [];
    const targetRooms = 8 + Math.min(floor, 4);

    /* --- 放置房间 --- */
    let guard = 0;
    while (rooms.length < targetRooms && guard < 500) {
      guard++;
      const w = rng.int(6, 11), h = rng.int(5, 9);
      const x = rng.int(2, W.DUN_W - w - 3), y = rng.int(2, W.DUN_H - h - 3);
      const r = { x, y, w, h, cx: x + (w >> 1), cy: y + (h >> 1), id: rooms.length };
      let ok = true;
      for (const o of rooms) {
        if (r.x - 2 < o.x + o.w && r.x + r.w + 2 > o.x && r.y - 2 < o.y + o.h && r.y + r.h + 2 > o.y) { ok = false; break; }
      }
      if (!ok) continue;
      r.kind = 'normal';
      rooms.push(r);
    }

    /* --- 标记房间类型 --- */
    /* 入口房：离左上角最近的房间 */
    let entry = rooms[0], best = Infinity;
    for (const r of rooms) { const d = r.cx * r.cx + r.cy * r.cy; if (d < best) { best = d; entry = r; } }
    entry.kind = 'entry';

    /* 最远的房间 → 下行阶梯 */
    let far = entry, fbest = -1;
    for (const r of rooms) {
      if (r === entry) continue;
      const d = Math.abs(r.cx - entry.cx) + Math.abs(r.cy - entry.cy);
      if (d > fbest) { fbest = d; far = r; }
    }
    far.kind = 'exit';

    /* 宝藏房：离入口第二远的普通房 */
    const normals = rooms.filter((r) => r.kind === 'normal');
    if (normals.length) {
      normals.sort((a, b) => (Math.abs(b.cx - entry.cx) + Math.abs(b.cy - entry.cy)) - (Math.abs(a.cx - entry.cx) + Math.abs(a.cy - entry.cy)));
      normals[0].kind = 'treasure';
    }

    /* Boss 房：第 5 层，最大房间 */
    if (theme.boss) {
      let big = rooms[0];
      for (const r of rooms) if (r.w * r.h > big.w * big.h && r.kind === 'normal') big = r;
      big.kind = 'boss';
    }

    /* --- 挖房间 --- */
    for (const r of rooms) {
      g.fillRect(r.x, r.y, r.w, r.h, theme.floorT);
      /* 房间边缘装饰：火把 */
      const torchChance = 0.32;
      for (let x = r.x; x < r.x + r.w; x++) {
        for (let y = r.y; y < r.y + r.h; y++) {
          const edge = (x === r.x || x === r.x + r.w - 1 || y === r.y || y === r.y + r.h - 1);
          if (edge && rng.chance(torchChance)) g.set(x, y, 'torch_wall');
        }
      }
    }

    /* --- 连通：生成树 + 额外环 --- */
    const corridor = (a, b) => {
      const horizFirst = rng.chance(0.5);
      let x = a.cx, y = a.cy;
      const stepX = () => { while (x !== b.cx) { if (g.get(x, y) === theme.wall) g.set(x, y, theme.floorT); x += U.sgn(b.cx - x); } };
      const stepY = () => { while (y !== b.cy) { if (g.get(x, y) === theme.wall) g.set(x, y, theme.floorT); y += U.sgn(b.cy - y); } };
      if (horizFirst) { stepX(); stepY(); } else { stepY(); stepX(); }
    };
    const connected = [entry];
    const rest = rooms.filter((r) => r !== entry);
    while (connected.length < rooms.length) {
      let bi = 0, bj = 1, bd = Infinity;
      for (let i = 0; i < connected.length; i++) {
        for (let j = 0; j < rest.length; j++) {
          if (rest[j] === undefined) continue;
          const d = Math.abs(connected[i].cx - rest[j].cx) + Math.abs(connected[i].cy - rest[j].cy);
          if (d < bd) { bd = d; bi = i; bj = j; }
        }
      }
      const c = connected[bi], n = rest[bj];
      if (n === undefined) break;
      corridor(c, n);
      connected.push(n);
      rest[bj] = undefined;
    }
    /* 额外连几条，制造环路 */
    for (let i = 0; i < Math.min(3, rooms.length); i++) {
      const a = rng.pick(rooms), b = rng.pick(rooms);
      if (a !== b) corridor(a, b);
    }

    /* --- 门槛：把墙替换成地面以便走出房间（走廊已自然连接）--- */

    /* --- 阶梯（下行）--- */
    const exitRoom = rooms.find((r) => r.kind === 'exit');
    g.set(exitRoom.cx, exitRoom.cy, 'stairs');

    /* --- 入口符文（返回农场）--- */
    g.set(entry.cx, entry.cy, 'rune');

    /* --- 宝藏房 --- */
    const treasureRoom = rooms.find((r) => r.kind === 'treasure');
    let chestTile = null;
    let keyChest = null;
    if (treasureRoom) {
      g.set(treasureRoom.x + 1, treasureRoom.y + 1, 'crate');
      chestTile = { x: treasureRoom.x + 1, y: treasureRoom.y + 1 };
      /* 宝库钥匙放在另一个箱子里，确保封印门可被打开 */
      keyChest = { x: treasureRoom.x + treasureRoom.w - 2, y: treasureRoom.y + treasureRoom.h - 2 };
      g.set(keyChest.x, keyChest.y, 'crate');
    }

    /* --- Boss 房：中央 Boss 祭坛 --- */
    const bossRoom = rooms.find((r) => r.kind === 'boss');
    if (bossRoom) {
      g.set(bossRoom.cx, bossRoom.cy, 'rubble');
      g.set(bossRoom.cx - 1, bossRoom.cy, 'torch_wall');
      g.set(bossRoom.cx + 1, bossRoom.cy, 'torch_wall');
    }

    /* --- 环境危害 --- */
    const hazard = theme.hazard;
    if (hazard) {
      for (const r of rooms) {
        if (r.kind === 'entry') continue;
        for (let x = r.x + 1; x < r.x + r.w - 1; x++) {
          for (let y = r.y + 1; y < r.y + r.h - 1; y++) {
            if (rng.chance(0.08)) g.set(x, y, hazard === 'lava' ? 'lava' : 'ice');
          }
        }
      }
    }

    /* --- 尖刺陷阱 --- */
    for (let i = 0; i < 6 + floor * 2; i++) {
      const r = rng.pick(rooms);
      if (r.kind === 'entry') continue;
      g.set(rng.int(r.x + 1, r.x + r.w - 2), rng.int(r.y + 1, r.y + r.h - 2), 'spikes');
    }

    /* --- 封印门（第 2 层起，宝藏房外围）--- */
    let lockedDoor = null;
    if (treasureRoom && floor >= 2) {
      const side = rng.pick(['top', 'bottom', 'left', 'right']);
      let dx = treasureRoom.cx, dy = treasureRoom.y;
      if (side === 'top') dy = treasureRoom.y - 1;
      if (side === 'bottom') dy = treasureRoom.y + treasureRoom.h - 1;
      if (side === 'left') dx = treasureRoom.x - 1;
      if (side === 'right') dx = treasureRoom.x + treasureRoom.w - 1;
      g.set(dx, dy, 'locked_door');
      lockedDoor = { x: dx, y: dy };
    }

    /* --- 怪物刷新点 --- */
    const spawns = [];
    for (const r of rooms) {
      if (r.kind === 'entry') continue;
      const n = 1 + Math.floor(r.w * r.h / 22);
      for (let i = 0; i < n; i++) {
        spawns.push({
          x: rng.range(r.x + 1, r.x + r.w - 1),
          y: rng.range(r.y + 1, r.y + r.h - 1)
        });
      }
    }

    /* --- 箱子（分散）--- */
    const chests = [];
    const chestCount = 3 + floor;
    for (let i = 0; i < chestCount; i++) {
      const r = rng.pick(rooms.filter((x) => x.kind !== 'entry'));
      if (!r) break;
      const cx = rng.int(r.x + 1, r.x + r.w - 2), cy = rng.int(r.y + 1, r.y + r.h - 2);
      if (g.get(cx, cy) !== theme.floorT) continue;
      g.set(cx, cy, 'crate');
      chests.push({ x: cx, y: cy });
    }
    if (chestTile) chests.push(chestTile);
    if (keyChest) chests.push(keyChest);

    /* --- 战利品表（按层）--- */
    const lootTable = [
      ['stick', 3, 6], ['coal', 2, 5], ['cobble', 4, 9], ['leather', 1, 2], ['slime_gel', 1, 3],
      ['iron_ore', 1, 3], ['bone', 1, 3], ['silk', 1, 2], ['herb', 1, 3], ['ember', 1, 2],
      ['frost', 1, 2], ['essence', 1, 2], ['gold_ore', 1, 2], ['health_potion', 1, 2]
    ];
    /* 钥匙箱单独存放 loot 标记 */
    const keyChests = keyChest ? [keyChest] : [];

    return {
      kind: 'dungeon',
      floor: floor,
      grid: g,
      w: W.DUN_W, h: W.DUN_H,
      rooms: rooms,
      theme: theme,
      entry: entry,
      exitRoom: exitRoom,
      bossRoom: bossRoom,
      chests: chests,
      keyChests: keyChests,
      lockedDoor: lockedDoor,
      spawns: rng.shuffle(spawns),
      lootTable: lootTable,
      spawn: { x: entry.cx + 0.5, y: entry.cy + 0.5 },
      monsterKinds: theme.monsters,
      monsterCount: theme.count
    };
  };

  /* ============================================================
   *  查询工具
   * ============================================================ */
  W.solid = function (world, x, y) {
    const t = world.grid.get(x, y);
    const def = DATA.TILES[t];
    return def ? !!def.solid : true;
  };
  W.tileAt = function (world, px, py) {
    return world.grid.get(Math.floor(px / W.TILE), Math.floor(py / W.TILE));
  };
  /** 实体是否与墙重叠 */
  W.collide = function (world, x, y, w, h) {
    const x0 = Math.floor(x / W.TILE), x1 = Math.floor((x + w - 1) / W.TILE);
    const y0 = Math.floor(y / W.TILE), y1 = Math.floor((y + h - 1) / W.TILE);
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        if (W.solid(world, tx, ty)) return true;
      }
    }
    return false;
  };
  /** 沿轴滑动移动 */
  W.moveEntity = function (world, e, dx, dy) {
    if (dx) {
      if (!W.collide(world, e.x + dx, e.y, e.w, e.h)) e.x += dx;
      else {
        /* 尝试小步逼近，避免卡住 */
        const step = dx > 0 ? 1 : -1;
        for (let i = 0; i < Math.abs(dx); i++) {
          if (W.collide(world, e.x + step, e.y, e.w, e.h)) break;
          e.x += step;
        }
      }
    }
    if (dy) {
      if (!W.collide(world, e.x, e.y + dy, e.w, e.h)) e.y += dy;
      else {
        const step = dy > 0 ? 1 : -1;
        for (let i = 0; i < Math.abs(dy); i++) {
          if (W.collide(world, e.x, e.y + step, e.w, e.h)) break;
          e.y += step;
        }
      }
    }
  };
  /** 从 (x,y) 找最近空地 */
  W.findFree = function (world, x, y) {
    if (!W.collide(world, x * W.TILE + 2, y * W.TILE + 2, 12, 12)) return { x, y };
    for (let r = 1; r < 12; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
          const nx = x + dx, ny = y + dy;
          if (!W.collide(world, nx * W.TILE + 2, ny * W.TILE + 2, 12, 12)) return { x: nx, y: ny };
        }
      }
    }
    return { x, y };
  };
  /** 视线判定（Bresenham），用于战斗与刷怪 */
  W.lineOfSight = function (world, x0, y0, x1, y1) {
    x0 = Math.floor(x0 / W.TILE); y0 = Math.floor(y0 / W.TILE);
    x1 = Math.floor(x1 / W.TILE); y1 = Math.floor(y1 / W.TILE);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (let guard = 0; guard < 400; guard++) {
      if (x0 === x1 && y0 === y1) return true;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
      if (x0 === x1 && y0 === y1) return true;
      const def = DATA.TILES[world.grid.get(x0, y0)];
      if (def && def.opaque) return false;
    }
    return false;
  };

  root.World = W;
})(typeof window !== 'undefined' ? window : globalThis);
