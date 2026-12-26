/* ============================================================
 * ui.js — DOM 界面层
 *   HUD / 快捷栏 / 背包 / 合成 / 商店 / 任务 / 提示 / 弹窗
 * ============================================================ */
(function (root) {
  'use strict';

  const U = root.U, DATA = root.DATA, Sprites = root.Sprites, Farming = root.Farming;
  const UI = {};

  let G = null;
  let el = {};

  UI.init = function (game) {
    G = game;
    el = {
      hud: document.getElementById('hud'),
      clock: document.getElementById('hud-clock'),
      weather: document.getElementById('hud-weather'),
      hpBar: document.getElementById('bar-hp'),
      hpText: document.getElementById('hp-text'),
      mpBar: document.getElementById('bar-mp'),
      mpText: document.getElementById('mp-text'),
      stamBar: document.getElementById('bar-stam'),
      xpBar: document.getElementById('bar-xp'),
      xpText: document.getElementById('xp-text'),
      gold: document.getElementById('hud-gold'),
      level: document.getElementById('hud-level'),
      hotbar: document.getElementById('hotbar'),
      toastBox: document.getElementById('toast-box'),
      hint: document.getElementById('action-hint'),
      inventory: document.getElementById('panel-inventory'),
      craft: document.getElementById('panel-craft'),
      shop: document.getElementById('panel-shop'),
      quests: document.getElementById('panel-quests'),
      help: document.getElementById('panel-help'),
      overlay: document.getElementById('overlay'),
      modal: document.getElementById('modal'),
      modalBody: document.getElementById('modal-body'),
      modalTitle: document.getElementById('modal-title'),
      touchLayer: document.getElementById('touch-layer'),
      mapBox: document.getElementById('minimap')
    };

    UI.buildHotbar();
    UI.buildMinimap();

    document.querySelectorAll('[data-close]').forEach((b) => {
      b.addEventListener('click', () => UI.closeAll());
    });
    el.overlay.addEventListener('click', () => UI.closeAll());
  };

  /* ============================================================
   *  快捷栏
   * ============================================================ */
  UI.buildHotbar = function () {
    if (!el.hotbar) return;
    U.clear(el.hotbar);
    for (let i = 0; i < 9; i++) {
      const slot = U.el('div', 'slot');
      slot.dataset.index = i;
      slot.addEventListener('click', () => { G.selectSlot(i); });
      slot.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        const id = G.hotbar[i];
        if (id) { G.addItem(id, 1); G.hotbar[i] = null; UI.refreshHotbar(); }
      });
      el.hotbar.appendChild(slot);
    }
    UI.refreshHotbar();
  };

  UI.refreshHotbar = function () {
    if (!el.hotbar) return;
    const slots = el.hotbar.querySelectorAll('.slot');
    slots.forEach((s, i) => {
      U.clear(s);
      const id = G.hotbar[i];
      s.classList.toggle('selected', i === G.selectedSlot);
      if (!id) return;
      const item = DATA.ITEMS[id];
      const img = document.createElement('img');
      img.src = Sprites.iconDataURL(id);
      img.className = 'slot-icon';
      img.draggable = false;
      s.appendChild(img);
      const cnt = G.countItem(id);
      if (cnt > 1) {
        s.appendChild(U.el('span', 'slot-count', String(cnt)));
      }
      s.appendChild(U.el('span', 'slot-key', String(i + 1)));
      s.title = item ? item.name + (cnt > 0 ? ' ×' + cnt : '（已用完）') : id;
    });
  };

  /* ============================================================
   *  HUD
   * ============================================================ */
  UI.updateHUD = function () {
    if (!el.hpBar) return;
    const ps = G.playerStats;
    /* 时间 */
    const season = DATA.SEASONS[G.time.season];
    const w = DATA.WEATHERS[G.time.weather];
    el.clock.textContent = '第 ' + G.time.day + ' 天 · ' + season.name + '季 · ' + U.fmtTime(G.time.hour, G.time.minute);
    el.weather.textContent = w.name + ' ' + (G.world.kind === 'dungeon' ? '· 第 ' + G.world.floor + ' 层' : '');
    el.weather.style.color = G.time.weather === 'rain' || G.time.weather === 'storm' ? '#8fb8e8'
      : G.time.weather === 'snow' ? '#dff0ff' : '#f0e0a0';

    /* 血蓝体力 */
    const hpR = Math.max(0, ps.hp / ps.maxHp);
    el.hpBar.style.width = (hpR * 100).toFixed(1) + '%';
    el.hpText.textContent = Math.ceil(Math.max(0, ps.hp)) + '/' + ps.maxHp;
    const mpR = Math.max(0, ps.mp / ps.maxMp);
    el.mpBar.style.width = (mpR * 100).toFixed(1) + '%';
    el.mpText.textContent = Math.floor(ps.mp) + '/' + ps.maxMp;
    el.stamBar.style.width = (Math.max(0, ps.stamina / ps.maxStamina) * 100).toFixed(1) + '%';
    const xpR = ps.xpNext > 0 ? ps.xp / ps.xpNext : 0;
    el.xpBar.style.width = (Math.min(1, xpR) * 100).toFixed(1) + '%';
    el.xpText.textContent = 'Lv.' + ps.level + '  ' + Math.floor(ps.xp) + '/' + ps.xpNext;

    el.gold.textContent = U.fmtNum(ps.gold);
    el.level.textContent = 'Lv.' + ps.level;
  };

  /* ============================================================
   *  提示条
   * ============================================================ */
  UI.toast = function (msg, color) {
    if (!el.toastBox) return;
    const t = U.el('div', 'toast', msg);
    if (color) t.style.borderLeftColor = color;
    el.toastBox.appendChild(t);
    setTimeout(() => {
      t.style.opacity = '0';
      t.style.transform = 'translateX(12px)';
      setTimeout(() => t.remove(), 320);
    }, 2600);
    while (el.toastBox.children.length > 5) el.toastBox.firstChild.remove();
  };

  UI.hint = function (text) {
    if (!el.hint) return;
    el.hint.textContent = text || '';
    el.hint.style.display = text ? 'block' : 'none';
  };

  /* ============================================================
   *  面板开关
   * ============================================================ */
  const PANELS = ['inventory', 'craft', 'shop', 'quests', 'help'];
  UI.currentPanel = null;

  UI.toggle = function (name) {
    if (!el[name]) return;
    if (UI.currentPanel === name) { UI.closeAll(); return; }
    UI.closeAll();
    UI.currentPanel = name;
    el.overlay.style.display = 'block';
    const panel = el[name];
    panel.style.display = 'block';
    if (name === 'inventory') UI.renderInventory();
    if (name === 'craft') UI.renderCraft();
    if (name === 'shop') UI.renderShop();
    if (name === 'quests') UI.renderQuests();
    if (name === 'help') UI.renderHelp();
    G.pauseGame(true);
  };

  UI.closeAll = function () {
    PANELS.forEach((p) => { if (el[p]) el[p].style.display = 'none'; });
    el.overlay.style.display = 'none';
    UI.currentPanel = null;
    if (G) G.pauseGame(false);
  };

  /* ============================================================
   *  背包
   * ============================================================ */
  UI.renderInventory = function () {
    if (!el.inventory) return;
    const body = U.clear(el.inventory.querySelector('.panel-body'));
    const ps = G.playerStats;

    /* 装备栏 */
    const eqWrap = U.el('div', 'equip-wrap');
    const eqSlots = [
      { key: 'weapon', label: '武器', id: G.equipped.weapon },
      { key: 'armor', label: '盔甲', id: G.equipped.armor },
      { key: 'tool', label: '工具', id: G.equipped.tool },
      { key: 'accessory', label: '饰品', id: G.equipped.accessory }
    ];
    eqSlots.forEach((s) => {
      const box = U.el('div', 'eq-slot');
      if (s.id) {
        const img = document.createElement('img');
        img.src = Sprites.iconDataURL(s.id);
        img.className = 'eq-icon';
        box.appendChild(img);
        box.title = DATA.ITEMS[s.id].name;
      } else {
        box.appendChild(U.el('span', 'eq-placeholder', s.label));
      }
      const nm = U.el('div', 'eq-label', s.id ? DATA.ITEMS[s.id].name : s.label);
      box.appendChild(nm);
      box.addEventListener('click', () => {
        if (s.id) {
          G.unequip(s.key);
          UI.renderInventory();
          UI.refreshHotbar();
        }
      });
      eqWrap.appendChild(box);
    });
    body.appendChild(eqWrap);

    /* 属性 */
    const st = U.el('div', 'stat-grid');
    const stats = [
      ['生命', Math.ceil(ps.hp) + ' / ' + ps.maxHp],
      ['魔力', Math.floor(ps.mp) + ' / ' + ps.maxMp],
      ['攻击倍率', '×' + ps.atkMul.toFixed(2)],
      ['护甲', ps.def + '（减伤 ' + Math.round(ps.def * 5.5) + '%）'],
      ['暴击', Math.round(ps.crit * 100) + '%'],
      ['金币', U.fmtNum(ps.gold)]
    ];
    stats.forEach(([k, v]) => {
      st.appendChild(U.el('span', 'stat-k', k));
      st.appendChild(U.el('span', 'stat-v', String(v)));
    });
    body.appendChild(st);

    /* 背包网格 */
    const grid = U.el('div', 'inv-grid');
    for (let i = 0; i < G.inventorySize; i++) {
      const slot = U.el('div', 'inv-slot');
      const id = G.inventory[i];
      if (id) {
        const img = document.createElement('img');
        img.src = Sprites.iconDataURL(id);
        img.className = 'inv-icon';
        slot.appendChild(img);
        const c = G.inventoryCount[i];
        if (c > 1) slot.appendChild(U.el('span', 'slot-count', String(c)));
        const item = DATA.ITEMS[id];
        slot.title = item.name + (item.desc ? '\n' + item.desc : '');
        slot.addEventListener('click', () => UI.itemMenu(id, i));
        slot.addEventListener('dblclick', () => G.useItem(id, i));
        /* 拖到快捷栏 */
        slot.draggable = true;
        slot.addEventListener('dragstart', (e) => { e.dataTransfer.setData('text/plain', id); });
      }
      grid.appendChild(slot);
    }
    body.appendChild(grid);

    body.appendChild(U.el('div', 'panel-note', '左键点击物品查看操作 · 双击直接使用 · 右键丢弃 · 拖到下方快捷栏快速装备。'));
    UI.buildQuickDrop(body);
  };

  UI.buildQuickDrop = function (parent) {
    const wrap = U.el('div', 'quickbar-drop');
    wrap.appendChild(U.el('div', 'panel-note', '拖动物品到下方格子放入快捷栏（快捷栏只是快捷引用，物品仍在背包中）'));
    const row = U.el('div', 'qb-row');
    for (let i = 0; i < 9; i++) {
      const s = U.el('div', 'slot small');
      s.dataset.index = i;
      const id = G.hotbar[i];
      if (id) {
        const img = document.createElement('img');
        img.src = Sprites.iconDataURL(id);
        img.className = 'slot-icon';
        s.appendChild(img);
        s.title = DATA.ITEMS[id].name;
      }
      s.addEventListener('dragover', (e) => { e.preventDefault(); s.classList.add('drag-over'); });
      s.addEventListener('dragleave', () => s.classList.remove('drag-over'));
      s.addEventListener('drop', (e) => {
        e.preventDefault();
        s.classList.remove('drag-over');
        const dragged = e.dataTransfer.getData('text/plain');
        if (!dragged) return;
        G.assignHotbar(dragged, i);
        UI.renderInventory();
        UI.refreshHotbar();
      });
      row.appendChild(s);
    }
    wrap.appendChild(row);
    parent.appendChild(wrap);
  };

  /** 物品操作菜单 */
  UI.itemMenu = function (id, idx) {
    const item = DATA.ITEMS[id];
    const body = U.clear(el.modalBody);
    el.modalTitle.textContent = item.name;
    const img = document.createElement('img');
    img.src = Sprites.iconDataURL(id);
    img.className = 'modal-icon';
    body.appendChild(img);
    body.appendChild(U.el('p', 'item-desc', item.desc || ''));
    if (item.dmg) body.appendChild(U.el('p', 'item-desc', '攻击力：' + item.dmg));
    if (item.def) body.appendChild(U.el('p', 'item-desc', '护甲：' + item.def));
    if (item.heal) body.appendChild(U.el('p', 'item-desc', '回复生命：' + item.heal));
    if (item.stamina) body.appendChild(U.el('p', 'item-desc', '回复体力：' + item.stamina));

    const acts = U.el('div', 'modal-actions');
    if (item.kind === 'weapon') acts.appendChild(UI.btn('装备', () => { G.equip(id, 'weapon'); UI.closeModal(); UI.renderInventory(); }));
    else if (item.kind === 'armor') acts.appendChild(UI.btn('装备', () => { G.equip(id, 'armor'); UI.closeModal(); UI.renderInventory(); }));
    else if (item.kind === 'tool') acts.appendChild(UI.btn('装备为常用工具', () => { G.equip(id, 'tool'); UI.closeModal(); UI.renderInventory(); }));
    if (item.kind === 'food' || item.kind === 'potion' || item.kind === 'seed' || item.id === 'fert') {
      acts.appendChild(UI.btn('使用', () => { G.useItem(id); UI.closeModal(); UI.renderInventory(); }));
    }
    acts.appendChild(UI.btn('出售', () => {
      const p = Farming.sellPrice(id, G);
      if (p <= 0) { UI.toast('这件物品无法出售', '#ff9a6a'); return; }
      G.sellItem(id, 1);
      UI.closeModal();
      UI.renderInventory();
    }));
    acts.appendChild(UI.btn('放入快捷栏', () => {
      G.assignHotbar(id, -1);
      UI.closeModal();
      UI.renderInventory();
      UI.refreshHotbar();
    }));
    acts.appendChild(UI.btn('丢弃', () => {
      G.removeItem(id, 1);
      UI.closeModal();
      UI.renderInventory();
    }));
    body.appendChild(acts);
    UI.openModal();
  };

  UI.btn = function (label, fn, cls) {
    const b = U.el('button', 'btn' + (cls ? ' ' + cls : ''), label);
    b.addEventListener('click', fn);
    return b;
  };

  /* ============================================================
   *  合成
   * ============================================================ */
  UI.renderCraft = function () {
    if (!el.craft) return;
    const body = U.clear(el.craft.querySelector('.panel-body'));
    const near = G.nearStation();

    const tabs = U.el('div', 'tabs');
    const listWrap = U.el('div', 'recipe-list');
    const TABS = [
      { key: 'all', name: '全部' },
      { key: 'basic', name: '基础' },
      { key: 'workbench', name: '工作台' },
      { key: 'furnace', name: '熔炉' }
    ];
    let active = 'all';

    const draw = () => {
      U.clear(listWrap);
      DATA.RECIPES.forEach((r) => {
        if (active !== 'all' && r.station !== active) return;
        const need = r.in.map(([id, n]) => ({ id, n, have: G.countItem(id) }));
        const can = need.every((x) => x.have >= x.n);
        const stationOk = !r.station || (near === r.station);
        const row = U.el('div', 'recipe' + (can && stationOk ? '' : ' dim'));
        const outItem = DATA.ITEMS[r.out[0]];
        const img = document.createElement('img');
        img.src = Sprites.iconDataURL(r.out[0]);
        img.className = 'recipe-icon';
        row.appendChild(img);
        const info = U.el('div', 'recipe-info');
        info.appendChild(U.el('div', 'recipe-name', outItem.name + (r.out[1] > 1 ? ' ×' + r.out[1] : '')));
        info.appendChild(U.el('div', 'recipe-desc', r.desc));
        const ing = U.el('div', 'recipe-ing');
        need.forEach((x) => {
          const s = U.el('span', 'ing' + (x.have >= x.n ? '' : ' lack'),
            DATA.ITEMS[x.id].name + ' ' + x.have + '/' + x.n);
          ing.appendChild(s);
        });
        info.appendChild(ing);
        if (r.station && !stationOk) info.appendChild(U.el('div', 'recipe-warn', '需要站在' + (r.station === 'workbench' ? '工作台' : '熔炉') + '旁'));
        row.appendChild(info);
        const b = UI.btn(can && stationOk ? '制作' : '材料不足', () => {
          if (G.craft(r.id)) { UI.renderCraft(); UI.refreshHotbar(); }
        }, can && stationOk ? 'btn-primary' : '');
        b.disabled = !(can && stationOk);
        row.appendChild(b);
        listWrap.appendChild(row);
      });
    };

    TABS.forEach((t) => {
      const b = U.el('button', 'tab', t.name);
      b.addEventListener('click', () => {
        active = t.key;
        tabs.querySelectorAll('.tab').forEach((x) => x.classList.remove('active'));
        b.classList.add('active');
        draw();
      });
      if (t.key === 'all') b.classList.add('active');
      tabs.appendChild(b);
    });

    body.appendChild(tabs);
    body.appendChild(listWrap);
    draw();
  };

  /* ============================================================
   *  商店
   * ============================================================ */
  UI.renderShop = function () {
    if (!el.shop) return;
    const body = U.clear(el.shop.querySelector('.panel-body'));
    const tabs = U.el('div', 'tabs');
    const content = U.el('div', 'shop-content');
    let active = 'seed';

    const TABS = [
      { key: 'seed', name: '种子' },
      { key: 'good', name: '杂货' },
      { key: 'upgrade', name: '升级' },
      { key: 'sell', name: '出售' }
    ];

    const draw = () => {
      U.clear(content);
      if (active === 'seed') {
        const season = DATA.SEASONS[G.time.season];
        content.appendChild(U.el('p', 'panel-note', '当前是' + season.name + '季，只有当季作物能正常生长。'));
        const list = U.el('div', 'shop-list');
        Object.keys(DATA.CROPS).forEach((k) => {
          const c = DATA.CROPS[k];
          const seedId = c.seed;
          const inSeason = c.season.indexOf(season.key) >= 0;
          const row = U.el('div', 'shop-row' + (inSeason ? '' : ' dim'));
          const img = document.createElement('img');
          img.src = Sprites.iconDataURL(seedId);
          img.className = 'recipe-icon';
          row.appendChild(img);
          const info = U.el('div', 'recipe-info');
          info.appendChild(U.el('div', 'recipe-name', c.name + '种子'));
          info.appendChild(U.el('div', 'recipe-desc',
            c.season.map((s) => DATA.SEASONS.find((x) => x.key === s).name).join('/') + '季 · ' +
            (c.stages + 1) + ' 天成熟 · 售价 ' + c.sell + ' 金' + (c.regrow ? ' · 可重复收获' : '')));
          row.appendChild(info);
          const b = UI.btn(c.buy + ' 金', () => {
            if (G.buy(seedId, c.buy)) { UI.renderShop(); UI.refreshHotbar(); }
          }, 'btn-primary');
          row.appendChild(b);
          list.appendChild(row);
        });
        content.appendChild(list);
      } else if (active === 'good') {
        const list = U.el('div', 'shop-list');
        DATA.SHOP_GOODS.forEach((g) => {
          const item = DATA.ITEMS[g.id];
          const row = U.el('div', 'shop-row');
          const img = document.createElement('img');
          img.src = Sprites.iconDataURL(g.id);
          img.className = 'recipe-icon';
          row.appendChild(img);
          const info = U.el('div', 'recipe-info');
          info.appendChild(U.el('div', 'recipe-name', item.name + (g.count ? ' ×' + g.count : '')));
          info.appendChild(U.el('div', 'recipe-desc', item.desc));
          row.appendChild(info);
          const b = UI.btn(g.price + ' 金', () => {
            if (G.buy(g.id, g.price, g.count || 1)) { UI.renderShop(); UI.refreshHotbar(); }
          }, 'btn-primary');
          row.appendChild(b);
          list.appendChild(row);
        });
        content.appendChild(list);
      } else if (active === 'upgrade') {
        const list = U.el('div', 'shop-list');
        DATA.SHOP_UPGRADES.forEach((up) => {
          const lv = G.upgradeLevel(up.id);
          const maxed = lv >= up.costs.length;
          const cost = maxed ? 0 : up.costs[lv];
          const row = U.el('div', 'shop-row');
          const info = U.el('div', 'recipe-info');
          info.appendChild(U.el('div', 'recipe-name', up.name + '  (Lv.' + lv + '/' + up.costs.length + ')'));
          info.appendChild(U.el('div', 'recipe-desc', up.desc));
          row.appendChild(info);
          const b = UI.btn(maxed ? '已满级' : cost + ' 金', () => {
            if (G.buyUpgrade(up.id, cost)) { UI.renderShop(); }
          }, 'btn-primary');
          b.disabled = maxed;
          row.appendChild(b);
          list.appendChild(row);
        });
        content.appendChild(list);
      } else {
        const list = U.el('div', 'shop-list');
        const sellable = G.sellableList();
        if (!sellable.length) {
          content.appendChild(U.el('p', 'panel-note', '背包里没有可出售的物品。'));
        }
        sellable.forEach((s) => {
          const item = DATA.ITEMS[s.id];
          const price = Farming.sellPrice(s.id, G);
          const row = U.el('div', 'shop-row');
          const img = document.createElement('img');
          img.src = Sprites.iconDataURL(s.id);
          img.className = 'recipe-icon';
          row.appendChild(img);
          const info = U.el('div', 'recipe-info');
          info.appendChild(U.el('div', 'recipe-name', item.name + ' ×' + s.count));
          info.appendChild(U.el('div', 'recipe-desc', '单价 ' + price + ' 金'));
          row.appendChild(info);
          row.appendChild(UI.btn('卖 1 个 (' + price + ')', () => {
            G.sellItem(s.id, 1);
            UI.renderShop();
          }, 'btn-primary'));
          row.appendChild(UI.btn('全卖 (' + price * s.count + ')', () => {
            G.sellItem(s.id, s.count);
            UI.renderShop();
          }));
          list.appendChild(row);
        });
        content.appendChild(list);
      }
    };

    TABS.forEach((t) => {
      const b = U.el('button', 'tab', t.name);
      b.addEventListener('click', () => {
        active = t.key;
        tabs.querySelectorAll('.tab').forEach((x) => x.classList.remove('active'));
        b.classList.add('active');
        draw();
      });
      if (t.key === 'seed') b.classList.add('active');
      tabs.appendChild(b);
    });
    body.appendChild(tabs);
    body.appendChild(content);
    draw();
  };

  /* ============================================================
   *  任务指引
   * ============================================================ */
  UI.renderQuests = function () {
    if (!el.quests) return;
    const body = U.clear(el.quests.querySelector('.panel-body'));
    const ps = G.playerStats;
    body.appendChild(U.el('h3', 'panel-h', '旅程指引'));
    DATA.QUESTS.forEach((q) => {
      const done = q.check(ps);
      const row = U.el('div', 'quest' + (done ? ' done' : ''));
      row.appendChild(U.el('span', 'quest-mark', done ? '✔' : '○'));
      const info = U.el('div', 'quest-info');
      info.appendChild(U.el('div', 'quest-name', q.name));
      info.appendChild(U.el('div', 'quest-desc', q.desc));
      row.appendChild(info);
      body.appendChild(row);
    });

    body.appendChild(U.el('h3', 'panel-h', '统计'));
    const st = U.el('div', 'stat-grid');
    const s = ps.stats;
    const rows = [
      ['开垦次数', s.tilled], ['种植次数', s.planted], ['浇水次数', s.watered],
      ['收获次数', s.harvested], ['出售次数', s.sold], ['挖掘次数', s.mined],
      ['击杀怪物', s.killed], ['最深层数', s.maxFloor], ['击败首领', s.bossKilled],
      ['游戏天数', G.time.day]
    ];
    rows.forEach(([k, v]) => {
      st.appendChild(U.el('span', 'stat-k', k));
      st.appendChild(U.el('span', 'stat-v', String(v)));
    });
    body.appendChild(st);
  };

  /* ============================================================
   *  帮助
   * ============================================================ */
  const HELP_HTML = `
    <h3 class="panel-h">操作说明</h3>
    <div class="help-grid">
      <div class="help-col">
        <h4>移动</h4>
        <ul>
          <li><b>W A S D</b> / <b>方向键</b> — 移动</li>
          <li><b>鼠标左键</b> — 挥剑攻击 / 使用工具</li>
          <li><b>鼠标右键</b> — 放置方块 / 快捷使用</li>
          <li><b>Space</b> — 疾风步（无敌帧）</li>
          <li><b>Shift</b> — 疾跑</li>
        </ul>
        <h4>农场</h4>
        <ul>
          <li><b>E</b> — 交互（开垦/种植/浇水/收获）</li>
          <li>工具：<b>锄头</b>开垦，<b>水壶</b>浇水，<b>镰刀</b>收获加成</li>
          <li>播种前先在快捷栏选中种子</li>
          <li>作物需浇水 + 当季，每过一天长一阶段</li>
          <li>雨天自动浇水；雪天停止生长</li>
          <li><b>E</b> 站在床上可睡到天亮</li>
        </ul>
      </div>
      <div class="help-col">
        <h4>战斗</h4>
        <ul>
          <li><b>鼠标左键</b> — 挥剑（自动朝向鼠标）</li>
          <li><b>Space</b> — 疾风步（无敌帧）</li>
          <li><b>F</b> — 剑气（Lv.2）</li>
          <li><b>R</b> — 治愈术（Lv.3，需药草）</li>
          <li><b>C</b> — 震地（Lv.5）</li>
          <li><b>Q</b> — 饮用治疗药水</li>
          <li><b>1~9</b> — 切换快捷栏</li>
          <li>受击会打断，闪避可躲过伤害</li>
        </ul>
        <h4>界面</h4>
        <ul>
          <li><b>I / Tab</b> — 背包</li>
          <li><b>B</b> — 合成</li>
          <li><b>P</b> — 商店（需靠近柜台）</li>
          <li><b>H</b> — 帮助</li>
          <li><b>V</b> — 开关触屏按钮</li>
          <li><b>Esc</b> — 菜单 / 关闭面板</li>
        </ul>
      </div>
    </div>
    <h3 class="panel-h">玩法提示</h3>
    <p class="panel-note">
      白天照料农田：<b>开垦 → 播种 → 浇水 → 收获 → 卖出</b>。<br>
      攒够钱升级工具与农田，再去东南角的<b>深渊裂隙</b>挑战地牢。<br>
      地牢每层随机生成，第 5 层有 Boss「泥王」，击败后带回<b>泥王徽记</b>。<br>
      游戏每 200 秒过一天，睡眠可跳过夜晚（夜晚农场会刷怪）。
    </p>
  `;

  UI.renderHelp = function () {
    if (!el.help) return;
    const body = U.clear(el.help.querySelector('.panel-body'));
    body.innerHTML = HELP_HTML;
  };

  /* ============================================================
   *  弹窗
   * ============================================================ */
  UI.openModal = function () {
    el.modal.style.display = 'block';
    el.overlay.style.display = 'block';
  };
  UI.closeModal = function () {
    el.modal.style.display = 'none';
    if (!UI.currentPanel) el.overlay.style.display = 'none';
  };

  /* ============================================================
   *  小地图
   * ============================================================ */
  UI.buildMinimap = function () {
    if (!el.mapBox) return;
    el.mapBox.width = 130; el.mapBox.height = 130;
  };

  UI.drawMinimap = function () {
    const cv = el.mapBox;
    if (!cv || !G.world || !cv.getContext) return;
    const g = cv.getContext('2d');
    const w = G.world;
    const scale = Math.min(cv.width / w.w, cv.height / w.h);
    g.clearRect(0, 0, cv.width, cv.height);
    g.fillStyle = w.kind === 'dungeon' ? '#15151d' : '#2c4a22';
    g.fillRect(0, 0, cv.width, cv.height);

    /* 只绘制可通行区域 */
    const T = WorldTile();
    for (let y = 0; y < w.h; y += 1) {
      for (let x = 0; x < w.w; x += 1) {
        const t = w.grid.get(x, y);
        const def = DATA.TILES[t];
        if (!def) continue;
        if (def.solid) continue;
        g.fillStyle = w.kind === 'dungeon'
          ? (t === 'lava' ? '#a33' : t === 'ice' ? '#8fc4dc' : '#4a4a56')
          : (t === 'water' ? '#3a7bd5' : t === 'farmland' || t === 'wetland' ? '#8b6a43' : t === 'soil' ? '#7a5c39' : '#4d8a37');
        g.fillRect(x * scale, y * scale, Math.max(1, scale), Math.max(1, scale));
      }
    }
    /* 玩家 */
    const px = (G.player.x + 6) * scale, py = (G.player.y + 7) * scale;
    g.fillStyle = '#ffe08a';
    g.fillRect(px - 1, py - 1, 3, 3);
  };

  function WorldTile() { return 16; }

  /* ============================================================
   *  触屏开关
   * ============================================================ */
  UI.toggleTouch = function () {
    if (!el.touchLayer) return;
    root.Input.showTouch = !root.Input.showTouch;
    el.touchLayer.style.display = root.Input.showTouch ? 'block' : 'none';
  };

  root.UI = UI;
})(typeof window !== 'undefined' ? window : globalThis);
