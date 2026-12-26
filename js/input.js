/* ============================================================
 * input.js — 键盘 / 鼠标 / 触屏 输入
 * ============================================================ */
(function (root) {
  'use strict';

  const U = root.U;
  const I = {};

  I.keys = Object.create(null);
  I.pressed = Object.create(null);     // 本帧刚按下
  I.mouse = { x: 0, y: 0, wx: 0, wy: 0, down: false, right: false, rdown: false, wheel: 0, movedAt: -9999 };
  I.touch = { active: false, joy: { x: 0, y: 0 }, buttons: Object.create(null) };
  I.showTouch = false;

  const KEYMAP = {
    KeyW: 'up', ArrowUp: 'up',
    KeyS: 'down', ArrowDown: 'down',
    KeyA: 'left', ArrowLeft: 'left',
    KeyD: 'right', ArrowRight: 'right',
    KeyE: 'interact',
    KeyQ: 'potion',
    KeyR: 'heal',
    KeyF: 'wave',
    KeyC: 'quake',
    Space: 'dash',
    ShiftLeft: 'run', ShiftRight: 'run',
    KeyI: 'inventory', Tab: 'inventory',
    KeyB: 'craft',
    KeyP: 'shop',
    KeyH: 'help',
    Escape: 'menu',
    KeyV: 'toggleTouch',
    Digit1: 'slot1', Digit2: 'slot2', Digit3: 'slot3', Digit4: 'slot4', Digit5: 'slot5',
    Digit6: 'slot6', Digit7: 'slot7', Digit8: 'slot8', Digit9: 'slot9',
    Enter: 'confirm'
  };

  I.init = function (canvas, G) {
    /* --- 键盘 --- */
    window.addEventListener('keydown', (e) => {
      const a = KEYMAP[e.code];
      if (a) {
        if (!I.keys[a]) I.pressed[a] = true;
        I.keys[a] = true;
        if (e.code === 'Tab' || e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
      }
      if (e.code === 'Digit1' || e.code === 'Digit2' || e.code === 'Digit3' || e.code === 'Digit4' ||
        e.code === 'Digit5' || e.code === 'Digit6' || e.code === 'Digit7' || e.code === 'Digit8' || e.code === 'Digit9') {
        const n = parseInt(e.code.slice(5), 10) - 1;
        G.selectSlot(n);
      }
    });
    window.addEventListener('keyup', (e) => {
      const a = KEYMAP[e.code];
      if (a) I.keys[a] = false;
    });
    window.addEventListener('blur', () => { I.keys = Object.create(null); I.mouse.down = false; I.mouse.rdown = false; });

    /* --- 鼠标 --- */
    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      I.mouse.x = e.clientX - r.left;
      I.mouse.y = e.clientY - r.top;
      I.mouse.movedAt = performance.now();
    });
    canvas.addEventListener('mousedown', (e) => {
      if (e.button === 0) { I.mouse.down = true; I.pressed.attack = true; }
      if (e.button === 2) { I.mouse.rdown = true; I.pressed.place = true; }
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) I.mouse.down = false;
      if (e.button === 2) I.mouse.rdown = false;
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('wheel', (e) => {
      I.mouse.wheel += e.deltaY > 0 ? 1 : -1;
      e.preventDefault();
    }, { passive: false });

    /* --- 触屏 --- */
    const joystick = document.getElementById('joystick');
    const knob = document.getElementById('joystick-knob');
    if (joystick) {
      let joyId = null, cx = 0, cy = 0, radius = 42;
      const start = (e) => {
        const t = e.changedTouches ? e.changedTouches[0] : e;
        joyId = t.identifier !== undefined ? t.identifier : 'mouse';
        const r = joystick.getBoundingClientRect();
        cx = r.left + r.width / 2; cy = r.top + r.height / 2;
        radius = r.width / 2 - 12;
        I.touch.active = true;
        move(e);
        e.preventDefault();
      };
      const move = (e) => {
        if (I.touch.active === false) return;
        const list = e.changedTouches ? Array.from(e.changedTouches) : [e];
        for (const t of list) {
          const id = t.identifier !== undefined ? t.identifier : 'mouse';
          if (id !== joyId) continue;
          let dx = t.clientX - cx, dy = t.clientY - cy;
          const d = Math.hypot(dx, dy);
          if (d > radius) { dx = dx / d * radius; dy = dy / d * radius; }
          I.touch.joy.x = dx / radius;
          I.touch.joy.y = dy / radius;
          if (knob) knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
        }
        e.preventDefault();
      };
      const end = (e) => {
        const list = e.changedTouches ? Array.from(e.changedTouches) : [e];
        for (const t of list) {
          const id = t.identifier !== undefined ? t.identifier : 'mouse';
          if (id !== joyId) continue;
          I.touch.active = false;
          I.touch.joy.x = 0; I.touch.joy.y = 0;
          if (knob) knob.style.transform = 'translate(0,0)';
        }
      };
      joystick.addEventListener('touchstart', start, { passive: false });
      joystick.addEventListener('touchmove', move, { passive: false });
      joystick.addEventListener('touchend', end);
      joystick.addEventListener('touchcancel', end);
      joystick.addEventListener('mousedown', start);
      window.addEventListener('mousemove', (e) => { if (I.touch.active) move(e); });
      window.addEventListener('mouseup', end);
    }

    /* 触屏按钮 */
    document.querySelectorAll('[data-btn]').forEach((el) => {
      const act = el.getAttribute('data-btn');
      const down = (e) => {
        el.classList.add('active');
        if (act === 'attack') { I.touch.buttons.attack = true; I.pressed.attack = true; }
        else if (act === 'interact') { I.touch.buttons.interact = true; I.pressed.interact = true; }
        else if (act === 'dash') { I.touch.buttons.dash = true; I.pressed.dash = true; }
        else if (act === 'wave') { I.touch.buttons.wave = true; I.pressed.wave = true; }
        else if (act === 'heal') { I.touch.buttons.heal = true; I.pressed.heal = true; }
        else if (act === 'menu') { I.touch.buttons.menu = true; I.pressed.menu = true; }
        e.preventDefault();
      };
      const up = (e) => {
        el.classList.remove('active');
        if (act === 'attack') I.touch.buttons.attack = false;
        if (act === 'interact') I.touch.buttons.interact = false;
        if (act === 'dash') I.touch.buttons.dash = false;
        if (act === 'wave') I.touch.buttons.wave = false;
        if (act === 'heal') I.touch.buttons.heal = false;
        if (act === 'menu') I.touch.buttons.menu = false;
      };
      el.addEventListener('touchstart', down, { passive: false });
      el.addEventListener('touchend', up);
      el.addEventListener('touchcancel', up);
      el.addEventListener('mousedown', down);
      el.addEventListener('mouseup', up);
    });
  };

  /** 每帧末清理 pressed */
  I.endFrame = function () {
    I.pressed = Object.create(null);
    I.mouse.wheel = 0;
  };

  /** 取得归一化移动向量 */
  I.moveVector = function () {
    let x = 0, y = 0;
    if (I.keys.left) x -= 1;
    if (I.keys.right) x += 1;
    if (I.keys.up) y -= 1;
    if (I.keys.down) y += 1;
    if (I.touch.active) {
      if (Math.abs(I.touch.joy.x) > 0.18) x += I.touch.joy.x;
      if (Math.abs(I.touch.joy.y) > 0.18) y += I.touch.joy.y;
    }
    const len = Math.hypot(x, y);
    if (len > 1) { x /= len; y /= len; }
    return { x, y };
  };

  I.isDown = function (a) { return !!I.keys[a]; };
  I.wasPressed = function (a) { return !!I.pressed[a]; };

  root.Input = I;
})(typeof window !== 'undefined' ? window : globalThis);
