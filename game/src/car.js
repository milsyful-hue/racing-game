// The player's car: acceleration, braking, steering, Drift Slide, Nitro Boost, wall
// scrapes and damage. The car is a point with a heading and a forward speed; the road
// decides what that speed costs (grass drags, the barrier stops) and the race decides
// what it means (lap progress, draft, pickups).

import { DAMAGE, DRIFT, DRAFT, NITRO, PLAYER_CAR, ROAD_HALF, RUNOFF } from './config.js';

export const EVENT_SCRAPE = 1;
export const EVENT_BUMP = 2;
export const EVENT_DRIFT_START = 4;

/** A fresh car sitting on the grid, `behind` pixels before the start line, `slot` across. */
export function createPlayerCar(track, behind, slot) {
  const start = track.pointAt(-behind);
  const nx = -Math.sin(start.heading);
  const ny = Math.cos(start.heading);
  const car = {
    x: start.x + nx * slot,
    y: start.y + ny * slot,
    angle: start.heading,
    speed: 0,
    nitro: 55,
    nitroOn: false,
    drifting: false,
    driftTime: 0,
    smokeTimer: 0,
    damage: 0,
    bumpCooldown: 0,
    scrapeCooldown: 0,
    steer: 0,
    slideAngle: 0,
    s: track.length - behind,
    startS: track.length - behind,
    wraps: 0,
    lap: 1,
    lapStartMs: 0,
    finished: false,
    finishMs: 0,
  };
  return car;
}

/**
 * One fixed step of driving. `drive` is { throttle, brake, steer, nitro } with steer in
 * [-1, 1]; `drafting` is true while the Slipstream system is pulling the car along.
 * Returns event flags for scrapes, bumps and drift starts, and fills `smoke` with any
 * tyre-smoke puffs the step threw off (the renderer draws them).
 */
