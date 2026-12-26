/* ============================================================
 * data.js — 静态数据表：方块 / 物品 / 作物 / 配方 / 怪物 / 技能 / 商店
 * ============================================================ */
(function (root) {
  'use strict';

  const D = {};

  /* ================= 方块（地块）定义 =================
   * kind: ground 地面 | wall 墙体 | plant 植物 | liquid 液体 | prop 装饰 | build 建筑构件
   * solid: 是否阻挡移动
   * opaque: 是否遮挡视野（用于 dungeon 视野计算）
   * hardness: 挖掘耗时系数（0 = 不可挖）
   * tool: 需要工具 'pickaxe' | 'axe' | 'hoe' | null
   * drop: [物品id, 数量] 或 null
   */
  D.TILES = {};
  function T(id, o) {
    o.id = id;
    o.solid = o.solid !== undefined ? o.solid : false;
    o.opaque = o.opaque !== undefined ? o.opaque : false;
    o.hardness = o.hardness !== undefined ? o.hardness : 1;
    o.kind = o.kind || 'ground';
    D.TILES[id] = o;
    return o;
  }

  /* ---------- 农场地表 ---------- */
  T('grass', { name: '草地', kind: 'ground', hardness: 0.6, tool: 'hoe', drop: ['dirt', 1], main: true });
  T('soil', { name: '耕地', kind: 'ground', hardness: 0.6, tool: 'hoe', drop: ['dirt', 1], farmable: true });
  T('dirt', { name: '泥土', kind: 'ground', hardness: 0.6, tool: 'hoe', drop: ['dirt', 1] });
  T('glass', { name: '玻璃', kind: 'wall', solid: true, hardness: 1.0, tool: 'pickaxe', drop: ['glass', 1] });
  T('brick', { name: '红砖', kind: 'wall', solid: true, hardness: 2.0, tool: 'pickaxe', drop: ['brick', 1] });
  T('iron_ore', { name: '铁矿石', kind: 'wall', solid: true, hardness: 2.6, tool: 'pickaxe', drop: ['iron_ore', 1] });
  T('coal_ore', { name: '煤矿石', kind: 'wall', solid: true, hardness: 2.6, tool: 'pickaxe', drop: ['coal_ore', 1] });
  T('gold_ore', { name: '金矿石', kind: 'wall', solid: true, hardness: 2.6, tool: 'pickaxe', drop: ['gold_ore', 1] });
  T('workbench', { name: '工作台', kind: 'build', solid: true, hardness: 1.2, tool: 'axe', drop: ['workbench', 1] });
  T('chest_block', { name: '木箱', kind: 'build', solid: true, hardness: 1.0, tool: 'axe', drop: ['chest_block', 1] });
  T('furnace', { name: '熔炉', kind: 'build', solid: true, hardness: 2.2, tool: 'pickaxe', drop: ['furnace', 1] });
  T('farmland', { name: '耕地', kind: 'ground', hardness: 0.6, tool: 'hoe', drop: ['dirt', 1], farmable: true });
  T('wetland', { name: '湿耕地', kind: 'ground', hardness: 0.6, tool: 'hoe', drop: ['dirt', 1], farmable: true });
  T('path', { name: '土径', kind: 'ground', hardness: 0.5, tool: 'hoe', drop: ['dirt', 1] });
  T('sand', { name: '沙地', kind: 'ground', hardness: 0.5, tool: 'pickaxe', drop: ['sand', 1] });
  T('water', { name: '水', kind: 'liquid', hardness: 0, slow: true, drop: null });
  T('bedrock', { name: '基岩', kind: 'ground', hardness: -1, drop: null });

  /* ---------- 农场植被 / 建筑 ---------- */
  T('log', { name: '原木', kind: 'wall', solid: true, hardness: 1.6, tool: 'axe', drop: ['log', 1] });
  T('leaf', { name: '树叶', kind: 'plant', hardness: 0.3, tool: 'axe', drop: ['leaf', 1] });
  T('bush', { name: '灌木', kind: 'plant', solid: false, hardness: 0.4, tool: 'axe', drop: null });
  T('flower', { name: '野花', kind: 'plant', hardness: 0.1, drop: ['flower', 1] });
  T('herb', { name: '药草', kind: 'plant', hardness: 0.1, drop: ['herb', 1] });
  T('rock', { name: '巨石', kind: 'wall', solid: true, hardness: 2.2, tool: 'pickaxe', drop: ['cobble', 2] });
  T('wood_floor', { name: '木地板', kind: 'ground', hardness: 1.2, tool: 'axe', drop: ['plank', 1] });
  T('plank_wall', { name: '木墙', kind: 'wall', solid: true, hardness: 1.4, tool: 'axe', drop: ['plank', 1] });
  T('stone_wall', { name: '石墙', kind: 'wall', solid: true, hardness: 2.4, tool: 'pickaxe', drop: ['stone_block', 1] });
  T('door', { name: '门', kind: 'build', solid: false, hardness: 1.0, tool: 'axe', drop: ['plank', 1] });
  T('window', { name: '窗', kind: 'build', solid: true, hardness: 1.0, tool: 'axe', drop: ['plank', 1] });
  T('roof', { name: '屋顶', kind: 'build', solid: true, hardness: 1.2, tool: 'axe', drop: ['plank', 1] });
  T('fence', { name: '栅栏', kind: 'build', solid: true, hardness: 0.8, tool: 'axe', drop: ['fence', 1] });
  T('bed', { name: '床铺', kind: 'build', solid: true, hardness: 0.5, tool: 'axe', drop: null });
  T('shop_counter', { name: '柜台', kind: 'build', solid: true, hardness: 1.0, tool: 'axe', drop: ['plank', 1] });
  T('sign', { name: '路牌', kind: 'build', solid: false, hardness: 0.5, tool: 'axe', drop: ['plank', 1] });
  T('rift', { name: '深渊裂隙', kind: 'build', solid: true, hardness: -1, drop: null });
  T('well', { name: '水井', kind: 'build', solid: true, hardness: 1.5, tool: 'pickaxe', drop: ['cobble', 2] });
  T('sprinkler', { name: '洒水器', kind: 'build', solid: false, hardness: 0.8, tool: 'pickaxe', drop: ['sprinkler', 1] });
  T('torch_wall', { name: '火把', kind: 'build', solid: false, hardness: 0.2, drop: ['torch', 1], light: true });

  /* ---------- 地下城 ---------- */
  T('dfloor', { name: '石板地', kind: 'ground', hardness: 0.5, tool: 'pickaxe', drop: ['cobble', 1] });
  T('dwall', { name: '岩壁', kind: 'wall', solid: true, opaque: true, hardness: 2.6, tool: 'pickaxe', drop: ['cobble', 2] });
  T('dfloor_moss', { name: '苔藓地', kind: 'ground', hardness: 0.5, tool: 'pickaxe', drop: ['cobble', 1] });
  T('dwall_moss', { name: '苔藓岩壁', kind: 'wall', solid: true, opaque: true, hardness: 2.6, tool: 'pickaxe', drop: ['cobble', 2] });
  T('dfloor_ember', { name: '焦土', kind: 'ground', hardness: 0.5, tool: 'pickaxe', drop: ['cobble', 1] });
  T('dwall_ember', { name: '焦岩壁', kind: 'wall', solid: true, opaque: true, hardness: 2.8, tool: 'pickaxe', drop: ['cobble', 2] });
  T('dfloor_frost', { name: '冰面', kind: 'ground', hardness: 0.5, tool: 'pickaxe', drop: ['cobble', 1] });
  T('dwall_frost', { name: '寒冰壁', kind: 'wall', solid: true, opaque: true, hardness: 2.6, tool: 'pickaxe', drop: ['cobble', 2] });
  T('dfloor_abyss', { name: '深渊地', kind: 'ground', hardness: 0.5, tool: 'pickaxe', drop: ['cobble', 1] });
  T('dwall_abyss', { name: '深渊壁', kind: 'wall', solid: true, opaque: true, hardness: 3.0, tool: 'pickaxe', drop: ['cobble', 2] });
  T('lava', { name: '岩浆', kind: 'liquid', solid: false, damage: 2, drop: null });
  T('ice', { name: '寒冰', kind: 'ground', hardness: 0.6, tool: 'pickaxe', drop: null, slip: true });
  T('spikes', { name: '尖刺', kind: 'build', solid: false, damage: 1, drop: null });
  T('stairs', { name: '下行阶梯', kind: 'build', solid: false, hardness: -1, drop: null });
  T('locked_door', { name: '封印门', kind: 'build', solid: true, hardness: -1, drop: null });
  T('rune', { name: '归途符文', kind: 'build', solid: false, hardness: -1, drop: null });
  T('crate', { name: '补给箱', kind: 'build', solid: true, hardness: 0.6, tool: 'axe', drop: ['plank', 2] });
  T('rubble', { name: '碎石堆', kind: 'ground', hardness: 0.8, tool: 'pickaxe', drop: ['cobble', 1] });

  /* ================= 物品 =================
   * kind: block 方块 | tool 工具 | weapon 武器 | armor 防具 | seed 种子
   *       food 食物 | potion 药剂 | material 材料 | misc 杂项 | upgrade 升级券
   */
  D.ITEMS = {};
  function I(id, name, kind, o) {
    o = o || {};
    o.id = id;
    o.name = name;
    o.kind = kind;
    o.stack = o.stack || (kind === 'block' || kind === 'material' || kind === 'seed' ? 99 : kind === 'food' || kind === 'potion' ? 20 : 1);
    o.sell = o.sell || 0;
    o.buy = o.buy !== undefined ? o.buy : null;
    o.desc = o.desc || '';
    D.ITEMS[id] = o;
    return o;
  }

  /* ---------- 方块类物品 ---------- */
  I('dirt', '泥土', 'block', { tile: 'dirt', sell: 2, desc: '最普通的泥土，铺路可用。' });
  I('cobble', '圆石', 'block', { tile: 'rock', sell: 4, desc: '从巨石上敲下的碎石。' });
  I('sand', '沙子', 'block', { tile: 'sand', sell: 3, desc: '细腻的沙子，可烧制玻璃。' });
  I('log', '原木', 'block', { tile: 'log', sell: 6, desc: '砍树得到的原木。' });
  I('plank', '木板', 'block', { tile: 'plank_wall', sell: 8, desc: '最通用的建材。' });
  I('leaf', '树叶', 'block', { tile: 'leaf', sell: 2, desc: '透风的树叶。' });
  I('glass', '玻璃', 'block', { tile: 'glass', sell: 14, desc: '透光且坚硬。' });
  I('brick', '红砖', 'block', { tile: 'brick', sell: 12, desc: '烧制而成的砖块。' });
  I('stone_block', '石砖', 'block', { tile: 'stone_wall', sell: 10, desc: '规整的石料。' });
  I('iron_ore', '铁矿石', 'block', { tile: 'iron_ore', sell: 18, desc: '含铁的矿石。' });
  I('coal_ore', '煤矿石', 'block', { tile: 'coal_ore', sell: 10, desc: '燃烧的煤炭。' });
  I('gold_ore', '金矿石', 'block', { tile: 'gold_ore', sell: 30, desc: '闪耀的金矿石。' });
  I('torch', '火把', 'block', { tile: 'torch_wall', sell: 5, desc: '放上墙面的火把，可以照明。' });
  I('fence', '栅栏', 'block', { tile: 'fence', sell: 4, desc: '围合农地的好帮手。' });
  I('flower', '野花', 'material', { sell: 3, desc: '路边采的小花。' });
  I('herb', '药草', 'material', { sell: 7, desc: '常见的草药，能制药。' });
  I('workbench', '工作台', 'block', { tile: 'workbench', sell: 40, desc: '站在旁边才能制作进阶物品。' });
  I('chest_block', '木箱', 'block', { tile: 'chest_block', sell: 45, desc: '存放战利品的箱子。' });
  I('furnace', '熔炉', 'block', { tile: 'furnace', sell: 55, desc: '冶炼矿石的地方。' });
  I('sprinkler', '洒水器', 'block', { tile: 'sprinkler', sell: 90, desc: '自动浇灌四周的耕地。' });

  /* ---------- 工具 ---------- */
  const TOOL = (id, name, tool, tier, o) => I(id, name, 'tool', Object.assign({ tool, tier, power: 1 + tier * 0.55, speed: 1 + tier * 0.4 }, o || {}));
  TOOL('pick_wood', '木镐', 'pickaxe', 1, { sell: 12, desc: '能挖石头，但很吃力。' });
  TOOL('pick_stone', '石镐', 'pickaxe', 2, { sell: 30, desc: '挖矿好帮手。' });
  TOOL('pick_iron', '铁镐', 'pickaxe', 3, { sell: 85, desc: '开采矿石的利器。' });
  TOOL('pick_steel', '钢镐', 'pickaxe', 4, { sell: 220, desc: '极快的开采速度。' });
  TOOL('axe_wood', '木斧', 'axe', 1, { sell: 12, desc: '砍树勉强够用。' });
  TOOL('axe_stone', '石斧', 'axe', 2, { sell: 30, desc: '伐木效率翻倍。' });
  TOOL('axe_iron', '铁斧', 'axe', 3, { sell: 85, desc: '伐木如切菜。' });
  TOOL('hoe_wood', '木锄', 'hoe', 1, { sell: 14, desc: '可以开垦土地。' });
  TOOL('hoe_iron', '铁锄', 'hoe', 2, { sell: 60, desc: '开垦速度更快。' });
  I('can_wood', '木水壶', 'tool', { tool: 'can', tier: 1, sell: 40, capacity: 20, desc: '一次浇灌 1 格，容量 20。' });
  I('can_iron', '铁水壶', 'tool', { tool: 'can', tier: 2, sell: 130, capacity: 45, desc: '容量 45，浇灌更快。' });
  I('can_gold', '金水壶', 'tool', { tool: 'can', tier: 3, sell: 320, capacity: 90, desc: '容量 90，浇灌 3 格范围。' });
  I('sickle', '镰刀', 'tool', { tool: 'sickle', tier: 1, sell: 70, desc: '收获时额外产出作物。' });

  /* ---------- 武器 ---------- */
  const SWORD = (id, name, dmg, o) => I(id, name, 'weapon', Object.assign({ dmg, speed: 1 }, o || {}));
  SWORD('sword_wood', '木剑', 6, { sell: 20, desc: '聊胜于无。' });
  SWORD('sword_stone', '石剑', 11, { sell: 55, desc: '结实耐用。' });
  SWORD('sword_iron', '铁剑', 17, { sell: 150, desc: '地下城标配。' });
  SWORD('sword_steel', '钢剑', 24, { sell: 420, desc: '锋利得能切开石头。' });
  SWORD('sword_crystal', '晶辉剑', 33, { sell: 1000, desc: '深渊结晶锻造的利刃。', crit: 0.15 });

  /* ---------- 防具 ---------- */
  const ARMOR = (id, name, def, o) => I(id, name, 'armor', Object.assign({ def }, o || {}));
  ARMOR('armor_cloth', '布衣', 1, { sell: 25, desc: '聊胜于无的防护。' });
  ARMOR('armor_leather', '皮甲', 3, { sell: 70, desc: '轻盈的兽皮护甲。' });
  ARMOR('armor_iron', '铁甲', 6, { sell: 210, desc: '厚重的铁片甲。' });
  ARMOR('armor_steel', '钢甲', 9, { sell: 600, desc: '真正的骑士装备。' });
  ARMOR('armor_crystal', '晶辉护甲', 13, { sell: 1500, desc: '深渊结晶编织的护甲。' });

  /* ---------- 材料 ---------- */
  I('stick', '木棍', 'material', { sell: 3, desc: '合成的基础。' });
  I('coal', '煤炭', 'material', { sell: 5, desc: '燃料。' });
  I('charcoal', '木炭', 'material', { sell: 8, desc: '烧木头得到的炭。' });
  I('iron_ingot', '铁锭', 'material', { sell: 35, desc: '锻造的好材料。' });
  I('gold_ingot', '金锭', 'material', { sell: 70, desc: '财富的象征。' });
  I('leather', '皮革', 'material', { sell: 28, desc: '蛛兽的皮。' });
  I('slime_gel', '史莱姆凝块', 'material', { sell: 12, desc: '黏糊糊的。' });
  I('bone', '骨头', 'material', { sell: 14, desc: '碎骨兵的遗骸。' });
  I('silk', '蛛丝', 'material', { sell: 20, desc: '坚韧的丝线。' });
  I('ember', '余烬', 'material', { sell: 45, desc: '永不熄灭的余火。' });
  I('frost', '霜晶', 'material', { sell: 45, desc: '极寒凝结的晶体。' });
  I('essence', '精华', 'material', { sell: 80, desc: '怪物体内凝聚的力量。' });

  /* ---------- 消耗品 ---------- */
  I('bread', '面包', 'food', { sell: 22, heal: 30, desc: '恢复 30 点生命。' });
  I('health_potion', '治疗药水', 'potion', { sell: 60, heal: 70, desc: '恢复 70 点生命。' });
  I('energy_drink', '精力饮料', 'potion', { sell: 35, stamina: 100, desc: '回满体力。' });
  I('fert', '肥料', 'misc', { sell: 40, desc: '使用后让作物立即成长一阶段。' });
  I('key_vault', '宝库钥匙', 'misc', { sell: 0, desc: '开启地下城中的封印门。' });
  I('boss_token', '泥王徽记', 'misc', { sell: 0, desc: '击败洞窟领主的证明。' });

  /* ---------- 升级券（商店直接购买） ---------- */
  I('farm_expand', '农田扩建令', 'upgrade', { sell: 0, desc: '使用后扩展一块农田。' });
  I('bag_expand', '仓库扩容令', 'upgrade', { sell: 0, desc: '使用后扩展 6 格背包。' });

  /* ---------- 种子 & 作物 ---------- */
  D.CROPS = {
    turnip: { name: '萝卜', seed: 'seed_turnip', produce: 'turnip', stages: 3, season: ['spring'], growDays: 1, regrow: 0, sell: 26, buy: 12 },
    potato: { name: '土豆', seed: 'seed_potato', produce: 'potato', stages: 4, season: ['spring'], growDays: 1, regrow: 0, sell: 44, buy: 18 },
    wheat: { name: '小麦', seed: 'seed_wheat', produce: 'wheat', stages: 3, season: ['spring', 'summer', 'autumn'], growDays: 1, regrow: 0, sell: 40, buy: 14 },
    tomato: { name: '番茄', seed: 'seed_tomato', produce: 'tomato', stages: 4, season: ['summer'], growDays: 1, regrow: 2, sell: 78, buy: 26 },
    corn: { name: '玉米', seed: 'seed_corn', produce: 'corn', stages: 5, season: ['summer'], growDays: 1, regrow: 0, sell: 110, buy: 30 },
    cranberry: { name: '蔓越莓', seed: 'seed_cranberry', produce: 'cranberry', stages: 4, season: ['autumn'], growDays: 1, regrow: 3, sell: 120, buy: 32 },
    pumpkin: { name: '南瓜', seed: 'seed_pumpkin', produce: 'pumpkin', stages: 5, season: ['autumn'], growDays: 1, regrow: 0, sell: 190, buy: 40 },
    frostberry: { name: '霜莓', seed: 'seed_frostberry', produce: 'frostberry', stages: 4, season: ['winter'], growDays: 1, regrow: 2, sell: 88, buy: 24 }
  };
  Object.keys(D.CROPS).forEach((k) => {
    const c = D.CROPS[k];
    I(c.seed, c.name + '种子', 'seed', { sell: Math.round(c.buy * 0.5), buy: c.buy, crop: k, desc: '种在耕地上，' + c.season.join('/') + '季生长，每阶段 1 天。' });
    I(c.produce, c.name, 'food', { sell: c.sell, heal: k === 'pumpkin' ? 40 : 15, crop: k, desc: '新鲜的' + c.name + '，售价 ' + c.sell + ' 金。' });
  });

  /* ================= 配方 ================= */
  /* station: null 随时可做 | 'workbench' 需站在工作台旁 | 'furnace' 需站在熔炉旁 */
  D.RECIPES = [
    { id: 'plank', out: ['plank', 4], in: [['log', 1]], desc: '把原木劈成木板' },
    { id: 'stick', out: ['stick', 4], in: [['plank', 2]], desc: '削出木棍' },
    { id: 'charcoal', out: ['charcoal', 2], in: [['log', 1]], station: 'furnace', desc: '闷烧原木' },
    { id: 'torch', out: ['torch', 4], in: [['stick', 1], ['coal', 1]], desc: '照明用的火把' },
    { id: 'workbench', out: ['workbench', 1], in: [['plank', 4]], desc: '解锁进阶制作' },
    { id: 'chest_block', out: ['chest_block', 1], in: [['plank', 6]], desc: '存放战利品' },
    { id: 'furnace', out: ['furnace', 1], in: [['cobble', 8]], desc: '解锁冶炼' },
    { id: 'fence', out: ['fence', 3], in: [['stick', 3]], desc: '围起你的农田' },
    { id: 'bread', out: ['bread', 1], in: [['wheat', 3]], desc: '烤一份面包' },
    { id: 'herb_potion', out: ['health_potion', 2], in: [['herb', 2], ['slime_gel', 1]], desc: '熬制治疗药水' },
    { id: 'energy_drink', out: ['energy_drink', 2], in: [['herb', 1], ['flower', 2]], desc: '调制精力饮料' },
    { id: 'iron_ingot', out: ['iron_ingot', 1], in: [['iron_ore', 2], ['coal', 1]], station: 'furnace', desc: '冶炼铁锭' },
    { id: 'gold_ingot', out: ['gold_ingot', 1], in: [['gold_ore', 2], ['coal', 1]], station: 'furnace', desc: '冶炼金锭' },
    { id: 'stone_block', out: ['stone_block', 2], in: [['cobble', 4]], station: 'furnace', desc: '烧结石砖' },
    { id: 'brick', out: ['brick', 2], in: [['cobble', 2], ['coal', 1]], station: 'furnace', desc: '烧制红砖' },
    { id: 'glass', out: ['glass', 2], in: [['sand', 3], ['coal', 1]], station: 'furnace', desc: '烧制玻璃' },
    { id: 'sword_stone', out: ['sword_stone', 1], in: [['stick', 2], ['cobble', 4]], station: 'workbench', desc: '石剑' },
    { id: 'sword_iron', out: ['sword_iron', 1], in: [['stick', 2], ['iron_ingot', 2]], station: 'workbench', desc: '铁剑' },
    { id: 'sword_steel', out: ['sword_steel', 1], in: [['stick', 3], ['iron_ingot', 4], ['essence', 1]], station: 'workbench', desc: '钢剑' },
    { id: 'sword_crystal', out: ['sword_crystal', 1], in: [['stick', 3], ['essence', 3], ['ember', 2]], station: 'workbench', desc: '晶辉剑' },
    { id: 'pick_stone', out: ['pick_stone', 1], in: [['stick', 2], ['cobble', 3]], station: 'workbench', desc: '石镐' },
    { id: 'pick_iron', out: ['pick_iron', 1], in: [['stick', 2], ['iron_ingot', 3]], station: 'workbench', desc: '铁镐' },
    { id: 'pick_steel', out: ['pick_steel', 1], in: [['stick', 2], ['iron_ingot', 4], ['essence', 1]], station: 'workbench', desc: '钢镐' },
    { id: 'axe_stone', out: ['axe_stone', 1], in: [['stick', 2], ['cobble', 3]], station: 'workbench', desc: '石斧' },
    { id: 'axe_iron', out: ['axe_iron', 1], in: [['stick', 2], ['iron_ingot', 3]], station: 'workbench', desc: '铁斧' },
    { id: 'hoe_iron', out: ['hoe_iron', 1], in: [['stick', 2], ['iron_ingot', 2]], station: 'workbench', desc: '铁锄' },
    { id: 'can_iron', out: ['can_iron', 1], in: [['iron_ingot', 2], ['plank', 1]], station: 'workbench', desc: '铁水壶' },
    { id: 'can_gold', out: ['can_gold', 1], in: [['gold_ingot', 2], ['iron_ingot', 1]], station: 'workbench', desc: '金水壶' },
    { id: 'sickle', out: ['sickle', 1], in: [['iron_ingot', 1], ['stick', 1]], station: 'workbench', desc: '镰刀' },
    { id: 'armor_leather', out: ['armor_leather', 1], in: [['leather', 4], ['silk', 2]], station: 'workbench', desc: '皮甲' },
    { id: 'armor_iron', out: ['armor_iron', 1], in: [['iron_ingot', 5]], station: 'workbench', desc: '铁甲' },
    { id: 'armor_steel', out: ['armor_steel', 1], in: [['iron_ingot', 6], ['essence', 2]], station: 'workbench', desc: '钢甲' },
    { id: 'armor_crystal', out: ['armor_crystal', 1], in: [['essence', 4], ['frost', 3], ['ember', 3]], station: 'workbench', desc: '晶辉护甲' }
  ];

  /* 洒水器：需要铁锭与玻璃，站在工作台旁制作 */
  D.RECIPES.push({ id: 'sprinkler', out: ['sprinkler', 1], in: [['iron_ingot', 2], ['glass', 1]], station: 'workbench', desc: '自动浇灌四周耕地' });

  /* ================= 怪物 ================= */
  D.MONSTERS = {
    slime: {
      name: '青苔史莱姆', hp: 30, dmg: 6, speed: 38, aggro: 130, xp: 9, gold: [3, 9], w: 14, h: 12,
      color: '#59d69a', dark: '#2f9a68', behavior: 'chase', knock: 1,
      drops: [['slime_gel', 1, 2, 0.85]], desc: '弹跳前进的软体生物。'
    },
    bat: {
      name: '洞窟蝙蝠', hp: 20, dmg: 5, speed: 66, aggro: 170, xp: 7, gold: [2, 7], w: 12, h: 10,
      color: '#8c6bd6', dark: '#4a3385', behavior: 'erratic', knock: 1.4,
      drops: [['essence', 1, 1, 0.2]], desc: '飞行轨迹飘忽不定。'
    },
    skeleton: {
      name: '碎骨兵', hp: 48, dmg: 11, speed: 42, aggro: 175, xp: 16, gold: [6, 16], w: 13, h: 16,
      color: '#e8e6da', dark: '#9d9a88', behavior: 'chase', knock: 0.7,
      drops: [['bone', 1, 2, 0.8], ['iron_ore', 1, 1, 0.25]], desc: '持剑的骷髅士兵。'
    },
    spider: {
      name: '洞穴蛛', hp: 40, dmg: 9, speed: 58, aggro: 165, xp: 14, gold: [5, 13], w: 16, h: 12,
      color: '#4a3b57', dark: '#241b2e', behavior: 'chase', knock: 1.2,
      drops: [['silk', 1, 3, 0.85], ['leather', 1, 1, 0.35]], desc: '行动迅速的地穴猎手。'
    },
    golem: {
      name: '石心魔像', hp: 120, dmg: 20, speed: 26, aggro: 150, xp: 42, gold: [14, 30], w: 20, h: 22,
      color: '#8b8f98', dark: '#4d525c', behavior: 'chase', knock: 0.15, knockbackResist: 0.85,
      drops: [['essence', 1, 2, 0.7], ['iron_ore', 2, 3, 0.6]], desc: '沉重迟缓，但一擊致命。'
    },
    ash_wraith: {
      name: '灰烬怨灵', hp: 70, dmg: 15, speed: 50, aggro: 180, xp: 30, gold: [10, 24], w: 14, h: 18,
      color: '#e0713c', dark: '#7a2f18', behavior: 'chase', knock: 1.1, fire: true,
      drops: [['ember', 1, 2, 0.55]], desc: '周身缠绕着余火。'
    },
    frost_shade: {
      name: '霜影', hp: 78, dmg: 16, speed: 46, aggro: 185, xp: 33, gold: [12, 26], w: 14, h: 18,
      color: '#7fd8e8', dark: '#2c6a7d', behavior: 'chase', knock: 1.1, chill: true,
      drops: [['frost', 1, 2, 0.55]], desc: '寒气会 slows 你的动作。'
    },
    boss_king: {
      name: '洞窟领主 · 泥王', hp: 700, dmg: 30, speed: 34, aggro: 400, xp: 400, gold: [120, 220], w: 30, h: 30,
      color: '#b58bd6', dark: '#4a2c6b', behavior: 'boss', knock: 0.05, knockbackResist: 0.95, boss: true,
      drops: [['boss_token', 1, 1, 1], ['essence', 3, 6, 1], ['ember', 2, 4, 0.8], ['frost', 2, 4, 0.8]],
      desc: '深渊最深处的主人，体型庞大且会召唤随从。'
    }
  };

  /* ================= 技能 ================= */
  D.SKILLS = {
    wave: { name: '剑气', key: 'F', mp: 10, cd: 0.9, lvl: 2, desc: '向前斩出一道剑气，造成 22+等级×4 伤害。' },
    heal: { name: '治愈术', key: 'R', mp: 18, cd: 6, lvl: 3, herb: 1, desc: '消耗 1 药草，恢复 45+等级×8 生命。' },
    quake: { name: '震地', key: 'C', mp: 24, cd: 5, lvl: 5, desc: '以自身为中心震击周围敌人，造成 30+等级×5 伤害。' },
    dash: { name: '疾风步', key: 'Space', stamina: 22, cd: 0.7, lvl: 1, desc: '向移动方向冲刺，期间无敌帧。' }
  };

  /* ================= 季节 & 天气 ================= */
  D.SEASONS = [
    { key: 'spring', name: '春', days: 7, tint: '#7ad46a', tintAmt: 0.04 },
    { key: 'summer', name: '夏', days: 7, tint: '#f2d64b', tintAmt: 0.03 },
    { key: 'autumn', name: '秋', days: 7, tint: '#e08a3c', tintAmt: 0.05 },
    { key: 'winter', name: '冬', days: 7, tint: '#a8d8f0', tintAmt: 0.07 }
  ];

  D.WEATHERS = {
    sunny: { name: '晴', sky: '#7ec8f2', cloud: 0.15, rain: 0, wind: 0.2 },
    cloudy: { name: '多云', sky: '#9fb3c4', cloud: 0.65, rain: 0, wind: 0.4 },
    rain: { name: '雨', sky: '#6d7f92', cloud: 0.9, rain: 1, wind: 0.6, waterAll: true },
    storm: { name: '雷雨', sky: '#4a5566', cloud: 1, rain: 1.4, wind: 1, waterAll: true, lightning: true },
    snow: { name: '雪', sky: '#c8d8e6', cloud: 0.8, rain: 0, snow: 1, wind: 0.5 },
    fog: { name: '雾', sky: '#c0c6cc', cloud: 0.4, rain: 0, wind: 0.1, fog: true }
  };

  /* 每季天气权重 */
  D.WEATHER_TABLE = {
    spring: [['sunny', 46], ['cloudy', 22], ['rain', 26], ['fog', 6]],
    summer: [['sunny', 56], ['cloudy', 18], ['rain', 18], ['storm', 8]],
    autumn: [['sunny', 38], ['cloudy', 26], ['rain', 24], ['fog', 12]],
    winter: [['sunny', 26], ['cloudy', 30], ['snow', 36], ['fog', 8]]
  };

  /* ================= 地下城楼层主题 ================= */
  D.FLOORS = [
    { floor: 1, name: '苔藓石窟', wall: 'dwall', floorT: 'dfloor', monsters: ['slime', 'slime', 'bat'], count: 6, boss: false },
    { floor: 2, name: '碎骨回廊', wall: 'dwall', floorT: 'dfloor', monsters: ['slime', 'bat', 'skeleton'], count: 8, boss: false },
    { floor: 3, name: '熔痕裂隙', wall: 'dwall_ember', floorT: 'dfloor_ember', monsters: ['skeleton', 'spider', 'ash_wraith'], count: 10, boss: false, hazard: 'lava' },
    { floor: 4, name: '霜噬地穴', wall: 'dwall_frost', floorT: 'dfloor_frost', monsters: ['spider', 'ash_wraith', 'frost_shade', 'golem'], count: 12, boss: false, hazard: 'ice' },
    { floor: 5, name: '深渊核心', wall: 'dwall_abyss', floorT: 'dfloor_abyss', monsters: ['frost_shade', 'golem'], count: 10, boss: true }
  ];

  /* ================= 商店 ================= */
  D.SHOP_SEEDS = Object.keys(D.CROPS).map((k) => D.CROPS[k].seed);
  D.SHOP_GOODS = [
    { id: 'health_potion', price: 60 },
    { id: 'energy_drink', price: 35 },
    { id: 'bread', price: 24 },
    { id: 'fert', price: 40 },
    { id: 'torch', price: 12, count: 4 },
    { id: 'workbench', price: 90 },
    { id: 'furnace', price: 130 }
  ];
  D.SHOP_UPGRADES = [
    { id: 'farm', name: '农田扩建', desc: '将农田向右下方扩展（当前 12×8）。', costs: [260, 620, 1400, 2800] },
    { id: 'bag', name: '仓库扩容', desc: '背包 +6 格。', costs: [180, 420, 900] },
    { id: 'can', name: '洒水装置', desc: '农田获得自动洒水器，耕地每日自动浇水。', costs: [1200] }
  ];

  /* ================= 指引任务 ================= */
  D.QUESTS = [
    { id: 'till', name: '开垦第一块地', desc: '用锄头把草地变成耕地。', check: (s) => s.stats.tilled >= 1 },
    { id: 'plant', name: '播下第一颗种子', desc: '在耕地上种下一颗种子。', check: (s) => s.stats.planted >= 1 },
    { id: 'water', name: '给作物浇水', desc: '用洒水壶给耕地浇水。', check: (s) => s.stats.watered >= 1 },
    { id: 'harvest', name: '第一次收获', desc: '收获成熟的作物。', check: (s) => s.stats.harvested >= 1 },
    { id: 'sell', name: '卖出第一笔钱', desc: '在商店卖掉农产品。', check: (s) => s.stats.sold >= 1 },
    { id: 'mine', name: '凿开巨石', desc: '用镐挖掉一块石头。', check: (s) => s.stats.mined >= 1 },
    { id: 'kill', name: '击退怪物', desc: '击败任意一只怪物。', check: (s) => s.stats.killed >= 1 },
    { id: 'dungeon', name: '踏入深渊', desc: '从裂隙进入地下城。', check: (s) => s.stats.dungeonEntered >= 1 },
    { id: 'floor3', name: '深入三层', desc: '到达地下城第 3 层。', check: (s) => s.stats.maxFloor >= 3 },
    { id: 'boss', name: '击败泥王', desc: '击败洞窟领主 · 泥王。', check: (s) => s.stats.bossKilled >= 1 }
  ];

  /* ================= 数值平衡 ================= */
  D.BALANCE = {
    daySeconds: 200,          // 一天 = 200 秒
    startHour: 6,
    seasonDays: 7,
    baseMaxHp: 100,
    hpPerLevel: 14,
    baseMaxMp: 30,
    mpPerLevel: 6,
    baseMaxStamina: 100,
    xpBase: 60,
    xpGrowth: 1.55,
    sellMul: 1,               // 摊位等级加成
    slotBase: 30
  };

  root.DATA = D;
})(typeof window !== 'undefined' ? window : globalThis);
