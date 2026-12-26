/* ============================================================
 * game.js — 主循环与游戏状态
 *   状态机 / 背包 / 战斗调度 / 场景切换 / 昼夜推进 / 存档
 * ============================================================ */
(function (root) {
  'use strict';

  const U = root.U, DATA = root.DATA, World = root.World, Entities = root.Entities;
  const Farming = root.Farming, Sprites = root.Sprites, Input = root.Input, UI = root.UI, Render = root.Render;

  const G = {};

  /* ============================================================
   *  状态
   * ============================================================ */
  G.time = {
    day: 1, dayInSeason: 1, season: 0, year: 1,
    hour: DATA.BALANCE.startHour, minute: 0, weather: 'sunny'
  };

  G.playerStats = {
    hp: DATA.BALANCE.baseMaxHp, maxHp: DATA.BALANCE.baseMaxHp,
    mp: DATA.BALANCE.baseMaxMp, maxMp: DATA.BALANCE.baseMaxMp,
    stamina: DATA.BALANCE.baseMaxStamina, maxStamina: DATA.BALANCE.baseMaxStamina,
    xp: 0, xpNext: DATA.BALANCE.xpBase, level: 1,
    gold: 120,
    atkMul: 1, def: 0, crit: 0.05,
    upgrades: { farm: 1, bag: 1, can: 0, sell: 0 },
    stats: {
      tilled: 0, planted: 0, watered: 0, harvested: 0, sold: 0, mined: 0,
      killed: 0, dungeonEntered: 0, maxFloor: 0, bossKilled: 0, levelUps: 0
    }
  };

  G.inventory = [];
  G.inventoryCount = [];
  G.inventorySize = DATA.BALANCE.slotBase;
  /* 快捷栏只存放"物品 id 快捷引用"，实际数量以背包为准 */
  G.hotbar = new Array(9).fill(null);
  G.selectedSlot = 0;
  G.equipped = { weapon: null, armor: null, tool: null, accessory: null };
  G.armorColor = null;

  G.farmWorld = null;          // 农场世界常驻（进出地牢不丢失作物）
  G.world = null;              // 当前所在世界
  G.scene = 'farm';
  G.player = null;
  G.monsters = [];
  G.projectiles = [];
  G.particles = [];
  G.floaters = [];
  G.drops = [];
  G.skillCd = { wave: 0, heal: 0, quake: 0, dash: 0 };
  G.shake = 0;
  G.paused = false;
  G.bossBar = null;
  G.targetInfo = '';
  G.dayProgress = 0;
  G.mineCd = 0;
  G.waterLeft = 0;
  G.seed = Math.floor(Math.random() * 1e9);

  /* ============================================================
   *  启动
   * ============================================================ */
  G.start = function (opts) {
    opts = opts || {};
    if (opts.newGame) {
      G.seed = Math.floor(Math.random() * 1e9);
      G.time = { day: 1, dayInSeason: 1, season: 0, year: 1, hour: DATA.BALANCE.startHour, minute: 0, weather: 'sunny' };
      G.playerStats = JSON.parse(JSON.stringify(G.playerStats));
      G.inventory = []; G.inventoryCount = [];
      G.inventorySize = DATA.BALANCE.slotBase;
      G.hotbar = new Array(9).fill(null);
      G.equipped = { weapon: null, armor: null, tool: null, accessory: null };
      G.farmWorld = null;
      G.world = null;
      G.dayProgress = 0;
      G.buildFarm();
      G.giveStarterKit();
      Farming.rollWeather(G);
    } else if (opts.load) {
      if (!root.Save.load(G)) {
        G.buildFarm();
        G.giveStarterKit();
      }
    }
    document.getElementById('title-screen').style.display = 'none';
    document.getElementById('game-root').style.display = 'block';
    /* 元素从 display:none 变为可见后才有真实尺寸，此时重新计算画布分辨率 */
    Render.resize();
    G.paused = false;
    G.updateStats();
    UI.refreshHotbar();
    UI.updateHUD();
  };

  G.giveStarterKit = function () {
    G.addItem('hoe_wood', 1);
    G.addItem('pick_wood', 1);
    G.addItem('axe_wood', 1);
    G.addItem('can_wood', 1);
    G.addItem('sword_wood', 1);
    G.addItem('bread', 3);
    G.addItem('seed_turnip', 5);
    G.addItem('seed_potato', 3);
    G.addItem('torch', 8);
    /* 快捷栏按使用频率排布 */
    const order = ['sword_wood', 'hoe_wood', 'can_wood', 'pick_wood', 'axe_wood',
      'seed_turnip', 'seed_potato', 'bread', 'torch'];
    order.forEach((id, i) => { if (i < 9) G.hotbar[i] = id; });
    G.equipped.weapon = 'sword_wood';
    G.equipped.tool = 'can_wood';
    G.playerStats.hp = G.playerStats.maxHp;
    G.playerStats.mp = G.playerStats.maxMp;
    G.waterLeft = 20;
  };

  /* ============================================================
   *  场景：农场
   * ============================================================ */
  G.buildFarm = function () {
    G.farmWorld = World.genFarm(G.seed);
    G.world = G.farmWorld;
    G.scene = 'farm';
    const home = G.farmWorld.house.spawn;
    G.player = new Entities.Player(home.x * World.TILE, home.y * World.TILE);
    Render.cam.x = G.player.x - 100;
    Render.cam.y = G.player.y - 100;
  };

  G.backToFarm = function () {
    if (!G.farmWorld) { G.buildFarm(); return; }
    G.world = G.farmWorld;
    G.scene = 'farm';
    G.monsters = []; G.projectiles = []; G.drops = [];
    G.bossBar = null;
    const home = G.farmWorld.house.spawn;
    G.player = new Entities.Player(home.x * World.TILE, home.y * World.TILE);
    UI.toast('回到农场', '#8ee89a');
  };

  /* ============================================================
   *  场景：地牢
   * ============================================================ */
  G.enterDungeon = function (floor) {
    const world = World.genDungeon(floor, G.seed + floor * 977);
    G.world = world;
    G.scene = 'dungeon';
    G.monsters = [];
    G.projectiles = [];
    G.drops = [];
    G.bossBar = null;
    G.player = new Entities.Player(world.spawn.x * World.TILE, world.spawn.y * World.TILE);
    G.playerStats.stats.dungeonEntered++;
    G.playerStats.stats.maxFloor = Math.max(G.playerStats.stats.maxFloor, floor);

    const kinds = world.monsterKinds;
    const n = world.monsterCount;
    for (let i = 0; i < n; i++) {
      if (!world.spawns.length) break;
      const sp = world.spawns[i % world.spawns.length];
      const kind = kinds[i % kinds.length];
      const free = World.findFree(world, sp.x, sp.y);
      const m = new Entities.Monster(kind, free.x * World.TILE + 2, free.y * World.TILE + 2, floor + 1);
      G.monsters.push(m);
    }
    if (world.bossRoom) {
      const b = world.bossRoom;
      const boss = new Entities.Monster('boss_king', b.cx * World.TILE + 2, b.cy * World.TILE + 2, floor + 1);
      G.monsters.push(boss);
      G.bossBar = { name: '洞窟领主 · 泥王', hp: boss.maxHp, maxHp: boss.maxHp };
    }
    UI.toast(world.theme.name + ' · 第 ' + floor + ' 层', '#c8a8ff');
  };

  G.onBossDefeated = function (m) {
    G.bossBar = null;
    UI.toast('击败了【' + m.def.name + '】！获得泥王徽记', '#ffd85a');
    const bonus = [
      { id: 'sword_crystal', n: 1 }, { id: 'armor_crystal', n: 1 },
      { id: 'health_potion', n: 3 }, { id: 'essence', n: 5 }
    ];
    bonus.forEach((b) => G.addItem(b.id, b.n));
    G.playerStats.gold += 300;
    if (G.world.bossRoom) {
      G.world.grid.set(G.world.bossRoom.x + 1, G.world.bossRoom.y + 1, 'rune');
    }
  };

  /* ============================================================
   *  背包
   * ============================================================ */
  G.addItem = function (id, n) {
    if (!id || !DATA.ITEMS[id]) return;
    n = n || 1;
    const max = DATA.ITEMS[id].stack;
    let remain = n;
    for (let i = 0; i < G.inventory.length && remain > 0; i++) {
      if (G.inventory[i] === id && G.inventoryCount[i] < max) {
        const add = Math.min(max - G.inventoryCount[i], remain);
        G.inventoryCount[i] += add;
        remain -= add;
      }
    }
    while (remain > 0 && G.inventory.length < G.inventorySize) {
      const add = Math.min(max, remain);
      G.inventory.push(id);
      G.inventoryCount.push(add);
      remain -= add;
    }
    if (remain > 0) UI.toast('背包已满！', '#ff9a6a');
    /* 自动登记到快捷栏（若尚未登记且有空位） */
    if (G.hotbar.indexOf(id) < 0) {
      const free = G.hotbar.indexOf(null);
      if (free >= 0) G.hotbar[free] = id;
    }
    UI.refreshHotbar();
  };

  G.removeItem = function (id, n) {
    n = n || 1;
    if (G.countItem(id) < n) return false;   /* 原子性：不足则不扣 */
    let remain = n;
    for (let i = G.inventory.length - 1; i >= 0 && remain > 0; i--) {
      if (G.inventory[i] === id) {
        const take = Math.min(G.inventoryCount[i], remain);
        G.inventoryCount[i] -= take;
        remain -= take;
        if (G.inventoryCount[i] <= 0) {
          G.inventory.splice(i, 1);
          G.inventoryCount.splice(i, 1);
        }
      }
    }
    UI.refreshHotbar();
    return true;
  };

  G.countItem = function (id) {
    let c = 0;
    for (let i = 0; i < G.inventory.length; i++) if (G.inventory[i] === id) c += G.inventoryCount[i];
    return c;
  };

  G.sellableList = function () {
    const map = {};
    for (let i = 0; i < G.inventory.length; i++) {
      const id = G.inventory[i];
      if (!id) continue;
      const it = DATA.ITEMS[id];
      if (!it || it.sell <= 0) continue;
      if (it.kind === 'seed') continue;
      map[id] = (map[id] || 0) + G.inventoryCount[i];
    }
    return Object.keys(map).map((id) => ({ id, count: map[id] }));
  };

  G.sellItem = function (id, n) {
    const price = Farming.sellPrice(id, G);
    if (price <= 0) return;
    const cnt = Math.min(n, G.countItem(id));
    if (cnt <= 0) return;
    G.removeItem(id, cnt);
    G.playerStats.gold += price * cnt;
    G.playerStats.stats.sold += cnt;
    UI.toast('出售 ' + DATA.ITEMS[id].name + ' ×' + cnt + ' 获得 ' + price * cnt + ' 金币', '#ffd85a');
  };

  /* ============================================================
   *  快捷栏
   * ============================================================ */
  G.selectSlot = function (i) {
    G.selectedSlot = U.clamp(i, 0, 8);
    UI.refreshHotbar();
  };

  G.hotbarSelectedItem = function () {
    return G.hotbar[G.selectedSlot] || null;
  };

  /** 把物品登记进快捷栏（不复制物品实体） */
  G.assignHotbar = function (id, slot) {
    if (slot >= 0 && slot < 9) {
      G.hotbar[slot] = id;
    } else {
      const free = G.hotbar.indexOf(null);
      if (free < 0) { UI.toast('快捷栏已满', '#ff9a6a'); return false; }
      G.hotbar[free] = id;
    }
    UI.refreshHotbar();
    return true;
  };

  /* ============================================================
   *  装备与属性
   * ============================================================ */
  G.equip = function (id, slot) {
    const item = DATA.ITEMS[id];
    if (!item) return false;
    if (slot === 'tool' && item.kind !== 'tool') return false;
    const prev = G.equipped[slot];
    if (prev === id) return false;
    if (G.countItem(id) < 1) { UI.toast('背包里没有这件物品', '#ff9a6a'); return false; }
    G.removeItem(id, 1);
    if (prev) G.addItem(prev, 1);
    G.equipped[slot] = id;
    G.updateStats();
    UI.refreshHotbar();
    return true;
  };

  G.unequip = function (slot) {
    const id = G.equipped[slot];
    if (!id) return;
    G.addItem(id, 1);
    G.equipped[slot] = null;
    G.updateStats();
    UI.refreshHotbar();
  };

  G.updateStats = function () {
    const ps = G.playerStats;
    ps.def = 0;
    ps.crit = 0.05;
    ps.atkMul = 1 + (ps.level - 1) * 0.08;
    if (G.equipped.armor) {
      const a = DATA.ITEMS[G.equipped.armor];
      if (a && a.def) ps.def += a.def;
    }
    if (G.equipped.weapon) {
      const w = DATA.ITEMS[G.equipped.weapon];
      if (w && w.crit) ps.crit += w.crit;
    }
    ps.maxHp = DATA.BALANCE.baseMaxHp + (ps.level - 1) * DATA.BALANCE.hpPerLevel;
    ps.maxMp = DATA.BALANCE.baseMaxMp + (ps.level - 1) * DATA.BALANCE.mpPerLevel;
    ps.maxStamina = DATA.BALANCE.baseMaxStamina;
    ps.hp = Math.min(ps.hp, ps.maxHp);
    ps.mp = Math.min(ps.mp, ps.maxMp);
    G.armorColor = G.equipped.armor
      ? ({
        armor_cloth: '#a89070', armor_leather: '#8a6a3a', armor_iron: '#7f8fa0',
        armor_steel: '#b0b8c4', armor_crystal: '#9b7fe0'
      }[G.equipped.armor] || null)
      : null;
  };

  G.hasTool = function (tool) {
    const t = G.equipped.tool;
    if (t && DATA.ITEMS[t] && DATA.ITEMS[t].tool === tool) return true;
    for (let i = 0; i < G.inventory.length; i++) {
      const it = DATA.ITEMS[G.inventory[i]];
      if (it && it.tool === tool) return true;
    }
    return false;
  };

  G.getWateringCan = function () {
    const t = G.equipped.tool;
    if (t && DATA.ITEMS[t] && DATA.ITEMS[t].tool === 'can') return DATA.ITEMS[t];
    for (let i = 0; i < G.inventory.length; i++) {
      const it = DATA.ITEMS[G.inventory[i]];
      if (it && it.tool === 'can') return it;
    }
    return null;
  };

  G.nearStation = function () {
    const p = G.player;
    if (!p) return null;
    const tx = Math.floor(p.centerX() / World.TILE), ty = Math.floor(p.centerY() / World.TILE);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const t = G.world.grid.get(tx + dx, ty + dy);
        if (t === 'workbench') return 'workbench';
        if (t === 'furnace') return 'furnace';
      }
    }
    return null;
  };

  /** 是否靠近商店柜台 */
  G.nearShop = function () {
    if (G.scene !== 'farm' || !G.farmWorld || !G.player) return false;
    const c = G.farmWorld.shop;
    if (!c) return false;
    const d = Math.hypot(G.player.centerX() - (c.counterX + 0.5) * World.TILE,
      G.player.centerY() - (c.counterY + 0.5) * World.TILE);
    return d < 72;
  };

  G.upgradeLevel = function (id) {
    return G.playerStats.upgrades[id] || 0;
  };

  G.buyUpgrade = function (id, cost) {
    if (G.playerStats.gold < cost) { UI.toast('金币不足', '#ff9a6a'); return false; }
    if (id === 'farm') {
      if (G.playerStats.upgrades.farm >= 4) { UI.toast('农田已扩到最大', '#ff9a6a'); return false; }
      G.playerStats.gold -= cost;
      const r = Farming.expandFarm(G, G.farmWorld);
      UI.toast(r.msg, '#8ee89a');
      return true;
    }
    if (id === 'bag') {
      G.playerStats.gold -= cost;
      G.playerStats.upgrades.bag = (G.playerStats.upgrades.bag || 1) + 1;
      G.inventorySize += 6;
      UI.toast('背包扩容至 ' + G.inventorySize + ' 格', '#8ee89a');
      return true;
    }
    if (id === 'can') {
      G.playerStats.gold -= cost;
      G.playerStats.upgrades.can = 1;
      UI.toast('已安装洒水装置，耕地每日自动浇水', '#8ee89a');
      return true;
    }
    return false;
  };

  G.buy = function (id, price, count) {
    count = count || 1;
    const total = price * count;
    if (G.playerStats.gold < total) { UI.toast('金币不足（需要 ' + total + '）', '#ff9a6a'); return false; }
    G.playerStats.gold -= total;
    G.addItem(id, count);
    UI.toast('购买 ' + DATA.ITEMS[id].name + ' ×' + count, '#ffd85a');
    return true;
  };

  /* ============================================================
   *  使用物品
   * ============================================================ */
  G.useItem = function (id) {
    const item = DATA.ITEMS[id];
    if (!item) return false;
    if (item.kind === 'food' || item.kind === 'potion') {
      if (item.heal) {
        const before = G.playerStats.hp;
        G.playerStats.hp = Math.min(G.playerStats.maxHp, G.playerStats.hp + item.heal);
        UI.toast('恢复了 ' + Math.round(G.playerStats.hp - before) + ' 点生命', '#8ee89a');
      }
      if (item.stamina) {
        G.playerStats.stamina = Math.min(G.playerStats.maxStamina, G.playerStats.stamina + item.stamina);
        UI.toast('体力已恢复', '#ffcf6a');
      }
      G.removeItem(id, 1);
      return true;
    }
    if (item.kind === 'seed') { UI.toast('点击耕地播种', '#9fe06a'); return false; }
    if (id === 'fert') { UI.toast('点击作物使用肥料', '#9fe06a'); return false; }
    if (id === 'farm_expand') {
      const r = Farming.expandFarm(G, G.farmWorld);
      G.removeItem(id, 1);
      UI.toast(r.msg, '#8ee89a');
      return true;
    }
    if (id === 'bag_expand') {
      G.inventorySize += 6;
      G.removeItem(id, 1);
      UI.toast('背包扩容至 ' + G.inventorySize + ' 格', '#8ee89a');
      return true;
    }
    return false;
  };

  /* ============================================================
   *  合成
   * ============================================================ */
  G.craft = function (recipeId) {
    const r = DATA.RECIPES.find((x) => x.id === recipeId);
    if (!r) return false;
    if (r.station && G.nearStation() !== r.station) {
      UI.toast('需要站在' + (r.station === 'workbench' ? '工作台' : '熔炉') + '旁', '#ff9a6a');
      return false;
    }
    for (const [id, n] of r.in) {
      if (G.countItem(id) < n) { UI.toast('材料不足', '#ff9a6a'); return false; }
    }
    for (const [id, n] of r.in) G.removeItem(id, n);
    G.addItem(r.out[0], r.out[1]);
    UI.toast('制作了 ' + DATA.ITEMS[r.out[0]].name + (r.out[1] > 1 ? ' ×' + r.out[1] : ''), '#8ee89a');
    return true;
  };

  /* ============================================================
   *  目标地块与工具动作
   * ============================================================ */
  G.targetTile = function () {
    const p = G.player;
    const tx = Math.floor(p.centerX() / World.TILE), ty = Math.floor(p.centerY() / World.TILE);
    const dir = [[0, 1], [-1, 0], [1, 0], [0, -1]][p.dir];
    return { x: tx + dir[0], y: ty + dir[1] };
  };

  /** 农业相关交互（返回 true 表示已处理） */
  G.tryFarmAction = function (t, tile) {
    const heldId = G.hotbarSelectedItem();
    const held = heldId ? DATA.ITEMS[heldId] : null;
    const plot = Farming.getPlot(G.world, t.x, t.y);

    /* 播种 */
    if (held && held.kind === 'seed' && (tile === 'farmland' || tile === 'wetland')) {
      const r = Farming.plant(G, G.world, t.x, t.y);
      UI.toast(r.msg, r.ok ? '#9fe06a' : '#ff9a6a');
      return true;
    }
    /* 肥料 */
    if (heldId === 'fert') {
      const r = Farming.fertilize(G, G.world, t.x, t.y);
      UI.toast(r.msg, r.ok ? '#9fe06a' : '#ff9a6a');
      return true;
    }
    /* 收获 */
    if (plot && plot.crop && plot.stage >= plot.crop.stages) {
      const r = Farming.harvest(G, G.world, t.x, t.y);
      UI.toast(r.msg, '#ffd85a');
      return true;
    }
    /* 浇水（仅未种植或未成熟的地块） */
    if (tile === 'farmland') {
      const r = Farming.water(G, G.world, t.x, t.y);
      if (r.msg) UI.toast(r.msg, r.ok ? '#7fd0f0' : '#ff9a6a');
      return true;
    }
    if (tile === 'wetland') {
      UI.toast('这块地还是湿的', '#7fd0f0');
      return true;
    }
    /* 开垦 */
    if (tile === 'grass' || tile === 'soil' || tile === 'path') {
      if (!Farming.inFarmArea(G.world, t.x, t.y)) {
        UI.toast('只能在农田范围内开垦', '#ff9a6a');
        return true;
      }
      const r = Farming.till(G, G.world, t.x, t.y);
      UI.toast(r.msg, r.ok ? '#9fe06a' : '#ff9a6a');
      return true;
    }
    return false;
  };

  /** 左键：攻击 / 挖矿 / 农场交互 */
  G.mineOrUse = function () {
    const t = G.targetTile();
    const tile = G.world.grid.get(t.x, t.y);
    const def = DATA.TILES[tile];
    if (!def) return;

    /* 附近有怪物时优先挥剑（农场夜晚也会刷怪） */
    if (G.nearbyMonster()) {
      Entities.playerAttack(G);
      return;
    }

    /* 农场交互优先 */
    if (G.scene === 'farm' && G.tryFarmAction(t, tile)) return;

    /* 特殊交互物 */
    if (tile === 'crate') { G.openChest(t.x, t.y); return; }
    if (tile === 'rift') { G.enterDungeon(1); return; }
    if (tile === 'rune') { G.backToFarm(); return; }
    if (tile === 'sign') { UI.toggle('shop'); return; }
    if (tile === 'bed') { G.sleep(); return; }
    if (tile === 'stairs') {
      const next = G.world.floor + 1;
      if (next > DATA.FLOORS.length) { UI.toast('这是最后一层', '#ff9a6a'); return; }
      G.enterDungeon(next);
      return;
    }
    if (tile === 'locked_door') { G.tryUnlockDoor(t); return; }
    if (tile === 'water') {
      const can = G.getWateringCan();
      if (can) { G.waterLeft = can.capacity; UI.toast('装满了水壶（' + can.capacity + '）', '#7fd0f0'); }
      return;
    }

    /* 挖掘 */
    if (def.hardness > 0) {
      const heldId = G.hotbarSelectedItem();
      const held = heldId ? DATA.ITEMS[heldId] : null;
      const need = def.tool;
      if (need && !G.hasTool(need)) {
        UI.toast('需要' + ({ pickaxe: '镐', axe: '斧', hoe: '锄头' }[need] || '合适工具'), '#ff9a6a');
        return;
      }
      if (G.mineCd > 0) return;
      G.mineCd = 0.26;
      if (def.drop) {
        G.addItem(def.drop[0], def.drop[1]);
        G.playerStats.stats.mined++;
      }
      /* 墙体挖开变成地板，地面挖开变成同材质空地 */
      const replacement = def.kind === 'wall' ? (G.scene === 'dungeon' ? G.world.theme.floorT : 'grass') : 'grass';
      G.world.grid.set(t.x, t.y, replacement);
      Entities.burst(t.x * World.TILE + 8, t.y * World.TILE + 8, 6, '#c8b48c');
      UI.toast('破坏了 ' + def.name, '#e8d8b0');
      return;
    }
    UI.toast(def.name, '#e8e8f0');
  };

  /** 攻击范围内是否有可攻击的怪物 */
  G.nearbyMonster = function () {
    const p = G.player;
    if (!p) return false;
    for (const m of G.monsters) {
      if (m.dead) continue;
      const d = Math.hypot(m.centerX() - p.centerX(), m.centerY() - p.centerY());
      if (d < 30 + m.w) return true;
    }
    return false;
  };

  /**
   * 用鼠标方向调整朝向（俯视即时动作战斗的关键手感）
   * 仅在鼠标刚刚移动过、且玩家未在用键盘移动时生效，避免与移动方向冲突。
   */
  G.aimAtMouse = function () {
    const p = G.player;
    if (!p) return;
    /* 鼠标 2 秒内没有移动 → 视为键盘模式，保持移动朝向 */
    if (performance.now() - Input.mouse.movedAt > 2000) return;
    const mv = Input.moveVector();
    if (Math.abs(mv.x) > 0.01 || Math.abs(mv.y) > 0.01) return;
    /* 屏幕坐标 → 世界坐标 */
    const zoom = Render.zoom || 3;
    const wx = Input.mouse.x / zoom + Render.cam.x;
    const wy = Input.mouse.y / zoom + Render.cam.y;
    const dx = wx - p.centerX();
    const dy = wy - p.centerY();
    if (Math.hypot(dx, dy) < 3) return;
    p.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 2 : 1) : (dy > 0 ? 0 : 3);
  };

  G.tryUnlockDoor = function (t) {
    if (G.countItem('key_vault') > 0) {
      G.removeItem('key_vault', 1);
      G.world.grid.set(t.x, t.y, G.world.theme.floorT);
      UI.toast('用宝库钥匙打开了封印门', '#e0c060');
    } else {
      UI.toast('封印门需要宝库钥匙', '#ff9a6a');
    }
  };

  /** 右键：放置方块 */
  G.placeBlock = function () {
    const id = G.hotbarSelectedItem();
    if (!id) return;
    const item = DATA.ITEMS[id];
    if (!item || item.kind !== 'block' || !item.tile) return;
    if (G.countItem(id) < 1) { UI.toast('背包里没有 ' + item.name, '#ff9a6a'); return; }
    const t = G.targetTile();
    const cur = G.world.grid.get(t.x, t.y);
    const curDef = DATA.TILES[cur];
    if (curDef && curDef.solid) return;
    const plot = Farming.getPlot(G.world, t.x, t.y);
    if (plot && plot.crop) { UI.toast('这里有作物', '#ff9a6a'); return; }
    /* 不能把方块放在自己身上 */
    const p = G.player;
    const bx = t.x * World.TILE, by = t.y * World.TILE;
    if (U.rectHit(bx, by, World.TILE, World.TILE, p.x, p.y, p.w, p.h)) return;

    G.world.grid.set(t.x, t.y, item.tile);
    if (item.tile === 'farmland' || item.tile === 'wetland') {
      Farming.setPlot(G.world, t.x, t.y, { crop: null, stage: 0, watered: item.tile === 'wetland', dead: false, regrow: 0 });
    } else {
      const ex = Farming.getPlot(G.world, t.x, t.y);
      if (ex) Farming.setPlot(G.world, t.x, t.y, null);
    }
    G.removeItem(id, 1);
    Entities.burst(t.x * World.TILE + 8, t.y * World.TILE + 8, 4, '#d8d0b0');
  };

  /* ============================================================
   *  宝箱
   * ============================================================ */
  G.openChest = function (x, y) {
    const world = G.world;
    const table = world.lootTable;
    const isKeyChest = world.keyChests && world.keyChests.some((c) => c.x === x && c.y === y);
    const n = isKeyChest ? 1 : U.randInt(1, 3);
    const got = [];
    for (let i = 0; i < n; i++) {
      const entry = U.pick(table);
      const cnt = U.randInt(entry[1], entry[2]);
      G.addItem(entry[0], cnt);
      got.push(DATA.ITEMS[entry[0]].name + '×' + cnt);
    }
    /* 钥匙箱必出宝库钥匙 */
    if (isKeyChest) {
      G.addItem('key_vault', 1);
      got.push('宝库钥匙');
    }
    const gold = U.randInt(8, 30) + world.floor * 6;
    G.playerStats.gold += gold;
    got.push(gold + ' 金币');
    world.grid.set(x, y, world.theme.floorT);
    world.chests = world.chests.filter((c) => !(c.x === x && c.y === y));
    if (world.keyChests) world.keyChests = world.keyChests.filter((c) => !(c.x === x && c.y === y));
    UI.toast('宝箱：' + got.join('、'), '#e0c060');
  };

  /* ============================================================
   *  面向目标提示
   * ============================================================ */
  G.updateHint = function () {
    const p = G.player;
    if (!p) return;
    const t = G.targetTile();
    const tile = G.world.grid.get(t.x, t.y);
    const def = DATA.TILES[tile];
    const heldId = G.hotbarSelectedItem();
    const held = heldId ? DATA.ITEMS[heldId] : null;
    let hint = '';

    if (G.scene === 'farm') {
      const plot = Farming.getPlot(G.world, t.x, t.y);
      if (tile === 'sign' || (G.nearShop() && !plot)) {
        hint = 'E / P 打开商店';
      } else if (held && held.kind === 'seed' && (tile === 'farmland' || tile === 'wetland')) {
        hint = 'E 播种 ' + DATA.CROPS[held.crop].name;
      } else if (plot && plot.crop && plot.stage >= plot.crop.stages) {
        hint = 'E 收获 ' + plot.crop.name;
      } else if (plot && plot.crop) {
        const c = DATA.CROPS[plot.crop];
        hint = c.name + '（' + plot.stage + '/' + c.stages + '）' + (plot.watered ? ' 已浇水' : ' 缺水');
      } else if (tile === 'farmland' || tile === 'wetland') {
        hint = heldId === 'fert' ? 'E 施肥' : 'E 浇水 / 播种';
      } else if (tile === 'grass' || tile === 'soil' || tile === 'path') {
        hint = Farming.inFarmArea(G.world, t.x, t.y) ? 'E 开垦土地' : '';
      } else if (tile === 'rift') {
        hint = 'E 进入深渊地牢';
      } else if (tile === 'water') {
        hint = 'E 装满水壶';
      } else if (tile === 'bed') {
        hint = 'E 睡觉（跳到明天）';
      } else if (tile === 'well') {
        hint = 'E 装满水壶';
      }
    } else {
      if (tile === 'crate') hint = 'E 打开补给箱';
      else if (tile === 'stairs') hint = 'E 下到第 ' + (G.world.floor + 1) + ' 层';
      else if (tile === 'rune') hint = 'E 回到农场';
      else if (tile === 'locked_door') hint = 'E 用宝库钥匙开启';
      else if (def) hint = def.name;
    }
    G.targetInfo = hint;
    UI.hint(hint);
  };

  /* ============================================================
   *  E 键交互
   * ============================================================ */
  G.interact = function () {
    const t = G.targetTile();
    const tile = G.world.grid.get(t.x, t.y);

    if (G.scene === 'farm') {
      if (tile === 'bed') { G.sleep(); return; }
      if (tile === 'sign') { UI.toggle('shop'); return; }
      if (G.tryFarmAction(t, tile)) return;
      if (tile === 'rift') { G.enterDungeon(1); return; }
      if (tile === 'water' || tile === 'well') {
        const can = G.getWateringCan();
        if (can) { G.waterLeft = can.capacity; UI.toast('装满水壶', '#7fd0f0'); }
        return;
      }
      UI.toast(DATA.TILES[tile] ? DATA.TILES[tile].name : '', '#e8e8f0');
      return;
    }

    if (tile === 'crate') { G.openChest(t.x, t.y); return; }
    if (tile === 'stairs') {
      const next = G.world.floor + 1;
      if (next > DATA.FLOORS.length) { UI.toast('已是最深一层', '#ff9a6a'); return; }
      G.enterDungeon(next);
      return;
    }
    if (tile === 'rune') { G.backToFarm(); return; }
    if (tile === 'locked_door') { G.tryUnlockDoor(t); return; }
    UI.toast(DATA.TILES[tile] ? DATA.TILES[tile].name : '', '#e8e8f0');
  };

  /* ============================================================
   *  睡觉 / 推进一天
   * ============================================================ */
  G.sleep = function () {
    G.advanceToNextDay(true);
    UI.toast('睡了一觉，新的一天开始了', '#a8c8ff');
  };

  G.advanceToNextDay = function (slept) {
    /* 作物生长始终基于农场世界（即使人在地牢里） */
    Farming.advanceDay(G, G.farmWorld);
    G.time.day++;
    G.time.dayInSeason++;
    if (Farming.advanceSeasonIfNeeded(G)) {
      UI.toast('季节更替 → ' + DATA.SEASONS[G.time.season].name + '季', '#ffd85a');
    }
    Farming.rollWeather(G);
    G.time.hour = DATA.BALANCE.startHour;
    G.time.minute = 0;
    G.dayProgress = 0;
    G.playerStats.stamina = G.playerStats.maxStamina;
    if (!slept) G.playerStats.hp = Math.min(G.playerStats.maxHp, G.playerStats.hp + G.playerStats.maxHp * 0.2);
    /* 地牢内过夜：怪物重置 */
    if (G.scene === 'dungeon') {
      G.monsters = G.monsters.filter((m) => m.def.boss && !m.dead);
    }
    root.Save.autoSave(G);
  };

  /* ============================================================
   *  暂停 / 提示
   * ============================================================ */
  G.pauseGame = function (p) { G.paused = p; };
  G.toast = function (msg, color) { UI.toast(msg, color); };

  /** 设置当前时刻（同时同步 dayProgress，避免被时间循环覆盖） */
  G.setHour = function (h, minute) {
    const dayLen = DATA.BALANCE.daySeconds;
    const startMin = DATA.BALANCE.startHour * 60;
    const target = ((h % 24) * 60 + (minute || 0) - startMin + 24 * 60) % (24 * 60);
    G.dayProgress = (target / (24 * 60)) * dayLen;
    G.time.hour = Math.floor(h % 24);
    G.time.minute = minute || 0;
  };

  /* ============================================================
   *  更新循环
   * ============================================================ */
  G.update = function (dt) {
    /* 面板打开时只处理关闭按键 */
    if (G.paused) {
      if (Input.wasPressed('menu')) UI.closeAll();
      Input.endFrame();
      return;
    }
    const p = G.player;
    const world = G.world;
    if (!p || !world) return;

    /* ---- 时间推进 ---- */
    G.dayProgress += dt;
    const dayLen = DATA.BALANCE.daySeconds;
    if (G.dayProgress >= dayLen) {
      G.dayProgress -= dayLen;
      G.advanceToNextDay(false);
    } else {
      /* 一天从 startHour 开始计时，dayProgress 是当天已过的比例 */
      const startMin = DATA.BALANCE.startHour * 60;
      const totalMin = (startMin + (G.dayProgress / dayLen) * 24 * 60) % (24 * 60);
      G.time.hour = Math.floor(totalMin / 60);
      G.time.minute = Math.floor(totalMin % 60);
    }

    /* ---- 冷却 ---- */
    G.mineCd = Math.max(0, G.mineCd - dt);
    p.swingCd = Math.max(0, p.swingCd - dt);
    p.swing = Math.max(0, p.swing - dt);
    p.invuln = Math.max(0, p.invuln - dt);
    p.hurtFlash = Math.max(0, p.hurtFlash - dt);
    p.dashCd = Math.max(0, p.dashCd - dt);
    p.burn = Math.max(0, p.burn - dt);
    p.chill = Math.max(0, p.chill - dt);
    p.slow = Math.max(0, p.slow - dt);
    for (const k in G.skillCd) G.skillCd[k] = Math.max(0, G.skillCd[k] - dt);
    G.shake = Math.max(0, G.shake - dt * 22);

    /* ---- 技能与移动 ---- */
    if (Input.wasPressed('dash') && p.dashCd <= 0) {
      Entities.castSkill(G, 'dash');
      p.dashCd = 0.85;
    }
    if (Input.wasPressed('wave')) Entities.castSkill(G, 'wave');
    if (Input.wasPressed('heal')) Entities.castSkill(G, 'heal');
    if (Input.wasPressed('quake')) Entities.castSkill(G, 'quake');
    if (Input.wasPressed('potion')) {
      if (G.countItem('health_potion') > 0) {
        G.removeItem('health_potion', 1);
        const before = G.playerStats.hp;
        G.playerStats.hp = Math.min(G.playerStats.maxHp, G.playerStats.hp + 70);
        UI.toast('饮用治疗药水，恢复 ' + Math.round(G.playerStats.hp - before) + ' 点生命', '#8ee89a');
      } else {
        UI.toast('没有治疗药水', '#ff9a6a');
      }
    }

    const mv = Input.moveVector();
    const sprint = Input.isDown('run') ? 1.35 : 1;
    p.move(world, mv.x * sprint, mv.y * sprint, dt);

    /* ---- 攻击 / 使用 ---- */
    G.aimAtMouse();
    if (G.scene === 'dungeon' && Input.mouse.down) Entities.playerAttack(G);
    if (Input.wasPressed('attack')) {
      if (G.scene === 'dungeon') Entities.playerAttack(G);
      else G.mineOrUse();
    }
    if (Input.wasPressed('place')) G.placeBlock();
    if (Input.wasPressed('interact')) G.interact();

    /* ---- 面板快捷键 ---- */
    if (Input.wasPressed('inventory')) UI.toggle('inventory');
    if (Input.wasPressed('craft')) UI.toggle('craft');
    if (Input.wasPressed('shop')) {
      if (G.nearShop()) UI.toggle('shop');
      else UI.toast('需要走到商店柜台前', '#ff9a6a');
    }
    if (Input.wasPressed('help')) UI.toggle('help');
    if (Input.wasPressed('menu')) {
      if (UI.currentPanel) UI.closeAll();
      else UI.toggle('help');
    }
    if (Input.wasPressed('toggleTouch')) UI.toggleTouch();

    /* ---- 体力回复 ---- */
    G.playerStats.stamina = Math.min(
      G.playerStats.maxStamina,
      G.playerStats.stamina + (p.moving ? 9 : 22) * dt
    );

    /* ---- 地形伤害 ---- */
    const ptx = Math.floor(p.centerX() / World.TILE), pty = Math.floor(p.centerY() / World.TILE);
    const pt = world.grid.get(ptx, pty);
    const pdef = DATA.TILES[pt];
    if (pdef && pdef.damage && p.invuln <= 0) {
      Entities.damagePlayer(p, pdef.damage, G, null);
    }
    if (p.burn > 0 && Math.random() < dt * 2) {
      G.playerStats.hp -= 1;
      if (G.playerStats.hp <= 0) Entities.playerDie(G);
    }

    /* ---- 怪物 ---- */
    for (const m of G.monsters) {
      m.update(world, dt, p, G);
      if (m.charging > 0) {
        m.charging -= dt;
        World.moveEntity(world, m, m.chargeX * 230 * dt, m.chargeY * 230 * dt);
        if (Math.random() < dt * 12) Entities.burst(m.centerX(), m.centerY(), 1, '#b58bd6');
        const d = Math.hypot(p.centerX() - m.centerX(), p.centerY() - m.centerY());
        if (d < m.w * 0.8 + p.w * 0.6) {
          Entities.damagePlayer(p, m.dmg * 1.3, G, m);
          m.charging = 0;
        }
      }
    }
    G.monsters = G.monsters.filter((m) => !m.dead || m.deadT < 0.7);

    /* ---- 投射物 ---- */
    for (const pr of G.projectiles) pr.update(world, dt, G);
    G.projectiles = G.projectiles.filter((pr) => !pr.dead);

    /* 掉落物 */
    for (const d of G.drops) {
      d.t += dt;
      d.x += d.vx * dt; d.y += d.vy * dt;
      d.vx *= 0.94; d.vy *= 0.94;
      d.life -= dt;
      if (U.dist(d.x, d.y, p.centerX(), p.centerY()) < 16) {
        if (d.gold) {
          G.playerStats.gold += d.gold;
          Entities.spawnText(d.x, d.y - 6, '+' + d.gold + 'G', '#ffd85a');
        } else {
          G.addItem(d.id, d.count);
          Entities.spawnText(d.x, d.y - 6, DATA.ITEMS[d.id].name + '×' + d.count, '#e8e8f0');
        }
        d.life = 0;
      }
    }
    G.drops = G.drops.filter((d) => d.life > 0);

    /* ---- 粒子 / 飘字 ---- */
    for (const q of G.particles) {
      q.life -= dt;
      q.x += q.vx * dt; q.y += q.vy * dt;
      q.vy += 120 * dt;
    }
    G.particles = G.particles.filter((x) => x.life > 0);
    for (const f of G.floaters) { f.life -= dt; f.y += f.vy * dt; }
    G.floaters = G.floaters.filter((f) => f.life > 0);

    /* ---- Boss 血条 ---- */
    if (G.bossBar) {
      const boss = G.monsters.find((m) => m.def.boss && !m.dead);
      if (!boss) G.bossBar = null;
      else { G.bossBar.hp = boss.hp; G.bossBar.maxHp = boss.maxHp; }
    }

    /* ---- 夜晚农场刷怪 ---- */
    if (G.scene === 'farm' && (G.time.hour >= 20 || G.time.hour < 5)) {
      G.nightSpawnT = (G.nightSpawnT || 0) - dt;
      if (G.nightSpawnT <= 0) {
        G.nightSpawnT = U.rand(4, 9);
        if (G.monsters.length < 6 && G.time.day > 1) {
          const kind = U.pick(['slime', 'bat', 'spider']);
          const lvl = Math.min(5, 1 + Math.floor(G.time.day / 4));
          const free = World.findFree(G.world, U.randInt(5, G.world.w - 6), U.randInt(5, G.world.h - 6));
          const m = new Entities.Monster(kind, free.x * World.TILE + 2, free.y * World.TILE + 2, lvl);
          G.monsters.push(m);
          Entities.burst(m.centerX(), m.centerY(), 8, m.def.color);
        }
      }
    }

    /* ---- 提示与 HUD ---- */
    G.updateHint();
    UI.updateHUD();
    Input.endFrame();
  };

  /* ============================================================
   *  主循环
   * ============================================================ */
  let last = 0;
  function loop(ts) {
    const dt = Math.min(0.05, (ts - last) / 1000 || 0);
    last = ts;
    G.update(dt);
    Render.draw(G, dt);
    UI.drawMinimap();
    requestAnimationFrame(loop);
  }

  /* ============================================================
   *  启动入口
   * ============================================================ */
  G.boot = function () {
    const canvas = document.getElementById('game-canvas');
    Render.init(canvas);
    UI.init(G);
    Input.init(canvas, G);

    document.getElementById('btn-new').addEventListener('click', () => G.start({ newGame: true }));
    document.getElementById('btn-continue').addEventListener('click', () => {
      if (root.Save.hasSave()) G.start({ load: true });
      else G.start({ newGame: true });
    });
    document.getElementById('btn-help-title').addEventListener('click', () => {
      document.getElementById('title-screen').style.display = 'none';
      document.getElementById('game-root').style.display = 'block';
      UI.toggle('help');
    });

    if (localStorage.getItem('bf_touch_pref') === '1') UI.toggleTouch();

    requestAnimationFrame(loop);
  };

  root.G = G;
  root.Game = G;
})(typeof window !== 'undefined' ? window : globalThis);
