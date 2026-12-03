// The Rival Field: five AI drivers racing the same line as the player. Each rival moves
// along the racing line at a pace set by its style — fast on the straights, slower where
// the road bends — with a wobble of its own, a rubber-band that keeps the field close,
// and a late-race surge for the drivers who wake up on lap 3.

import { LAPS, PLAYER_CAR } from './config.js';

/** A rival on the grid: `behind` pixels before the line, `slot` across the road, `lane` its home offset from the racing line. */
export function createRival(definition, track, behind, slot, random, lane) {
  const start = track.pointAt(-behind);
  const nx = -Math.sin(start.heading);
  const ny = Math.cos(start.heading);
  return {
    def: definition,
    x: start.x + nx * slot,
    y: start.y + ny * slot,
    angle: start.heading,
    s: track.length - behind,
    startS: track.length - behind,
    wraps: 0,
    lap: 1,
    speed: 0,
    lateral: slot,
    lane,
    sawMid: false,
    wobblePhase: random() * Math.PI * 2,
    finished: false,
    finishMs: 0,
    progress: 0,
  };
}

/**
 * One fixed step. `playerProgress` is the player's total race distance (for the
 * rubber-band); `lap` is the rival's current lap (for the late-race surge); `nowMs` is
 * the race clock. Rivals aim at a point a little ahead on the line and steer toward it,
 * so they swing wide, cut corners and wobble like drivers, not trains.
 */
export function stepRival(rival, track, playerProgress, lap, nowMs, dt) {
  const def = rival.def;
  // Rubber-band: a rival far behind the player finds a little extra pace, one far ahead
  // eases off — the field stays close for the whole race instead of spreading out. The
  // band favours the chaser only slightly, so a good drive can still pull away.
  const gap = playerProgress - rival.progress;
  const band = Math.max(-0.08, Math.min(0.04, gap / 9000));
  const late = lap >= LAPS ? def.late : 1;
  const bend = track.pointAt(rival.s + 130).bend;
  const cornerSlow = 1 - Math.min(0.34, bend * 0.55) * (2 - def.corner);
  const target = PLAYER_CAR.topSpeed * def.pace * late * cornerSlow * (1 + band);
  rival.speed += (target - rival.speed) * Math.min(1, 1.6 * dt);
  rival.s += rival.speed * dt;
  // Lap counting, same rule as the player: the grid sits just before the line, so the
  // first crossing starts the race instead of ending a lap.
  if (rival.s > track.length * 0.35 && rival.s < track.length * 0.65) rival.sawMid = true;
  if (rival.s >= track.length) {
    rival.s -= track.length;
    rival.wraps += 1;
    if (rival.sawMid) {
      rival.lap += 1;
      rival.sawMid = false;
    }
  }
  rival.progress = (rival.s - rival.startS) + rival.wraps * track.length;
  // Lateral wobble: each driver weaves a little around its own lane on the racing line.
  rival.wobblePhase += dt * (0.9 + def.wobble * 2);
  const targetLateral = Math.sin(rival.wobblePhase) * 16 * def.wobble * 3 + rival.lane;
  rival.lateral += (targetLateral - rival.lateral) * Math.min(1, 2.2 * dt);
  const ahead = track.pointAt(rival.s + 26);
  const nx = -Math.sin(ahead.heading);
  const ny = Math.cos(ahead.heading);
  rival.x = ahead.x + nx * rival.lateral;
  rival.y = ahead.y + ny * rival.lateral;
  rival.angle = ahead.heading;
  if (rival.lap > LAPS && !rival.finished) {
    rival.finished = true;
    rival.finishMs = nowMs;
  }
}
