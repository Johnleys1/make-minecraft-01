// SKYFLIP's entry point: builds one world, runs the fixed-step-ish loop, and owns
// the run's rules — the title screen, mining and building, the gravity flip, the
// shard hunt, losing a life to the void, and the win / lose screens.

import * as THREE from '../vendor/three.module.min.js';
import { GAME, PHYS, WORLD } from './config.js';
import { AIR, HOTBAR } from './blocks.js';
import { World } from './world.js';
import { SceneView } from './renderer.js';
import { Player } from './player.js';
import { Input } from './input.js';
import { Shards } from './crystals.js';
import { Hud } from './hud.js';
import { SoundKit } from './audio.js';

const canvas = document.getElementById('world');
const view = new SceneView(canvas);
const hud = new Hud();
const input = new Input(canvas);
const sound = new SoundKit();
const shards = new Shards(view.scene);

const $ = (id) => document.getElementById(id);

const state = {
  mode: 'title', // title | playing | ended
  seed: readSeed(),
  world: null,
  player: null,
  lives: GAME.lives,
  shards: 0,
  time: 0,
  breakCooldown: 0,
  placeCooldown: 0,
  buttons: 0,
  titleAngle: 0.9,
};

const tmpEye = new THREE.Vector3();
const tmpLook = new THREE.Vector3();
const tmpDir = new THREE.Vector3();

function readSeed() {
  const params = new URLSearchParams(window.location.search);
  const raw = Number(params.get('seed'));
  if (Number.isFinite(raw) && raw > 0) return Math.floor(raw) % 1000000;
  return 100000 + Math.floor(Math.random() * 900000);
}

/** Build a fresh pair of islands for `seed` and put the player on the low one. */
function newRun(seed) {
  state.seed = seed >>> 0;
  state.world = new World(state.seed);
  state.world.generate();
  const sites = state.world.pickShardSites(GAME.totalShards);
  shards.load(sites);

  view.setWorld(state.world);
  state.player = new Player(state.world, state.world.spawn);

  state.lives = GAME.lives;
  state.shards = 0;
  state.time = 0;
  state.breakCooldown = 0;
  state.placeCooldown = 0;
  state.titleAngle = 0.9;

  hud.setLives(state.lives, GAME.lives);
  hud.setShards(0, shards.total);
  hud.setTime(0);
  hud.setGravity(false);
  hud.setNearest(shards.nearest(state.player.pos));
  hud.selectSlot(input.selected);
}

function start() {
  if (state.mode === 'playing') return;
  sound.unlock();
  sound.click();
  hud.showPlay(state.seed);
  state.mode = 'playing';
  input.enabled = true;
  state.buttons = 0;
  input.selected = 0;
  hud.selectSlot(0);
  // The click that starts the game is the browser gesture pointer lock needs.
  canvas.requestPointerLock?.();
  hud.toast('six shards · two islands · one sky', 2.6);
}

function restart() {
  sound.click();
  input.releasePointer();
  newRun(state.seed);
  start();
}

function endRun(win) {
  if (state.mode === 'ended') return;
  state.mode = 'ended';
  input.enabled = false;
  input.releasePointer();
  hud.setShards(shards.collected, shards.total);
  hud.setTime(state.time);
  hud.showEnd(win, {
    shards: shards.collected,
    total: shards.total,
    time: state.time,
    seed: state.seed,
  });
  if (win) sound.win();
  else sound.lose();
}

function toggleGravity() {
  if (state.mode !== 'playing') return;
  if (!state.player.flip()) return;
  hud.setGravity(state.player.flipped);
  sound.flip(state.player.flipped);
  hud.toast(state.player.flipped ? 'gravity: up — the sky island is the floor' : 'gravity: down', 1.8);
}

function loseLife() {
  state.lives -= 1;
  hud.setLives(state.lives, GAME.lives);
  hud.flash();
  sound.hurt();
  if (state.lives <= 0) {
    endRun(false);
    return;
  }
  hud.toast('the void took a life — respawning', 2.2);
  state.player.reset(state.world.spawn);
  hud.setGravity(false);
  shards.update(0, state.player.pos);
  hud.setNearest(shards.nearest(state.player.pos));
}

function intersectsPlayer(x, y, z) {
  const p = state.player.pos;
  const hw = PHYS.halfWidth;
  const hh = PHYS.halfHeight;
  return (
    x + 1 > p.x - hw && x < p.x + hw &&
    y + 1 > p.y - hh && y < p.y + hh &&
    z + 1 > p.z - hw && z < p.z + hw
  );
}

function aimHit() {
  const player = state.player;
  player.eye(tmpEye);
  player.look(tmpLook);
  return state.world.raycast(tmpEye, tmpLook, PHYS.reach);
}

function mine() {
  const hit = aimHit();
  if (!hit) return;
  const id = state.world.get(hit.x, hit.y, hit.z);
  if (id === AIR) return;
  state.world.set(hit.x, hit.y, hit.z, AIR);
  view.updateChunks();
  sound.dig(id);
  state.breakCooldown = GAME.breakCooldown;
}