export function stepPlayerCar(car, drive, drafting, track, dt, smoke) {
  let events = 0;
  const top = PLAYER_CAR.topSpeed * (1 - (car.damage / 100) * DAMAGE.maxPenalty);
  const nitroTop = PLAYER_CAR.nitroTop * (1 - (car.damage / 100) * DAMAGE.maxPenalty);

  // Nitro Boost: burns the meter, raises the top speed and the shove.
  car.nitroOn = drive.nitro && car.nitro > 0 && car.speed > 60;
  if (car.nitroOn) {
    car.nitro = Math.max(0, car.nitro - NITRO.drain * dt);
    car.speed += PLAYER_CAR.accel * 0.75 * dt;
  } else if (car.drifting) {
    car.nitro = Math.min(NITRO.max, car.nitro + NITRO.gainDrift * dt);
  } else if (drafting) {
    car.nitro = Math.min(NITRO.max, car.nitro + NITRO.gainDraft * dt);
  }

  // Throttle, brake and reverse.
  if (drive.throttle) car.speed += PLAYER_CAR.accel * dt;
  if (drive.brake) {
    if (car.speed > 20) car.speed -= PLAYER_CAR.brake * dt;
    else car.speed -= PLAYER_CAR.accel * 0.45 * dt; // reverse, gently
  }
  // Rolling drag and the grass: off the road the car bleeds speed fast.
  const near = track.nearest(car.x, car.y);
  const offRoad = Math.abs(near.lateral) > ROAD_HALF;
  car.speed -= car.speed * (offRoad ? 0.9 : 0.12) * dt;
  if (!drive.throttle && !drive.brake) car.speed -= Math.sign(car.speed) * Math.min(Math.abs(car.speed), 160 * dt);
  const limit = (car.nitroOn ? nitroTop : top) + (drafting ? DRAFT.bonus : 0);
  car.speed = Math.max(-PLAYER_CAR.reverseTop, Math.min(limit, car.speed));

  // Drift Slide: brake + steer at speed breaks the tail loose. The car keeps its heading
  // for a beat while the nose swings, smoke pours off the rear tyres and nitro charges.
  const wasDrifting = car.drifting;
  car.drifting = drive.brake && Math.abs(drive.steer) > 0.4 && car.speed > DRIFT.minSpeed;
  if (car.drifting && !wasDrifting) events |= EVENT_DRIFT_START;
  if (car.drifting) {
    car.driftTime += dt;
    car.smokeTimer -= dt;
    if (car.smokeTimer <= 0) {
      car.smokeTimer = DRIFT.smokeEvery;
      const back = car.angle + Math.PI;
      smoke.push({
        x: car.x + Math.cos(back) * 12 - Math.sin(car.angle) * 7,
        y: car.y + Math.sin(back) * 12 + Math.cos(car.angle) * 7,
        life: 0.7, max: 0.7,
      });
      smoke.push({
        x: car.x + Math.cos(back) * 12 + Math.sin(car.angle) * 7,
        y: car.y + Math.sin(back) * 12 - Math.cos(car.angle) * 7,
        life: 0.7, max: 0.7,
      });
    }
  }

  // Steering: sharper at speed, lazier in a drift — but never dead at a standstill,
  // so a car pinned against the wall can still turn itself back onto the road.
  const speedFactor = 0.25 + 0.75 * Math.min(1, Math.abs(car.speed) / 260);
  const turn = PLAYER_CAR.turnRate * (car.drifting ? 1.45 : 1) * speedFactor * (car.speed < 0 ? -1 : 1);
  car.steer += (drive.steer - car.steer) * Math.min(1, 10 * dt);
  car.angle += car.steer * turn * dt;
  // In a drift the body lags the nose: the slide angle is what the smoke and the renderer read.
  car.slideAngle += ((car.drifting ? -car.steer * 0.5 : 0) - car.slideAngle) * Math.min(1, 6 * dt);

  car.x += Math.cos(car.angle) * car.speed * dt;
  car.y += Math.sin(car.angle) * car.speed * dt;

  // The barrier: past the runoff the wall stops the car. The first touch in half a
  // second costs speed and adds damage; while the car slides along the wall it only
  // gets clamped and steered back toward the road, so a wall never traps it at a
  // standstill — a scrape slows you down, it does not end your race.
  car.scrapeCooldown = Math.max(0, car.scrapeCooldown - dt);
  const after = track.nearest(car.x, car.y);
  const edge = ROAD_HALF + RUNOFF;
  if (Math.abs(after.lateral) > edge) {
    const side = Math.sign(after.lateral);
    // Push the car back onto the road along the road normal.
    const nx = -Math.sin(after.heading);
    const ny = Math.cos(after.heading);
    car.x = after.roadX + nx * side * edge;
    car.y = after.roadY + ny * side * edge;
    if (car.scrapeCooldown <= 0) {
      if (Math.abs(car.speed) > 120) {
        car.damage = Math.min(100, car.damage + DAMAGE.scrape);
        events |= EVENT_SCRAPE;
      }
      car.speed *= 0.6;
      car.scrapeCooldown = 0.5;
    }
    // Scrub the heading back toward the road so the car does not grind along the wall.
    let diff = after.heading - car.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    car.angle += diff * 0.5;
  }

  // Lap progress along the racing line; the race module turns s-crossings into laps.
  // Guard the reading: nearest() can snap to the far straight when the car cuts
  // across the infield, which would teleport the lap counter. A real step never moves
  // the car far along the line, so a wild jump is a snap, not progress — advance by
  // the car's speed along the road instead (near zero while cutting across the grass),
  // and let the road reading catch up when the car rejoins it.
  const prevS = car.s;
  const nextS = after.s;
  let delta = nextS - car.s;
  const half = track.length / 2;
  while (delta > half) delta -= track.length;
  while (delta < -half) delta += track.length;
  if (Math.abs(delta) > 150) {
    const tangent = track.pointAt(car.s).heading;
    const along = Math.cos(car.angle - tangent) * car.speed;
    car.s = (((car.s + along * dt) % track.length) + track.length) % track.length;
  } else {
    car.s = nextS;
  }
  // Count every crossing of the finish line (the race module counts only the laps;
  // the distance needs them all, including the grid's first crossing).
  if (car.s < prevS - half) car.wraps += 1;
  else if (car.s > prevS + half) car.wraps -= 1;
  return events;
}
