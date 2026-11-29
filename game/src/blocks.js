// The eight block kinds of SKYFLIP: ids, names, procedural texture tiles and
// which faces are solid. Names and looks are the game's own; no Minecraft block
// is referenced.

export const AIR = 0;

// Atlas tile indices, as drawn by textures.js (8 columns x 2 rows of 16px tiles).
export const TILE = {
  stratus: 0,
  glowmossTop: 1,
  glowmossSide: 2,
  duskdirt: 3,
  cloudglass: 4,
  emberbrick: 5,
  nightsteel: 6,
  sunshard: 7,
  breezebloom: 8,
  crystalVein: 9,
};

export const BLOCKS = [
  { id: AIR, name: 'air', solid: false, swatch: '#000000' },
  {
    id: 1,
    name: 'Stratus Stone',
    short: 'Stratus',
    solid: true,
    swatch: '#8c8fa3',
    tiles: { top: TILE.stratus, side: TILE.stratus, bottom: TILE.stratus },
  },
  {
    id: 2,
    name: 'Glowmoss',
    short: 'Glowmoss',
    solid: true,
    swatch: '#54c99b',
    tiles: { top: TILE.glowmossTop, side: TILE.glowmossSide, bottom: TILE.duskdirt },
  },
  {
    id: 3,
    name: 'Duskdirt',
    short: 'Duskdirt',
    solid: true,
    swatch: '#5b4433',
    tiles: { top: TILE.duskdirt, side: TILE.duskdirt, bottom: TILE.duskdirt },
  },
  {
    id: 4,
    name: 'Cloudglass',
    short: 'Glass',
    solid: true,
    swatch: '#bfe8f4',
    tiles: { top: TILE.cloudglass, side: TILE.cloudglass, bottom: TILE.cloudglass },
  },
  {
    id: 5,
    name: 'Emberbrick',
    short: 'Ember',
    solid: true,
    swatch: '#c4573a',
    tiles: { top: TILE.emberbrick, side: TILE.emberbrick, bottom: TILE.emberbrick },
  },
  {
    id: 6,
    name: 'Nightsteel',
    short: 'Steel',
    solid: true,
    swatch: '#3c4b64',
    tiles: { top: TILE.nightsteel, side: TILE.nightsteel, bottom: TILE.nightsteel },
  },
  {
    id: 7,
    name: 'Sunshard Rock',
    short: 'Sunshard',
    solid: true,
    swatch: '#d9b45f',
    tiles: { top: TILE.sunshard, side: TILE.sunshard, bottom: TILE.sunshard },
  },
  {
    id: 8,
    name: 'Breezebloom',
    short: 'Bloom',
    solid: true,
    swatch: '#f2dfc4',
    tiles: { top: TILE.breezebloom, side: TILE.glowmossSide, bottom: TILE.duskdirt },
  },
];

export const HOTBAR = [2, 1, 3, 5, 6, 7, 4, 8];

export function blockOf(id) {
  return BLOCKS[id] ?? BLOCKS[AIR];
}

export function isSolid(id) {
  return id !== AIR && (BLOCKS[id]?.solid ?? false);
}

export function blockName(id) {
  return blockOf(id).name;
}

export function faceTile(id, face) {
  const def = blockOf(id);
  if (!def.tiles) return TILE.stratus;
  if (face === 'top') return def.tiles.top;
  if (face === 'bottom') return def.tiles.bottom;
  return def.tiles.side;
}
