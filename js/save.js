/* ============================================================
 * save.js — localStorage 存档
 * ============================================================ */
(function (root) {
  'use strict';

  const U = root.U, DATA = root.DATA, World = root.World;
  const S = {};

  const KEY = 'blockfarm_save_v1';

  S.hasSave = function () {
    try { return !!localStorage.getItem(KEY); } catch (e) { return false; }
  };

  S.save = function (G) {
    try {
      const g = G.farmWorld;
      const data = S.buildData(G);
      localStorage.setItem(KEY, JSON.stringify(data));
      if (root.UI) root.UI.toast('已保存游戏', '#8ee89a');
      return true;
    } catch (e) {
      if (root.UI) root.UI.toast('保存失败：' + e.message, '#ff9a6a');
      return false;
    }
  };

  S.buildData = function (G) {
    const g = G.farmWorld;
    return {
      v: 2,
      seed: G.seed,
      scene: G.scene,
      dungeonFloor: G.scene === 'dungeon' ? G.world.floor : 0,
      time: JSON.parse(JSON.stringify(G.time)),
      stats: JSON.parse(JSON.stringify(G.playerStats)),
      inv: G.inventory.slice(),
      invCount: G.inventoryCount.slice(),
      invSize: G.inventorySize,
      hotbar: G.hotbar.slice(),
      equipped: JSON.parse(JSON.stringify(G.equipped)),
      selectedSlot: G.selectedSlot,
      waterLeft: G.waterLeft || 0,
      /* 农场地图与作物（农场世界常驻，进出地牢不丢失） */
      farmCells: g ? Array.from(g.grid.cells) : null,
      farmW: g ? g.w : null,
      farmH: g ? g.h : null,
      farmPlots: g ? g.farm.plots : null,
      farmRect: g ? { x0: g.farm.x0, y0: g.farm.y0, w: g.farm.w, h: g.farm.h } : null,
      playerPos: G.player ? { x: G.player.x, y: G.player.y } : null,
      ts: Date.now()
    };
  };

  S.load = function (G) {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return false;
      const d = JSON.parse(raw);
      if (!d || (d.v !== 1 && d.v !== 2)) return false;

      G.seed = d.seed;
      G.time = Object.assign(G.time, d.time);
      G.playerStats = Object.assign(G.playerStats, d.stats);
      G.playerStats.upgrades = Object.assign({ farm: 1, bag: 1, can: 0, sell: 0 }, d.stats.upgrades || {});
      G.playerStats.stats = Object.assign(
        { tilled: 0, planted: 0, watered: 0, harvested: 0, sold: 0, mined: 0, killed: 0, dungeonEntered: 0, maxFloor: 0, bossKilled: 0, levelUps: 0 },
        d.stats.stats || {}
      );
      G.inventory = d.inv || [];
      G.inventoryCount = d.invCount || [];
      G.inventorySize = d.invSize || DATA.BALANCE.slotBase;
      G.hotbar = (d.hotbar && d.hotbar.length === 9) ? d.hotbar : new Array(9).fill(null);
      G.equipped = Object.assign({ weapon: null, armor: null, tool: null, accessory: null }, d.equipped || {});
      G.selectedSlot = d.selectedSlot || 0;
      G.waterLeft = d.waterLeft || 0;

      /* 重建农场 */
      const world = World.genFarm(G.seed);
      if (d.farmCells && d.farmW === world.w && d.farmH === world.h) {
        world.grid.cells = d.farmCells;
      }
      if (d.farmPlots) world.farm.plots = d.farmPlots;
      if (d.farmRect) {
        world.farm.x0 = d.farmRect.x0; world.farm.y0 = d.farmRect.y0;
        world.farm.w = d.farmRect.w; world.farm.h = d.farmRect.h;
      }
      G.farmWorld = world;
      G.world = world;
      G.scene = 'farm';
      G.monsters = []; G.projectiles = []; G.drops = []; G.particles = []; G.floaters = [];
      G.bossBar = null;

      const Entities = root.Entities;
      const px = d.playerPos ? d.playerPos.x : world.house.spawn.x * World.TILE;
      const py = d.playerPos ? d.playerPos.y : world.house.spawn.y * World.TILE;
      G.player = new Entities.Player(px, py);
      G.updateStats();

      /* 还原地牢场景 */
      if (d.scene === 'dungeon' && d.dungeonFloor) {
        G.enterDungeon(d.dungeonFloor);
      }
      return true;
    } catch (e) {
      if (root.UI) root.UI.toast('读取存档失败：' + e.message, '#ff9a6a');
      return false;
    }
  };

  S.clear = function () {
    try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
  };

  /* 自动存档：每天开始时静默保存 */
  let lastDay = -1;
  S.autoSave = function (G) {
    if (G.time.day === lastDay) return;
    lastDay = G.time.day;
    try {
      localStorage.setItem(KEY, JSON.stringify(S.buildData(G)));
    } catch (e) { /* ignore */ }
  };

  root.Save = S;
})(typeof window !== 'undefined' ? window : globalThis);
