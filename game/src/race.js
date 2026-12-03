// The race itself: laps, live positions, the clock, Wrench Pickups, the Trophy Case and
// the Slipstream check. No drawing and no browser in here — the state this module keeps
// is what the renderer paints and what the finish screen reports.

import { DRAFT, LAPS, NITRO, TROPHIES, WRENCH } from './config.js';

export const EVENT_LAP = 1;
export const EVENT_FINISH = 2;
export const EVENT_WRENCH = 4;
export const EVENT_OVERTAKE = 8;

/**
 * Race distance from the grid: how far a car has travelled since GO. The grid sits
 * just before the finish line, so raw s (0 at the line) would read ~2000 at the start
 * and drop to ~0 at the first crossing. Distance is the raw displacement from the
 * car's grid slot plus one lap per line crossing (every crossing counts here, even
 * the grid's first one — the lap counter is the thing that skips it), so positions
 * stay honest from the green light to the chequered flag and past it.
 */
export function raceDistance(s, startS, wraps, length) {
  return (s - startS) + wraps * length;
}

/** A fresh race on `track` with `seed` for the wrench and decoration placement. */
export function createRace(track, random) {
  const wrenches = [];
  for (let i = 0; i < WRENCH.count; i += 1) {
    const s = ((i + 0.5) / WRENCH.count) * track.length;
    const point = track.pointAt(s);
    wrenches.push({ s, x: point.x, y: point.y, active: true, timer: 0 });
  }
  return {
    track,
    lap: 1,
    position: 6,
    elapsedMs: 0,
    lapStartMs: 0,
    lapTimes: [],
    bestLapMs: 0,
    lastLapMs: 0,
    wrenches,
    wrenchesTaken: 0,
    overtakes: 0,
    draftSeconds: 0,
    drafting: false,
    draftTarget: null,
    driftSeconds: 0,
    driftTotal: 0,
    finishedOnNitro: false,
    cleanLap: false,
    lapClean: true,
    sawMid: false,
    lastOvertakeMs: -10000,
    maxDamage: 0,
    wasLast: false,
    sawLast: false,
    finished: false,
    finishMs: 0,
    trophies: [],
    prevS: track.length - 60,
    raceTime: 0,
  };
}

/**
 * The Slipstream Draft check: is a rival close ahead of the player, inside the draft
 * cone? Returns the rival or null, and the race records how long the draft lasts.
 */
export function checkDraft(race, player, rivals) {
  let best = null;
  let bestDist = DRAFT.range;
  for (const rival of rivals) {
    const dx = rival.x - player.x;
    const dy = rival.y - player.y;
    const dist = Math.hypot(dx, dy);
    if (dist > bestDist || dist < 8) continue;
    const angleTo = Math.atan2(dy, dx);
    let diff = angleTo - player.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (Math.abs(diff) < DRAFT.angle) {
      best = rival;
      bestDist = dist;
    }
  }
  race.draftTarget = best;
  race.drafting = best !== null && player.speed > 200;
  return race.drafting;
}

/**
 * One fixed step of the race bookkeeping: lap crossings, positions, wrench pickups,
 * the clock and the trophy record. `player` is the player's car, `rivals` the field.
 * Returns event flags for lap lines, the finish and pickups.
 */
export function stepRace(race, player, rivals, dt) {
  let events = 0;
  race.elapsedMs += dt * 1000;
  race.raceTime = race.elapsedMs;
  if (race.drafting) race.draftSeconds += dt;
  if (player.drifting) {
    race.driftSeconds += dt;
    race.driftTotal += dt;
  }
  if (player.damage > race.maxDamage) race.maxDamage = player.damage;
  if (player.damage > 0) race.lapClean = false;
  if (race.position === 6) race.sawLast = true;

  // A lap only counts once the car has been through the middle of the lap since the
  // last crossing: the grid sits just before the line, so the first crossing starts
  // lap 1 instead of ending it.
  if (player.s > race.track.length * 0.35 && player.s < race.track.length * 0.65) race.sawMid = true;
  const wrapped = race.sawMid && race.prevS > race.track.length * 0.85 && player.s < race.track.length * 0.15;
  race.prevS = player.s;
  if (wrapped && !race.finished) {
    race.sawMid = false;
    const lapMs = race.elapsedMs - race.lapStartMs;
    race.lapTimes.push(lapMs);
    race.lastLapMs = lapMs;
    if (race.bestLapMs === 0 || lapMs < race.bestLapMs) race.bestLapMs = lapMs;
    race.lapStartMs = race.elapsedMs;
    if (race.lapClean) race.cleanLap = true;
    race.lapClean = true;
    if (race.lap >= LAPS) {
      race.finished = true;
      race.finishMs = race.elapsedMs;
      race.finishedOnNitro = player.nitroOn;
      race.wasLast = race.sawLast;
      events |= EVENT_FINISH;
    } else {
      race.lap += 1;
      events |= EVENT_LAP;
    }
  }

  // Live position: total race distance, player against the five rivals. The distance
  // is continuous through the finish (every line crossing counts), so a finished
  // player keeps the place it earned instead of dropping a lap behind the field.
  const playerProgress = raceDistance(player.s, player.startS, player.wraps, race.track.length);
  let ahead = 0;
  for (const rival of rivals) {
    if (rival.progress > playerProgress) ahead += 1;
  }
  const nextPosition = ahead + 1;
  // Count a pass only when the position holds for a beat: in a bunched pack the order
  // flickers every step, and each flicker is not an overtake.
  if (nextPosition < race.position && race.elapsedMs - race.lastOvertakeMs > 2000) {
    race.overtakes += race.position - nextPosition;
    race.lastOvertakeMs = race.elapsedMs;
    events |= EVENT_OVERTAKE;
  }
  race.position = nextPosition;

  // Wrench Pickups: drive over one and it repairs damage, refills nitro, then respawns.
  for (const wrench of race.wrenches) {
    if (!wrench.active) {
      wrench.timer -= dt;
      if (wrench.timer <= 0) wrench.active = true;
      continue;
    }
    const dx = wrench.x - player.x;
    const dy = wrench.y - player.y;
    if (dx * dx + dy * dy < 34 * 34) {
      wrench.active = false;
      wrench.timer = WRENCH.respawn;
      race.wrenchesTaken += 1;
      player.damage = Math.max(0, player.damage - WRENCH.repair);
      player.nitro = Math.min(NITRO.max, player.nitro + NITRO.gainWrench);
      events |= EVENT_WRENCH;
    }
  }

  if (race.finished && race.trophies.length === 0) {
    race.trophies = TROPHIES.filter((t) => t.test(race)).map((t) => t.name);
  }
  return events;
}

/** The race report the finish screen shows: position, times, trophies and tallies. */
export function raceReport(race) {
  return {
    position: race.position,
    totalMs: race.finishMs,
    bestLapMs: race.bestLapMs,
    lapTimes: race.lapTimes.slice(),
    trophies: race.trophies.slice(),
    overtakes: race.overtakes,
    wrenches: race.wrenchesTaken,
    driftSeconds: Math.round(race.driftTotal),
    draftSeconds: Math.round(race.draftSeconds),
  };
}

/** A clock reading like 1:23.4 from milliseconds. */
export function formatTime(ms) {
  const total = Math.max(0, Math.round(ms / 100));
  const minutes = Math.floor(total / 600);
  const seconds = Math.floor((total % 600) / 10);
  const tenths = total % 10;
  return `${minutes}:${String(seconds).padStart(2, '0')}.${tenths}`;
}
