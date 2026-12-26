/* ============================================================
 * farming.js — 农场经营核心
 *   开垦 / 种植 / 生长 / 浇水 / 收获 / 售卖 / 扩建
 *   作物生长受 季节 + 天气 + 浇水 共同影响
 * ============================================================ */
(function (root) {
  'use strict';

  const U = root.U, DATA = root.DATA, World = root.World;
  const F = {};

  /* 生长阶段的可视化：每阶段所需天数与外观比例 */
  F.STAGE_DAYS = 1;

  /* ============================================================
   *  地块存取
   * ============================================================ */
  F.key = function (x, y) { return x + ',' + y; };

  F.getPlot = function (world, x, y) {
    const p = world.farm.plots[F.key(x, y)];
    return p || null;
  };

  F.setPlot = function (world, x, y, obj) {
    if (obj === null) delete world.farm.plots[F.key(x, y)];
    else world.farm.plots[F.key(x, y)] = obj;
  };

  /** 目标地块是否在已开垦农田范围内 */
  F.inFarmArea = function (world, x, y) {
    const f = world.farm;
    return x >= f.x0 && y >= f.y0 && x < f.x0 + f.w && y < f.y0 + f.h;
  };

  /* ============================================================
   *  交互动作（每个都返回结果文案）
   * ============================================================ */

  /** 开垦：草地/泥土 → 耕地 */
  F.till = function (G, world, x, y) {
    const tile = world.grid.get(x, y);
    const def = DATA.TILES[tile];
    if (!def) return { ok: false, msg: '这里无法开垦' };
    if (tile === 'farmland' || tile === 'wetland') return { ok: false, msg: '这里已经是耕地了' };
    if (!F.inFarmArea(world, x, y)) return { ok: false, msg: '只能在农田范围内开垦' };
    if (def.tool !== 'hoe') return { ok: false, msg: '这里无法开垦（需要' + def.name + '）' };
    if (!G.hasTool('hoe')) return { ok: false, msg: '需要一把锄头' };

    world.grid.set(x, y, 'farmland');
    F.setPlot(world, x, y, { crop: null, stage: 0, watered: false, dead: false, plantedDay: 0 });
    G.playerStats.stats.tilled++;
    return { ok: true, msg: '开垦完成', tile: 'farmland' };
  };

  /** 种植：耕地 + 手中种子 */
  F.plant = function (G, world, x, y) {
    const plot = F.getPlot(world, x, y);
    const tile = world.grid.get(x, y);
    if (!plot) return { ok: false, msg: '需要先用锄头开垦' };
    if (plot.crop) return { ok: false, msg: '这块地已经种了东西' };
    if (tile !== 'farmland' && tile !== 'wetland') return { ok: false, msg: '这里不能种植' };

    const seedId = G.hotbarSelectedItem();
    if (!seedId) return { ok: false, msg: '请先在快捷栏选择一颗种子' };
    const seed = DATA.ITEMS[seedId];
    if (!seed || seed.kind !== 'seed') return { ok: false, msg: '选中的不是种子' };

    const crop = DATA.CROPS[seed.crop];
    if (!crop) return { ok: false, msg: '无效的种子' };

    /* 存字符串键，保证存档 JSON 序列化后仍可还原 */
    plot.crop = seed.crop;
    plot.stage = 0;
    plot.dead = false;
    plot.watered = tile === 'wetland';
    plot.plantedDay = G.time.day;
    plot.regrow = 0;
    G.removeItem(seedId, 1);
    G.playerStats.stats.planted++;
    G.dirtyPlots = true;
    return { ok: true, msg: '种下了' + crop.name + '（' + crop.season.join('/') + '季）' };
  };

  /** 浇水 */
  F.water = function (G, world, x, y) {
    const tile = world.grid.get(x, y);
    if (tile !== 'farmland' && tile !== 'wetland') return { ok: false, msg: '这里不需要浇水' };
    if (tile === 'wetland') return { ok: false, msg: '这里已经湿了' };
    const plot = F.getPlot(world, x, y);
    if (!plot) return { ok: false, msg: '这里还没有开垦' };

    const can = G.getWateringCan();
    if (!can) return { ok: false, msg: '需要一把水壶' };
    if (G.waterLeft <= 0) { G.toast('水壶空了，去水井或池塘装水', '#7fd0f0'); return { ok: false, msg: '' }; }

    world.grid.set(x, y, 'wetland');
    plot.watered = true;
    G.waterLeft--;
    G.playerStats.stats.watered++;
    G.dirtyPlots = true;
    /* 范围内自动浇水（金水壶 3 格范围） */
    if (can.tier >= 3) {
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]];
      for (const d of dirs) {
        const nx = x + d[0], ny = y + d[1];
        if (world.grid.get(nx, ny) === 'farmland' && G.waterLeft > 0) {
          world.grid.set(nx, ny, 'wetland');
          const np = F.getPlot(world, nx, ny);
          if (np) np.watered = true;
          G.waterLeft--;
        }
      }
    }
    return { ok: true, msg: '浇好水了（剩余 ' + G.waterLeft + '）' };
  };

  /** 收获 */
  F.harvest = function (G, world, x, y) {
    const plot = F.getPlot(world, x, y);
    if (!plot || !plot.crop) return { ok: false, msg: '这里没有可收获的作物' };
    const crop = DATA.CROPS[plot.crop];
    if (!crop) return { ok: false, msg: '这里没有可收获的作物' };
    if (plot.stage < crop.stages) return { ok: false, msg: crop.name + '还没成熟' };

    const qty = 1 + (Math.random() < 0.3 ? 1 : 0);
    G.addItem(crop.produce, qty);
    G.playerStats.stats.harvested++;
    G.playerStats.xp += 6;

    /* 镰刀额外产出 */
    if (G.equipped.tool && DATA.ITEMS[G.equipped.tool] && DATA.ITEMS[G.equipped.tool].tool === 'sickle' && Math.random() < 0.5) {
      G.addItem(crop.produce, 1);
    }
    /* 再生作物保留植株 */
    if (crop.regrow > 0) {
      plot.stage = Math.max(1, crop.stages - 2);
      plot.regrow = (plot.regrow || 0) + 1;
      if (plot.regrow > crop.regrow) { plot.crop = null; plot.stage = 0; }
    } else {
      plot.crop = null; plot.stage = 0;
    }
    G.dirtyPlots = true;
    return { ok: true, msg: '收获了 ' + crop.name + ' ×' + qty };
  };

  /** 使用肥料：立即推进一阶段 */
  F.fertilize = function (G, world, x, y) {
    const plot = F.getPlot(world, x, y);
    if (!plot || !plot.crop) return { ok: false, msg: '这里没有作物' };
    if (G.countItem('fert') < 1) return { ok: false, msg: '需要肥料' };
    const crop = DATA.CROPS[plot.crop];
    if (!crop) return { ok: false, msg: '这里没有作物' };
    if (plot.stage >= crop.stages) return { ok: false, msg: '已经成熟了' };
    plot.stage++;
    G.removeItem('fert', 1);
    G.dirtyPlots = true;
    return { ok: true, msg: crop.name + '成长了！' };
  };

  /* ============================================================
   *  每日生长推进
   * ============================================================ */
  F.advanceDay = function (G, world) {
    if (!world || world.kind !== 'farm') return [];
    const seasonKey = DATA.SEASONS[G.time.season].key;
    const weather = DATA.WEATHERS[G.time.weather];
    const grew = [];
    const f = world.farm;

    /* --- 第一步：浇水（洒水器 + 雨天），必须在生长判定之前 --- */
    if (G.playerStats.upgrades.can) {
      for (let y = f.y0; y < f.y0 + f.h; y++) {
        for (let x = f.x0; x < f.x0 + f.w; x++) {
          if (world.grid.get(x, y) !== 'sprinkler') continue;
          const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]];
          for (const d of dirs) {
            const nx = x + d[0], ny = y + d[1];
            if (world.grid.get(nx, ny) === 'farmland') {
              world.grid.set(nx, ny, 'wetland');
              const np = F.getPlot(world, nx, ny);
              if (np) np.watered = true;
            }
          }
        }
      }
    }
    if (weather.waterAll) {
      for (let y = f.y0; y < f.y0 + f.h; y++) {
        for (let x = f.x0; x < f.x0 + f.w; x++) {
          if (world.grid.get(x, y) === 'farmland') {
            world.grid.set(x, y, 'wetland');
            const np = F.getPlot(world, x, y);
            if (np) np.watered = true;
          }
        }
      }
    }

    /* --- 第二步：生长判定 --- */
    for (const k in world.farm.plots) {
      const p = world.farm.plots[k];
      if (!p.crop) continue;
      const crop = DATA.CROPS[p.crop];
      if (!crop) continue;
      const [px, py] = k.split(',').map(Number);
      const tile = world.grid.get(px, py);

      /* 季节不符 → 停止生长（不直接枯死，避免挫败感） */
      const inSeason = crop.season.indexOf(seasonKey) >= 0;
      /* 雪天冻结 */
      const frozen = weather.snow > 0;

      if (inSeason && !frozen && p.stage < crop.stages) {
        if (tile === 'wetland' || p.watered) {
          p.stage++;
          if (p.stage >= crop.stages) grew.push(crop.name);
        }
      }
      /* 收获后土壤恢复为耕地 */
      if (tile === 'wetland') {
        world.grid.set(px, py, 'farmland');
        p.watered = false;
      }
    }

    if (grew.length) G.toast('作物成熟了：' + Array.from(new Set(grew)).join('、'), '#8ee89a');
    return grew;
  };

  /* ============================================================
   *  天气与季节
   * ============================================================ */
  F.rollWeather = function (G) {
    const table = DATA.WEATHER_TABLE[DATA.SEASONS[G.time.season].key];
    let total = 0;
    for (const e of table) total += e[1];
    let r = Math.random() * total;
    for (const e of table) {
      r -= e[1];
      if (r <= 0) { G.time.weather = e[0]; return e[0]; }
    }
    G.time.weather = table[0][0];
    return G.time.weather;
  };

  F.advanceSeasonIfNeeded = function (G) {
    const season = DATA.SEASONS[G.time.season];
    if (G.time.dayInSeason > season.days) {
      G.time.dayInSeason = 1;
      G.time.season = (G.time.season + 1) % DATA.SEASONS.length;
      if (G.time.season === 0) G.time.year++;
      return true;
    }
    return false;
  };

  /** 当前季节可种植的作物列表 */
  F.seasonCrops = function (G) {
    const key = DATA.SEASONS[G.time.season].key;
    return Object.keys(DATA.CROPS).filter((k) => DATA.CROPS[k].season.indexOf(key) >= 0);
  };

  /* ============================================================
   *  农田扩建
   * ============================================================ */
  F.expandFarm = function (G, world) {
    if (!world || world.kind !== 'farm') return { ok: false, msg: '只能在农场扩建' };
    const f = world.farm;
    const lv = G.playerStats.upgrades.farm || 1;
    if (lv >= 4) return { ok: false, msg: '农田已扩到最大' };
    /* 扩展：宽 +3，高 +2 */
    const newW = f.w + 3, newH = f.h + 2;
    for (let y = f.y0; y < f.y0 + newH; y++) {
      for (let x = f.x0; x < f.x0 + newW; x++) {
        if (!F.inFarmArea(world, x, y)) {
          const t = world.grid.get(x, y);
          if (t === 'grass' || t === 'path' || t === 'soil' || t === 'fence') world.grid.set(x, y, 'soil');
        }
      }
    }
    f.w = newW; f.h = newH;
    G.playerStats.upgrades.farm = lv + 1;
    World.buildFarmFence(f);
    /* 重建外围土路 */
    G.dirtyPlots = true;
    return { ok: true, msg: '农田已扩建为 ' + f.w + '×' + f.h };
  };

  /* ============================================================
   *  商店：买卖
   * ============================================================ */
  F.buyPrice = function (itemId, G) {
    const it = DATA.ITEMS[itemId];
    if (!it) return 0;
    let p = it.buy;
    if (p === null || p === undefined) return null;  // 不售卖
    return Math.round(p);
  };

  F.sellPrice = function (itemId, G) {
    const it = DATA.ITEMS[itemId];
    if (!it) return 0;
    let p = it.sell || 0;
    if (p <= 0) return 0;
    /* 摊位等级提升售价 */
    p = Math.round(p * (1 + (G.playerStats.upgrades.sell || 0) * 0.15));
    return p;
  };

  root.Farming = F;
})(typeof window !== 'undefined' ? window : globalThis);
