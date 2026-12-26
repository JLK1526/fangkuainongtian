/* ============================================================
 * entities.js — 玩家、怪物、投射物、粒子与实时动作战斗
 * ============================================================ */
(function (root) {
  'use strict';

  const U = root.U, DATA = root.DATA, World = root.World, Sprites = root.Sprites;
  const E = {};

  /* ============================================================
   *  玩家
   * ============================================================ */
  E.Player = function (x, y) {
    this.x = x; this.y = y;
    this.w = 12; this.h = 14;
    this.dir = 0;                 // 0下 1左 2右 3上
    this.frame = 0;
    this.moving = false;
    this.swing = 0;               // 挥击动画剩余时间
    this.swingCd = 0;
    this.hurtFlash = 0;
    this.invuln = 0;
    this.attackAnim = 0;
    this.dashCd = 0;
    this.dashing = 0;
    this.dashDx = 0; this.dashDy = 0;
    this.slow = 0;               // 减速剩余时间（霜影）
    this.chill = 0;
    this.burn = 0;
    this.swingHitIds = {};        // 本次挥击已命中的怪物
  };

  E.Player.prototype.move = function (world, dx, dy, dt) {
    const speed = 92 * (this.slow > 0 ? 0.55 : 1);
    if (this.dashing > 0) {
      World.moveEntity(world, this, this.dashDx * 260 * dt, this.dashDy * 260 * dt);
      this.dashing -= dt;
      this.moving = true;
      return;
    }
    const len = Math.hypot(dx, dy);
    if (len > 0) {
      dx /= len; dy /= len;
      World.moveEntity(world, this, dx * speed * dt, dy * speed * dt);
      this.moving = true;
      /* 朝向：优先取按键方向 */
      if (Math.abs(dx) > Math.abs(dy)) this.dir = dx > 0 ? 2 : 1;
      else this.dir = dy > 0 ? 0 : 3;
    } else {
      this.moving = false;
    }
  };

  E.Player.prototype.centerX = function () { return this.x + this.w / 2; };
  E.Player.prototype.centerY = function () { return this.y + this.h / 2; };
  E.Player.prototype.tx = function () { return Math.floor(this.centerX() / World.TILE); };
  E.Player.prototype.ty = function () { return Math.floor(this.centerY() / World.TILE); };

  /* ============================================================
   *  怪物
   * ============================================================ */
  E.Monster = function (kind, x, y, level) {
    const def = DATA.MONSTERS[kind];
    this.kind = kind;
    this.def = def;
    this.x = x; this.y = y;
    this.w = def.w; this.h = def.h;
    this.dir = 0;
    this.frame = 0;
    this.animT = 0;
    this.maxHp = Math.round(def.hp * (1 + (level - 1) * 0.28));
    this.hp = this.maxHp;
    this.dmg = Math.round(def.dmg * (1 + (level - 1) * 0.16));
    this.speed = def.speed;
    this.state = 'idle';         // idle / chase / windup / attack / hurt / dead
    this.stateT = 0;
    this.cd = 0;
    this.hurtFlash = 0;
    this.knockX = 0; this.knockY = 0;
    this.dead = false;
    this.deadT = 0;
    this.wanderX = x; this.wanderY = y;
    this.wanderT = U.rand(1, 3);
    this.aggro = false;
    this.spawnT = 0.35;          // 出生渐显
    this.summonCd = U.rand(4, 8);
    this.phase = 1;
    this.lastHitBy = null;
  };

  E.Monster.prototype.centerX = function () { return this.x + this.w / 2; };
  E.Monster.prototype.centerY = function () { return this.y + this.h / 2; };

  /** 怪物 AI 状态机 */
  E.Monster.prototype.update = function (world, dt, player, G) {
    if (this.dead) { this.deadT += dt; return; }
    this.spawnT = Math.max(0, this.spawnT - dt);
    this.hurtFlash = Math.max(0, this.hurtFlash - dt);
    this.animT += dt;
    this.cd = Math.max(0, this.cd - dt);
    this.stateT += dt;

    const dx = player.centerX() - this.centerX();
    const dy = player.centerY() - this.centerY();
    const dist = Math.hypot(dx, dy);
    const los = World.lineOfSight(world, this.centerX(), this.centerY(), player.centerX(), player.centerY());

    /* 分离同种怪物，避免堆叠 */
    let sepX = 0, sepY = 0;
    for (const m of G.monsters) {
      if (m === this || m.dead) continue;
      const ox = this.centerX() - m.centerX(), oy = this.centerY() - m.centerY();
      const od = Math.hypot(ox, oy);
      const minD = (this.w + m.w) * 0.55;
      if (od > 0.01 && od < minD) {
        const push = (minD - od) / minD;
        sepX += (ox / od) * push; sepY += (oy / od) * push;
      }
    }

    switch (this.state) {
      case 'idle': {
        this.wanderT -= dt;
        if (this.wanderT <= 0) {
          this.wanderT = U.rand(1.2, 3.2);
          const a = U.rand(0, Math.PI * 2);
          this.wanderX = this.centerX() + Math.cos(a) * 40;
          this.wanderY = this.centerY() + Math.sin(a) * 40;
        }
        if (dist < this.def.aggro && los) { this.state = 'chase'; this.stateT = 0; }
        else {
          const wx = this.wanderX - this.centerX(), wy = this.wanderY - this.centerY();
          const wd = Math.hypot(wx, wy);
          if (wd > 4) {
            World.moveEntity(world, this, (wx / wd) * this.speed * 0.4 * dt, (wy / wd) * this.speed * 0.4 * dt);
            this.dir = Math.abs(wx) > Math.abs(wy) ? (wx > 0 ? 2 : 1) : (wy > 0 ? 0 : 3);
            this.frame = Math.floor(this.animT * 6) % 4 < 2 ? 1 : 2;
          } else this.frame = 0;
        }
        break;
      }
      case 'chase': {
        if (dist > this.def.aggro * 1.6 || !los) {
          if (this.stateT > 4) { this.state = 'idle'; this.stateT = 0; this.aggro = false; }
        }
        const atkRange = this.kind === 'skeleton' ? 150 : (this.w + player.w) * 0.7 + 6;
        if (this.kind === 'skeleton') {
          /* 骷髅保持距离并射箭 */
          if (dist < 95) {
            World.moveEntity(world, this, -dx / dist * this.speed * dt, -dy / dist * this.speed * dt);
          } else if (dist > 170) {
            World.moveEntity(world, this, dx / dist * this.speed * dt, dy / dist * this.speed * dt);
          }
          this.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 2 : 1) : (dy > 0 ? 0 : 3);
          this.frame = Math.floor(this.animT * 6) % 4 < 2 ? 1 : 2;
          if (this.cd <= 0 && dist < 220 && los) {
            this.state = 'windup'; this.stateT = 0; this.cd = 1.6;
          }
        } else {
          if (dist > atkRange) {
            const nx = dx / dist, ny = dy / dist;
            World.moveEntity(world, this,
              (nx + sepX * 0.9) * this.speed * dt,
              (ny + sepY * 0.9) * this.speed * dt);
            this.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 2 : 1) : (dy > 0 ? 0 : 3);
            this.frame = Math.floor(this.animT * 6) % 4 < 2 ? 1 : 2;
          } else {
            this.frame = 0;
            if (this.cd <= 0) { this.state = 'windup'; this.stateT = 0; this.cd = this.kind === 'boss' ? 1.0 : 1.25; }
          }
        }
        break;
      }
      case 'windup': {
        this.frame = 0;
        if (this.stateT > (this.kind === 'boss' ? 0.45 : 0.35)) {
          this.state = 'attack'; this.stateT = 0;
          E.monsterAttack(this, world, player, G);
        }
        break;
      }
      case 'attack': {
        this.frame = 0;
        if (this.stateT > 0.22) { this.state = 'chase'; this.stateT = 0; }
        break;
      }
      case 'hurt': {
        World.moveEntity(world, this, this.knockX * dt, this.knockY * dt);
        this.knockX *= Math.pow(0.02, dt); this.knockY *= Math.pow(0.02, dt);
        if (this.stateT > 0.18) { this.state = 'chase'; this.stateT = 0; }
        break;
      }
    }

    /* 冲刺中的玩家撞开 */
    if (player.dashing > 0) {
      const pd = Math.hypot(player.centerX() - this.centerX(), player.centerY() - this.centerY());
      if (pd < 26) {
        const kx = (this.centerX() - player.centerX()) / (pd || 1);
        const ky = (this.centerY() - player.centerY()) / (pd || 1);
        this.knockX += kx * 260; this.knockY += ky * 260;
        this.state = 'hurt'; this.stateT = 0;
      }
    }

    /* Boss 阶段与召唤 */
    if (this.def.boss) {
      const hpRatio = this.hp / this.maxHp;
      const newPhase = hpRatio > 0.6 ? 1 : hpRatio > 0.3 ? 2 : 3;
      if (newPhase !== this.phase) {
        this.phase = newPhase;
        this.speed = this.def.speed * (1 + (newPhase - 1) * 0.35);
        E.spawnText(this.centerX(), this.centerY() - 20, '第 ' + newPhase + ' 阶段', '#ff5a6a');
        E.burst(this.centerX(), this.centerY(), 18, '#b58bd6');
      }
      this.summonCd -= dt;
      if (this.summonCd <= 0 && G.monsters.filter((m) => !m.dead && m.kind === 'slime').length < 6) {
        this.summonCd = 7;
        for (let i = 0; i < 2; i++) {
          const p = World.findFree(world, this.tx() + U.randInt(-4, 4), this.ty() + U.randInt(-4, 4));
          const m = new E.Monster('slime', p.x * World.TILE + 2, p.y * World.TILE + 2, 5);
          G.monsters.push(m);
          E.burst(m.centerX(), m.centerY(), 10, '#59d69a');
        }
      }
    }
  };
  E.Monster.prototype.tx = function () { return Math.floor(this.centerX() / World.TILE); };
  E.Monster.prototype.ty = function () { return Math.floor(this.centerY() / World.TILE); };

  /** 怪物发起攻击 */
  E.monsterAttack = function (m, world, player, G) {
    if (m.kind === 'skeleton') {
      const a = Math.atan2(player.centerY() - m.centerY(), player.centerX() - m.centerX());
      G.projectiles.push(new E.Projectile(
        m.centerX(), m.centerY(), Math.cos(a) * 150, Math.sin(a) * 150,
        { dmg: m.dmg * 0.8, life: 2.4, hostile: true, kind: 'arrow', color: '#d8d8e0' }
      ));
      return;
    }
    if (m.def.boss) {
      /* Boss 三种攻击模式轮换 */
      m.attackMode = ((m.attackMode || 0) + 1) % 3;
      if (m.attackMode === 0) {
        /* 范围震地 */
        for (let i = 0; i < 20; i++) {
          const a = (i / 20) * Math.PI * 2;
          G.projectiles.push(new E.Projectile(
            m.centerX(), m.centerY(), Math.cos(a) * 110, Math.sin(a) * 110,
            { dmg: m.dmg * 0.6, life: 1.6, hostile: true, kind: 'shock', color: '#b58bd6' }
          ));
        }
      } else if (m.attackMode === 1) {
        /* 直线冲锋 */
        const a = Math.atan2(player.centerY() - m.centerY(), player.centerX() - m.centerX());
        m.chargeX = Math.cos(a); m.chargeY = Math.sin(a);
        m.charging = 0.55;
      } else {
        /* 扇形弹幕 */
        const base = Math.atan2(player.centerY() - m.centerY(), player.centerX() - m.centerX());
        for (let i = -2; i <= 2; i++) {
          const a = base + i * 0.28;
          G.projectiles.push(new E.Projectile(
            m.centerX(), m.centerY(), Math.cos(a) * 135, Math.sin(a) * 135,
            { dmg: m.dmg * 0.5, life: 2.2, hostile: true, kind: 'shock', color: '#ff8ad8' }
          ));
        }
      }
      return;
    }

    /* 普通近战：判定碰撞 */
    const d = Math.hypot(player.centerX() - m.centerX(), player.centerY() - m.centerY());
    if (d < (m.w + player.w) * 0.75 + 8) {
      E.damagePlayer(player, m.dmg, G, m);
    }
  };

  /* ============================================================
   *  投射物
   * ============================================================ */
  E.Projectile = function (x, y, vx, vy, o) {
    this.x = x; this.y = y;
    this.vx = vx; this.vy = vy;
    this.w = 4; this.h = 4;
    this.life = o.life || 2;
    this.dmg = o.dmg || 5;
    this.hostile = !!o.hostile;
    this.kind = o.kind || 'bolt';
    this.color = o.color || '#f0e080';
    this.pierce = o.pierce || 0;
    this.dead = false;
    this.t = 0;
  };
  E.Projectile.prototype.update = function (world, dt, G) {
    this.t += dt;
    this.life -= dt;
    if (this.life <= 0) { this.dead = true; return; }
    const nx = this.x + this.vx * dt, ny = this.y + this.vy * dt;
    if (World.collide(world, nx - 2, ny - 2, 4, 4)) {
      this.dead = true;
      E.burst(this.x, this.y, 4, this.color);
      return;
    }
    this.x = nx; this.y = ny;
    if (this.hostile) {
      const p = G.player;
      if (U.rectHit(this.x - 2, this.y - 2, 4, 4, p.x, p.y, p.w, p.h)) {
        E.damagePlayer(p, this.dmg, G, null);
        this.dead = true;
        E.burst(this.x, this.y, 6, this.color);
      }
    }
  };

  /* ============================================================
   *  粒子 & 飘字
   * ============================================================ */
  E.burst = function (x, y, n, color) {
    for (let i = 0; i < n; i++) {
      const a = U.rand(0, Math.PI * 2), s = U.rand(20, 90);
      root.G.particles.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 20,
        life: U.rand(0.25, 0.6), max: 0.6, color: color || '#fff', size: U.rand(2, 4)
      });
    }
  };
  E.spawnText = function (x, y, text, color) {
    root.G.floaters.push({ x, y, text: String(text), color: color || '#fff', life: 1.1, vy: -26 });
  };

  /* ============================================================
   *  伤害结算
   * ============================================================ */
  E.damagePlayer = function (p, dmg, G, source) {
    if (p.invuln > 0) return;
    const armor = G.playerStats.def;
    const reduced = Math.max(1, dmg * (1 - armor * 0.055));
    G.playerStats.hp -= reduced;
    p.invuln = 0.55;
    p.hurtFlash = 0.3;
    E.burst(p.centerX(), p.centerY(), 8, '#ff5a6a');
    E.spawnText(p.centerX(), p.centerY() - 16, '-' + Math.round(reduced), '#ff7a7a');
    root.G.shake = Math.max(root.G.shake, 4);
    if (source) {
      const a = Math.atan2(p.centerY() - source.centerY(), p.centerX() - source.centerX());
      p.knockX = Math.cos(a) * 140; p.knockY = Math.sin(a) * 140;
    }
    if (source && source.def && source.def.fire) p.burn = 3;
    if (source && source.def && source.def.chill) p.chill = 4;
    if (G.playerStats.hp <= 0) E.playerDie(G);
  };

  E.playerDie = function (G) {
    G.playerStats.hp = Math.floor(G.playerStats.maxHp * 0.5);
    G.playerStats.mp = Math.floor(G.playerStats.maxMp * 0.5);
    /* 掉落部分金币 */
    const lost = Math.floor(G.playerStats.gold * 0.15);
    G.playerStats.gold -= lost;
    G.toast('你倒下了…… 醒来时已在农舍，损失 ' + lost + ' 金币。', '#ff7a7a');
    G.backToFarm();
  };

  /** 玩家挥剑 */
  E.playerAttack = function (G) {
    const p = G.player, ps = G.playerStats;
    if (p.swingCd > 0) return;
    const weapon = G.equipped.weapon ? DATA.ITEMS[G.equipped.weapon] : null;
    const baseDmg = weapon ? weapon.dmg : 4;
    const reach = weapon ? 22 + (weapon.dmg || 0) * 0.8 : 20;
    const arc = 1.15;                        // 弧度半角
    p.swing = 0.22;
    p.swingCd = 0.34;
    p.swingHitIds = {};

    const cx = p.centerX(), cy = p.centerY();
    const dirAng = [Math.PI / 2, Math.PI, 0, -Math.PI / 2][p.dir];
    const targets = G.monsters;

    for (const m of targets) {
      if (m.dead) continue;
      const dx = m.centerX() - cx, dy = m.centerY() - cy;
      const d = Math.hypot(dx, dy);
      if (d > reach + m.w) continue;
      const ang = Math.atan2(dy, dx);
      let diff = Math.abs(((ang - dirAng + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      if (diff > arc) continue;
      /* 暴击 */
      const crit = Math.random() < (ps.crit + (weapon && weapon.crit ? weapon.crit : 0));
      const dmg = Math.round(baseDmg * ps.atkMul * (crit ? 1.85 : 1) * U.rand(0.92, 1.08));
      m.hp -= dmg;
      m.hurtFlash = 0.18;
      m.state = 'hurt'; m.stateT = 0;
      const kb = (m.def.knockbackResist ? 1 - m.def.knockbackResist : 1) * 190;
      const na = Math.atan2(dy, dx);
      m.knockX += Math.cos(na) * kb;
      m.knockY += Math.sin(na) * kb;
      E.spawnText(m.centerX(), m.centerY() - 18, (crit ? 'CRIT ' : '') + dmg, crit ? '#ffd85a' : '#ffffff');
      E.burst(m.centerX(), m.centerY(), 6, crit ? '#ffd85a' : '#e8e8f0');
      root.G.shake = Math.max(root.G.shake, crit ? 5 : 2.5);
      ps.mp = Math.min(ps.maxMp, ps.mp + 1);
      if (m.hp <= 0) E.killMonster(G, m);
    }
  };

  E.killMonster = function (G, m) {
    if (m.dead) return;
    m.dead = true;
    m.deadT = 0;
    const ps = G.playerStats;
    ps.xp += m.def.xp;
    ps.stats.killed++;
    const gold = U.randInt(m.def.gold[0], m.def.gold[1]);
    ps.gold += gold;
    E.burst(m.centerX(), m.centerY(), 16, m.def.color);
    E.spawnText(m.centerX(), m.centerY() - 22, '+' + m.def.xp + ' XP', '#a8e8ff');
    /* 掉落 */
    for (const d of m.def.drops) {
      const [id, min, max, chance] = d;
      if (Math.random() < (chance !== undefined ? chance : 1)) {
        /* 唯一任务物品直接进背包，避免误丢导致任务无法完成 */
        if (id === 'boss_token' || id === 'key_vault') {
          G.addItem(id, U.randInt(min, max));
        } else {
          G.drops.push({ id, count: U.randInt(min, max), x: m.centerX(), y: m.centerY(), vx: U.rand(-40, 40), vy: U.rand(-40, 40), life: 90, t: 0 });
        }
      }
    }
    if (gold > 0) G.drops.push({ id: null, gold, x: m.centerX(), y: m.centerY(), vx: U.rand(-30, 30), vy: U.rand(-30, 30), life: 40, t: 0 });
    if (m.def.boss) {
      ps.stats.bossKilled++;
      G.onBossDefeated(m);
    }
    /* 升级检查 */
    while (ps.xp >= ps.xpNext) {
      ps.xp -= ps.xpNext;
      ps.level++;
      ps.xpNext = Math.round(DATA.BALANCE.xpBase * Math.pow(DATA.BALANCE.xpGrowth, ps.level - 1));
      ps.maxHp += DATA.BALANCE.hpPerLevel;
      ps.maxMp += DATA.BALANCE.mpPerLevel;
      ps.hp = ps.maxHp; ps.mp = ps.maxMp;
      ps.atkMul += 0.08;
      ps.stats.levelUps++;
      G.toast('升级！Lv.' + ps.level + '  生命+' + DATA.BALANCE.hpPerLevel + '  攻击+' + Math.round(ps.atkMul * 100) + '%', '#ffd85a');
      E.burst(ps.x, ps.y, 30, '#ffd85a');
    }
  };

  /* ============================================================
   *  技能
   * ============================================================ */
  E.castSkill = function (G, id) {
    const sk = DATA.SKILLS[id];
    const ps = G.playerStats, p = G.player;
    if (!sk) return;
    if (ps.level < sk.lvl) { G.toast('需要 Lv.' + sk.lvl + ' 才能使用【' + sk.name + '】', '#ff9a6a'); return; }
    if (G.skillCd[id] > 0) return;
    if (sk.mp && ps.mp < sk.mp) { G.toast('魔力不足', '#7fb0ff'); return; }
    if (sk.stamina && ps.stamina < sk.stamina) { G.toast('体力不足', '#ffcf6a'); return; }
    if (sk.herb && G.countItem('herb') < sk.herb) { G.toast('需要 1 个药草', '#9fe06a'); return; }

    if (sk.mp) ps.mp -= sk.mp;
    if (sk.stamina) ps.stamina -= sk.stamina;
    if (sk.herb) G.removeItem('herb', sk.herb);
    G.skillCd[id] = sk.cd;

    if (id === 'wave') {
      const dirAng = [Math.PI / 2, Math.PI, 0, -Math.PI / 2][p.dir];
      const cx = p.centerX(), cy = p.centerY();
      for (let i = 0; i < 3; i++) {
        G.projectiles.push(new E.Projectile(
          cx + Math.cos(dirAng) * (12 + i * 14), cy + Math.sin(dirAng) * (12 + i * 14),
          Math.cos(dirAng) * 210, Math.sin(dirAng) * 210,
          { dmg: 22 + ps.level * 4, life: 0.85, hostile: false, kind: 'wave', color: '#9fe8ff', pierce: 3 }
        ));
      }
      E.burst(cx, cy, 10, '#9fe8ff');
      G.shake = Math.max(G.shake, 3);
    } else if (id === 'heal') {
      const heal = 45 + ps.level * 8;
      ps.hp = Math.min(ps.maxHp, ps.hp + heal);
      E.spawnText(p.centerX(), p.centerY() - 16, '+' + heal, '#8ee89a');
      E.burst(p.centerX(), p.centerY(), 18, '#8ee89a');
    } else if (id === 'quake') {
      const dmg = 30 + ps.level * 5;
      const cx = p.centerX(), cy = p.centerY();
      for (const m of G.monsters) {
        if (m.dead) continue;
        const d = Math.hypot(m.centerX() - cx, m.centerY() - cy);
        if (d < 110) {
          m.hp -= dmg;
          m.hurtFlash = 0.2;
          const na = Math.atan2(m.centerY() - cy, m.centerX() - cx);
          m.knockX += Math.cos(na) * 220; m.knockY += Math.sin(na) * 220;
          E.spawnText(m.centerX(), m.centerY() - 18, String(dmg), '#ffcf6a');
          if (m.hp <= 0) E.killMonster(G, m);
        }
      }
      G.shake = Math.max(G.shake, 9);
      E.burst(cx, cy, 26, '#c8a878');
    } else if (id === 'dash') {
      const ang = [Math.PI / 2, Math.PI, 0, -Math.PI / 2][p.dir];
      p.dashDx = Math.cos(ang); p.dashDy = Math.sin(ang);
      p.dashing = 0.18;
      p.invuln = Math.max(p.invuln, 0.26);
      E.burst(p.centerX(), p.centerY(), 8, '#c8e8ff');
    }
  };

  root.Entities = E;
})(typeof window !== 'undefined' ? window : globalThis);
