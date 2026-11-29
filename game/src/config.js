// Tunable constants for SKYFLIP's world, physics and presentation.

export const WORLD = {
  sizeX: 48,
  sizeY: 48,
  sizeZ: 48,
  // The mirror line: every block of the low island is reflected across y = 24,
  // so block y maps to sizeY - 1 - y on the sky island.
  mirror: 24,
  chunkX: 16,
  chunkZ: 16,
  seedRadius: 20.5,
  spawnHeight: 14,
  voidBelow: -6,
  voidAbove: 54,
};

export const PHYS = {
  gravity: 26,
  terminal: 26,
  walkSpeed: 4.7,
  sprintSpeed: 7.2,
  friction: 11,
  jumpSpeed: 8.4,
  halfWidth: 0.31,
  halfHeight: 0.92,
  eyeHeight: 0.62,
  mouseSensitivity: 0.0023,
  reach: 6,
  flipCooldown: 0.55,
};

export const PALETTE = {
  skyTop: 0x1b2547,
  skyHorizon: 0x8fb7d8,
  skyLow: 0x2a2036,
  fog: 0x9db4cd,
  sun: 0xffe9c4,
  crystal: 0x7ff2ff,
  crystalGlow: 0x2fd3ff,
  danger: 0xff5c73,
};

export const HOTBAR_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8'];

export const GAME = {
  totalShards: 6,
  lives: 3,
  placeCooldown: 0.16,
  breakCooldown: 0.2,
};
