// Draws the block texture atlas with canvas 2D calls: every pixel of every block
// face is generated here, so the game ships no image files and borrows no art.

import * as THREE from '../vendor/three.module.min.js';
import { TILE } from './blocks.js';

export const TILE_PX = 16;
export const ATLAS_COLS = 8;
export const ATLAS_ROWS = 2;

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function speckle(ctx, rand, x, y, w, h, colors, count, size = 1) {
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = colors[Math.floor(rand() * colors.length)];
    const px = x + Math.floor(rand() * (w - size));
    const py = y + Math.floor(rand() * (h - size));
    ctx.fillRect(px, py, size, size);
  }
}

const painters = {
  [TILE.stratus](ctx, x, y) {
    const rand = rng(11);
    ctx.fillStyle = '#8b8fa3';
    ctx.fillRect(x, y, 16, 16);
    for (let row = 0; row < 16; row++) {
      if (row % 5 === 0) {
        ctx.fillStyle = 'rgba(70,74,92,0.35)';
        ctx.fillRect(x, y + row, 16, 1);
      }
    }
    speckle(ctx, rand, x, y, 16, 16, ['#9ba0b4', '#787c90', '#a7abbe', '#6c7085'], 26);
  },

  [TILE.glowmossTop](ctx, x, y) {
    const rand = rng(23);
    ctx.fillStyle = '#4aa77f';
    ctx.fillRect(x, y, 16, 16);
    speckle(ctx, rand, x, y, 16, 16, ['#57bd93', '#3f9671', '#68d3a5'], 40);
    for (let i = 0; i < 9; i++) {
      const px = x + Math.floor(rand() * 15);
      const py = y + Math.floor(rand() * 15);
      ctx.fillStyle = '#7ee8b8';
      ctx.fillRect(px, py, 1, 2);
      ctx.fillStyle = '#2f8a67';
      ctx.fillRect(px + 1, py + 1, 1, 1);
    }
  },

  [TILE.glowmossSide](ctx, x, y) {
    const rand = rng(31);
    ctx.fillStyle = '#56402f';
    ctx.fillRect(x, y, 16, 16);
    speckle(ctx, rand, x, y + 4, 16, 12, ['#634b37', '#463426', '#6e543d'], 20);
    ctx.fillStyle = '#4aa77f';
    ctx.fillRect(x, y, 16, 4);
    speckle(ctx, rand, x, y, 16, 4, ['#57bd93', '#3f9671', '#68d3a5'], 12);
    for (let i = 0; i < 7; i++) {
      const px = x + Math.floor(rand() * 15);
      const len = 2 + Math.floor(rand() * 4);
      ctx.fillStyle = '#57bd93';
      ctx.fillRect(px, y + 4, 1, len);
    }
  },

  [TILE.duskdirt](ctx, x, y) {
    const rand = rng(47);
    ctx.fillStyle = '#57412f';
    ctx.fillRect(x, y, 16, 16);
    speckle(ctx, rand, x, y, 16, 16, ['#634b37', '#463426', '#6e543d', '#3a2a1e'], 34);
  },

  [TILE.cloudglass](ctx, x, y) {
    const rand = rng(59);
    ctx.fillStyle = '#c3e3ef';
    ctx.fillRect(x, y, 16, 16);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 1;
    for (let i = -16; i < 16; i += 6) {
      ctx.beginPath();
      ctx.moveTo(x + i, y + 16);
      ctx.lineTo(x + i + 16, y);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(116,176,201,0.55)';
    for (let i = -16; i < 16; i += 6) {
      ctx.beginPath();
      ctx.moveTo(x + i + 1, y + 16);
      ctx.lineTo(x + i + 17, y);
      ctx.stroke();
    }
    speckle(ctx, rand, x, y, 16, 16, ['#e8f7ff', '#a9d3e4'], 10);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillRect(x + 3, y + 3, 3, 1);
    ctx.fillRect(x + 3, y + 3, 1, 3);
  },

  [TILE.emberbrick](ctx, x, y) {
    const rand = rng(71);
    ctx.fillStyle = '#2b1a17';
    ctx.fillRect(x, y, 16, 16);
    for (let row = 0; row < 4; row++) {
      const offset = row % 2 === 0 ? 0 : 4;
      for (let col = -1; col < 2; col++) {
        const bx = x + offset + col * 8;
        const by = y + row * 4;
        const shade = ['#b9543a', '#a94a33', '#c35d40', '#9d442f'][Math.floor(rand() * 4)];
        ctx.fillStyle = shade;
        ctx.fillRect(bx, by, 7, 3);
        ctx.fillStyle = 'rgba(255,190,150,0.32)';
        ctx.fillRect(bx, by, 7, 1);
      }
    }
  },

  [TILE.nightsteel](ctx, x, y) {
    const rand = rng(83);
    for (let row = 0; row < 16; row++) {
      const t = row / 15;
      const v = Math.round(56 + t * 16);
      ctx.fillStyle = `rgb(${v - 8},${v + 2},${v + 24})`;
      ctx.fillRect(x, y + row, 16, 1);
    }
    ctx.fillStyle = 'rgba(20,28,44,0.7)';
    ctx.fillRect(x, y, 1, 16);
    ctx.fillRect(x + 15, y, 1, 16);
    ctx.fillStyle = '#9fb4d6';
    ctx.fillRect(x + 3, y + 3, 2, 2);
    ctx.fillRect(x + 11, y + 3, 2, 2);
    ctx.fillRect(x + 3, y + 11, 2, 2);
    ctx.fillRect(x + 11, y + 11, 2, 2);
    ctx.fillStyle = 'rgba(159,180,214,0.4)';
    ctx.fillRect(x + 7, y + 6, 2, 4);
    speckle(ctx, rand, x, y, 16, 16, ['#42536d', '#2f3c52'], 8);
  },

  [TILE.sunshard](ctx, x, y) {
    const rand = rng(97);
    ctx.fillStyle = '#8b8fa3';
    ctx.fillRect(x, y, 16, 16);
    speckle(ctx, rand, x, y, 16, 16, ['#9ba0b4', '#787c90'], 18);
    for (let i = 0; i < 7; i++) {
      const px = x + 1 + Math.floor(rand() * 13);
      const py = y + 1 + Math.floor(rand() * 13);
      ctx.fillStyle = rand() > 0.5 ? '#ffd166' : '#c79433';
      ctx.fillRect(px, py, 2, 1);
      ctx.fillRect(px, py + 1, 1, 1);
    }
    ctx.fillStyle = '#ffe9a8';
    ctx.fillRect(x + 6, y + 9, 2, 1);
    ctx.fillRect(x + 9, y + 4, 1, 2);
  },

  [TILE.breezebloom](ctx, x, y) {
    const rand = rng(113);
    ctx.fillStyle = '#efe0c6';
    ctx.fillRect(x, y, 16, 16);
    speckle(ctx, rand, x, y, 16, 16, ['#e4d2b3', '#f7ead6'], 18);
    ctx.fillStyle = '#8fae7c';
    ctx.fillRect(x + 7, y + 9, 1, 4);
    ctx.fillRect(x + 6, y + 11, 1, 2);
    const petals = [
      [6, 4, 3, 2], [10, 5, 3, 2], [5, 7, 2, 3], [9, 6, 2, 3],
    ];
    for (const [px, py, w, h] of petals) {
      ctx.fillStyle = '#ff9db4';
      ctx.fillRect(x + px, y + py, w, h);
    }
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(x + 7, y + 6, 2, 2);
  },
};

/** Draw the atlas and return it as a THREE.CanvasTexture ready for NearestFilter sampling. */
export function createBlockAtlas() {
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_COLS * TILE_PX;
  canvas.height = ATLAS_ROWS * TILE_PX;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  for (const [index, paint] of Object.entries(painters)) {
    const tile = Number(index);
    const x = (tile % ATLAS_COLS) * TILE_PX;
    const y = Math.floor(tile / ATLAS_COLS) * TILE_PX;
    paint(ctx, x, y);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/** UV rectangle of one atlas tile, inset half a pixel to keep neighbours out. */
export function tileUv(tile) {
  const col = tile % ATLAS_COLS;
  const row = Math.floor(tile / ATLAS_COLS);
  const insetX = 0.5 / (ATLAS_COLS * TILE_PX);
  const insetY = 0.5 / (ATLAS_ROWS * TILE_PX);
  const u0 = col / ATLAS_COLS + insetX;
  const u1 = (col + 1) / ATLAS_COLS - insetX;
  const v1 = 1 - row / ATLAS_ROWS - insetY;
  const v0 = 1 - (row + 1) / ATLAS_ROWS + insetY;
  return { u0, u1, v0, v1 };
}