function build() {
  const hit = aimHit();
  if (!hit) return;
  const x = hit.x + hit.normal[0];
  const y = hit.y + hit.normal[1];
  const z = hit.z + hit.normal[2];
  if (!state.world.inside(x, y, z)) return;
  if (state.world.get(x, y, z) !== AIR) return;
  if (intersectsPlayer(x, y, z)) return;
  const id = HOTBAR[input.selected] ?? 1;
  state.world.set(x, y, z, id);
  view.updateChunks();
  sound.place(id);
  state.placeCooldown = GAME.placeCooldown;
}

function handleActions(dt) {
  state.breakCooldown = Math.max(0, state.breakCooldown - dt);
  state.placeCooldown = Math.max(0, state.placeCooldown - dt);

  const held = input.buttons;
  const pressed = held & ~state.buttons;
  state.buttons = held;

  if ((held & 1) && (state.breakCooldown === 0 || pressed & 1)) mine();
  if ((held & 4) && (state.placeCooldown === 0 || pressed & 4)) build();
}

function updatePlaying(dt) {
  const player = state.player;

  const look = input.takeLook();
  player.applyLook(look.x, look.y);
  player.update(dt, {
    forward: input.moveForward,
    strafe: input.moveStrafe,
    jump: input.jumping,
    sprint: input.sprinting,
    onJump: () => sound.jump(),
    onLand: () => sound.land(),
  });

  state.time += dt;
  view.updateChunks();

  // The void: drift off either island's outer bound and the sky claims a life.
  if (player.pos.y < WORLD.voidBelow || player.pos.y > WORLD.voidAbove) {
    loseLife();
  } else {
    const picked = shards.update(dt, player.pos);
    if (picked > 0) {
      state.shards = shards.collected;
      sound.shard(shards.collected - 1);
      hud.setShards(shards.collected, shards.total);
      hud.toast(
        shards.collected >= shards.total ? 'all six shards — the sky opens' : `sky shard ${shards.collected} / ${shards.total}`,
        2,
      );
      if (shards.collected >= shards.total) {
        endRun(true);
        return;
      }
    }

    handleActions(dt);
    view.showSelection(aimHit());
  }

  hud.setTime(state.time);
  hud.setNearest(shards.nearest(player.pos));

  player.eye(tmpEye);
  view.setCameraPose(tmpEye.x, tmpEye.y, tmpEye.z, player.yaw, player.pitch, player.cameraRoll());
}

/** Title and end screens get a slow orbit of both islands behind the card. */
function updateOrbitCamera(dt) {
  state.titleAngle += dt * 0.055;
  const r = 39;
  const cx = WORLD.sizeX / 2;
  const cz = WORLD.sizeZ / 2;
  const px = cx + Math.cos(state.titleAngle) * r;
  const pz = cz + Math.sin(state.titleAngle) * r;
  const py = 33;
  tmpDir.set(cx - px, 23.5 - py, cz - pz).normalize();
  const yaw = Math.atan2(-tmpDir.x, -tmpDir.z);
  const pitch = Math.asin(tmpDir.y);
  view.setCameraPose(px, py, pz, yaw, pitch, 0);
  // Keep the shards turning while the card is up.
  shards.update(dt, state.player ? state.player.pos : { x: -999, y: 0, z: 0 });
}

let last = performance.now();
let orbitClock = 0;

function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;

  if (state.mode === 'playing') {
    updatePlaying(dt);
  } else {
    orbitClock += dt;
    updateOrbitCamera(dt);
  }

  hud.tick(dt);
  view.render(dt);
  requestAnimationFrame(frame);
}

input.onFlip = toggleGravity;
input.onRestart = () => {
  if (state.mode === 'playing') restart();
};
input.onSelect = (index) => hud.selectSlot(index);
input.onLockChange = (locked) => {
  if (!locked && state.mode === 'playing') hud.toast('click to look around', 1.4);
};

hud.onSelectSlot((index) => {
  input.selected = index;
  hud.selectSlot(index);
  sound.click();
});

$('start-btn').addEventListener('click', start);
$('restart-btn').addEventListener('click', restart);

// R should work from the end screens too, where gameplay input is switched off.
window.addEventListener('keydown', (event) => {
  if (event.code === 'KeyR' && state.mode === 'ended') restart();
});

window.addEventListener('resize', () => view.resize());

newRun(state.seed);
hud.showTitle(state.seed);

// A tiny handle used to pose the game for its own screenshots and for debugging.
window.SKYFLIP = {
  state,
  view,
  shards,
  start,
  restart,
  flip: toggleGravity,
  teleport(x, y, z) {
    if (!state.player) return;
    state.player.pos.set(x, y, z);
    state.player.vel.set(0, 0, 0);
  },
  look(yaw, pitch) {
    if (!state.player) return;
    state.player.yaw = yaw;
    state.player.pitch = pitch;
  },
  shardSites: () => shards.items.map((item) => ({
    x: item.site.x,
    y: item.group.position.y,
    z: item.site.z,
    hidden: item.site.hidden,
    onSky: item.site.onSky,
    collected: item.collected,
  })),
  mine,
  build,
};

requestAnimationFrame(frame);
