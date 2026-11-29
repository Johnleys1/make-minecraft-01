// Everything the player reads on screen: lives, shard count, the gravity compass,
// the block hotbar, toasts, and the title / win / lose screens. Pure DOM, no canvas.

import { BLOCKS, HOTBAR } from './blocks.js';

const $ = (id) => document.getElementById(id);

export class Hud {
  constructor() {
    this.el = {
      hud: $('hud'),
      lives: $('lives'),
      shards: $('shards'),
      timer: $('timer'),
      gravity: $('gravity'),
      gravityName: $('gravity-name'),
      nearest: $('nearest'),
      hotbar: $('hotbar'),
      toast: $('toast'),
      title: $('overlay-title'),
      end: $('overlay-end'),
      endTitle: $('end-title'),
      endKicker: $('end-kicker'),
      endText: $('end-text'),
      endShards: $('end-shards'),
      endTime: $('end-time'),
      endSeed: $('end-seed'),
      seedLabel: $('seed-label'),
      flash: $('flash'),
    };
    this.slots = [];
    this.toastTimer = 0;
    this.buildHotbar();
  }

  buildHotbar() {
    this.el.hotbar.innerHTML = '';
    this.slots = HOTBAR.map((blockId, index) => {
      const def = BLOCKS[blockId];
      const slot = document.createElement('div');
      slot.className = 'slot';
      slot.innerHTML = `
        <span class="key">${index + 1}</span>
        <span class="swatch" style="background:${def.swatch}"></span>
        <span class="name">${(def.short ?? def.name).toUpperCase()}</span>
      `;
      slot.title = def.name;
      this.el.hotbar.appendChild(slot);
      return slot;
    });
  }

  onSelectSlot(callback) {
    this.slots.forEach((slot, index) => slot.addEventListener('click', () => callback(index)));
  }

  selectSlot(index) {
    this.slots.forEach((slot, i) => slot.classList.toggle('active', i === index));
  }

  showPlay(seed) {
    this.el.title.classList.add('hidden');
    this.el.end.classList.add('hidden');
    this.el.hud.classList.remove('hidden');
    this.el.seedLabel.textContent = String(seed);
    this.el.endSeed.textContent = String(seed);
  }

  showTitle(seed) {
    this.el.title.classList.remove('hidden');
    this.el.end.classList.add('hidden');
    this.el.hud.classList.add('hidden');
    this.el.seedLabel.textContent = String(seed);
  }

  showEnd(win, { shards, total, time, seed }) {
    this.el.hud.classList.add('hidden');
    this.el.title.classList.add('hidden');
    this.el.end.classList.remove('hidden');
    this.el.endTitle.textContent = win ? 'SKY CLEARED' : 'GAME OVER';
    this.el.endTitle.className = win ? 'win' : 'lose';
    this.el.endKicker.textContent = win ? 'all six shards gathered' : 'the sky keeps you';
    this.el.endText.textContent = win
      ? 'Both islands are yours, top and bottom. The run is complete.'
      : 'You slipped past both islands and the void took a life too many.';
    this.el.endShards.textContent = `${shards} / ${total}`;
    this.el.endTime.textContent = formatTime(time);
    this.el.endSeed.textContent = String(seed);
  }

  hideEnd() {
    this.el.end.classList.add('hidden');
  }

  setLives(lives, max) {
    const marks = [];
    for (let i = 0; i < max; i++) marks.push(i < lives ? '♦' : '◇');
    this.el.lives.textContent = marks.join(' ');
  }

  setShards(count, total) {
    this.el.shards.textContent = `${count} / ${total}`;
  }

  setTime(seconds) {
    this.el.timer.textContent = formatTime(seconds);
  }

  setGravity(flipped) {
    this.el.gravity.classList.toggle('flipped', flipped);
    this.el.gravityName.textContent = flipped ? 'UP' : 'DOWN';
    this.el.hud.classList.toggle('sky-side', flipped);
  }

  setNearest(shard) {
    if (!shard) {
      this.el.nearest.textContent = 'all found';
      return;
    }
    const metres = Math.max(0, shard.distance);
    const where = shard.onSky ? 'sky' : 'low';
    const sealed = shard.hidden && metres < 5 ? ' · sealed' : '';
    this.el.nearest.textContent = `${metres < 1.5 ? 'here' : `${metres.toFixed(0)}m`} ${where}${sealed}`;
  }

  toast(text, seconds = 1.6) {
    this.el.toast.textContent = text;
    this.el.toast.classList.add('show');
    this.toastTimer = seconds;
  }

  tick(dt) {
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.el.toast.classList.remove('show');
    }
  }

  flash() {
    this.el.flash.classList.add('on');
    window.setTimeout(() => this.el.flash.classList.remove('on'), 90);
  }
}

export function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}
