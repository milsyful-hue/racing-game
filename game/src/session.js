// One race session: the track, the cars, the race bookkeeping and the particles, built
// the same way for a live game and for a staged screenshot. The live loop and the shot
// stager both drive a session with stepSession; only the driver differs (a human's keys
// or the autopilot below).

import { ROAD_HALF, TRACKS } from './config.js';
import { createRandom } from './random.js';
import { createTrack } from './track.js';
import { createPlayerCar, EVENT_BUMP, EVENT_SCRAPE, stepPlayerCar } from './car.js';
import { createRival, stepRival } from './rivals.js';
import { checkDraft, createRace, raceDistance, stepRace } from './race.js';
import { RIVALS } from './config.js';

/** The grid: rivals ahead of Laras, who starts last — the comeback is the story. */
const GRID = [
  { behind: 62, slot: -14 },
  { behind: 92, slot: 12 },
  { behind: 122, slot: -12 },
  { behind: 152, slot: 14 },
  { behind: 182, slot: -10 },
];
const PLAYER_GRID = { behind: 216, slot: 0 };
/** Each rival's home lane across the road, so the field spreads out instead of stacking. */
const LANES = [-16, 12, -6, 16, -10];

/** A fresh session on track `trackIndex` with `seed` for decoration and rival wobble. */
export function createSession(trackIndex, seed) {
  const random = createRandom(seed);
  const track = createTrack(TRACKS[trackIndex]);
  const player = createPlayerCar(track, PLAYER_GRID.behind, PLAYER_GRID.slot);
  const rivals = RIVALS.map((def, i) => createRival(def, track, GRID[i].behind, GRID[i].slot, random, LANES[i]));
  const race = createRace(track, random);
  race.prevS = player.s;
  // Decoration: palms where the road is not, tyre stacks at the sharpest corners,
  // grandstands beside the start/finish straight.
  const palms = [];
  let guard = 0;
  while (palms.length < 14 && guard < 300) {
    guard += 1;
    const x = 50 + random() * 1180;
    const y = 50 + random() * 620;
    if (track.nearest(x, y).distance > 72) palms.push({ x, y });
  }
  const stacks = [];
  for (let i = 0; i < track.samples.length; i += 24) {
    if (track.bends[i] > 0.09 && stacks.length < 6) {
      const p = track.pointAt(i * 8 + 40);
      const nx = -Math.sin(p.heading);
      const ny = Math.cos(p.heading);
      stacks.push({ x: p.x + nx * 52, y: p.y + ny * 52 });
    }
  }
  const start = track.pointAt(0);
  const nx = -Math.sin(start.heading);
  const ny = Math.cos(start.heading);
  const stands = [
    { x: start.x + nx * 78 - 50, y: start.y + ny * 78 - 8, w: 100, h: 16 },
    { x: start.x - nx * 78 - 50, y: start.y - ny * 78 - 8, w: 100, h: 16 },
  ];
  return {
    trackIndex,
    track,
    player,
    rivals,
    race,
    smoke: [],
    sparks: [],
    flashes: [],
    decor: { palms, stacks, stands },
    random,
  };
}

/** One fixed step of a session under `drive` input. Returns the race/car event flags. */
export function stepSession(session, drive, dt) {
  const { track, player, rivals, race } = session;
  checkDraft(race, player, rivals);
  const carEvents = stepPlayerCar(player, drive, race.drafting, track, dt, session.smoke);
  const playerProgress = raceDistance(player.s, player.startS, player.wraps, track.length);
  for (const rival of rivals) stepRival(rival, track, playerProgress, rival.lap, race.elapsedMs, dt);
  const raceEvents = stepRace(race, player, rivals, dt);
  // Player vs rival bumps: a nudge and a spark, never a full stop. Damage has a
  // cooldown, so grinding along a rival in a pack costs one bump, not one per step.
  player.bumpCooldown = Math.max(0, player.bumpCooldown - dt);
  for (const rival of rivals) {
    const dx = player.x - rival.x;
    const dy = player.y - rival.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 26 && dist > 0.01) {
      const push = (26 - dist) / dist;
      player.x += dx * push;
      player.y += dy * push;
      if (Math.abs(player.speed) > 150 && player.bumpCooldown <= 0) {
        player.damage = Math.min(100, player.damage + 4);
        player.bumpCooldown = 0.8;
        player.speed *= 0.96;
        spawnSparks(session, player.x, player.y, 5);
      }
    }
  }
  // Particles age out.
  for (let i = session.smoke.length - 1; i >= 0; i -= 1) {
    const puff = session.smoke[i];
    puff.life -= dt;
    puff.x += 12 * dt;
    if (puff.life <= 0) session.smoke.splice(i, 1);
  }
  for (let i = session.sparks.length - 1; i >= 0; i -= 1) {
    const spark = session.sparks[i];
    spark.life -= dt;
    spark.x += spark.vx * dt;
    spark.y += spark.vy * dt;
    if (spark.life <= 0) session.sparks.splice(i, 1);
  }
  // Flash messages age out.
  for (let i = session.flashes.length - 1; i >= 0; i -= 1) {
    session.flashes[i].ttl -= dt;
    if (session.flashes[i].ttl <= 0) session.flashes.splice(i, 1);
  }
  if (carEvents & EVENT_SCRAPE) spawnSparks(session, player.x, player.y, 8);
  return { carEvents, raceEvents };
}

/** A burst of sparks at (x, y) for a scrape or a bump. */
export function spawnSparks(session, x, y, count) {
  for (let i = 0; i < count; i += 1) {
    const angle = session.random() * Math.PI * 2;
    const speed = 60 + session.random() * 140;
    session.sparks.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.4, max: 0.4,
    });
  }
}

/**
 * The autopilot: steers at a point ahead on the racing line, brakes for sharp bends,
 * fires Nitro Boost on the straights. Good enough to race — it is also what stages the
 * screenshots, so a shot is what a real race looks like.
 */
export function autopilotDrive(session) {
  const { track, player } = session;
  // Overtaking: if a rival sits on the racing line directly ahead, go around it on
  // the side it is not on, instead of queueing behind it in its draft forever.
  let overtakeSide = 0;
  for (const rival of session.rivals) {
    const dx = rival.x - player.x;
    const dy = rival.y - player.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 130 || dist < 10) continue;
    const angleTo = Math.atan2(dy, dx);
    let diff = angleTo - player.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (Math.abs(diff) < 0.5) {
      const rivalNear = track.nearest(rival.x, rival.y);
      overtakeSide = rivalNear.lateral >= 0 ? -1 : 1;
      break;
    }
  }
  const ahead = track.pointAt(player.s + 130);
  let aimX = ahead.x;
  let aimY = ahead.y;
  if (overtakeSide !== 0) {
    const nx = -Math.sin(ahead.heading);
    const ny = Math.cos(ahead.heading);
    aimX += nx * overtakeSide * 46;
    aimY += ny * overtakeSide * 46;
  }
  const dx = aimX - player.x;
  const dy = aimY - player.y;
  const want = Math.atan2(dy, dx);
  let diff = want - player.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const bendAhead = track.pointAt(player.s + 150).bend;
  const brake = bendAhead > 0.3 && player.speed > 380;
  const steer = Math.max(-1, Math.min(1, diff * 2.6));
  return {
    throttle: !brake,
    brake,
    steer,
    nitro: bendAhead < 0.08 && player.nitro > 20 && player.speed > 200,
  };
}

export { EVENT_BUMP, EVENT_SCRAPE };
