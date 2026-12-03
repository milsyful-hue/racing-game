// The screenshot scenes behind ?shot=title|play|drift|finish (with &seed=N and &track=N).
// Each one plays the real rules forward from a fresh session — the autopilot drives
// Laras, the rivals race, wrenches get taken — so the frame is what a real race looks
// like and the same seed always gives the same frame.

import { LAPS, STEP, TRACKS } from './config.js';
import { autopilotDrive, createSession, stepSession } from './session.js';
import { EVENT_FINISH, EVENT_LAP } from './race.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** Seconds of racing the play scene runs before the shutter. */
const DRIFT_SECONDS = 13;
const FINISH_LIMIT_SECONDS = 240;

/** Run the session forward `seconds` with the autopilot, ignoring the finish. */
function runFor(session, seconds) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const events = stepSession(session, autopilotDrive(session), STEP);
    if (events.raceEvents & EVENT_FINISH) break;
  }
}

/**
 * Run until the player is on the home straight of lap 2 (the finish line ahead, the
 * field around), or the cap — so the cover always shows the finish line in play.
 */
function runToHomeStraight(session, maxSeconds) {
  const steps = Math.floor(maxSeconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    stepSession(session, autopilotDrive(session), STEP);
    if (session.race.lap >= 2 && session.player.s > session.track.length * 0.82) break;
  }
}

/**
 * Set the game to the named scene and return what the renderer needs: the session, the
 * screen to draw over it, and the countdown state (for the title scene, none).
 */
export function stageShot(name, trackIndex, seed) {
  if (name === 'title') {
    const session = createSession(trackIndex, seed);
    return { session, screen: SCREEN_TITLE, countdown: null, report: null };
  }
  if (name === 'drift') {
    // Palm Grove's S-curves, mid-drift: the autopilot brakes and steers hard through
    // the twisty section, so the frame shows smoke, a slide and the draft behind Nadia.
    const session = createSession(1, seed);
    runFor(session, DRIFT_SECONDS);
    return { session, screen: SCREEN_PLAY, countdown: null, report: null };
  }
  if (name === 'finish') {
    // A full race, autopilot at the wheel, until Laras crosses the line after lap 3.
    const session = createSession(trackIndex, seed);
    const steps = Math.floor(FINISH_LIMIT_SECONDS / STEP);
    let report = null;
    for (let i = 0; i < steps; i += 1) {
      const events = stepSession(session, autopilotDrive(session), STEP);
      if (events.raceEvents & EVENT_LAP) {
        session.flashes.push({ text: `LAP ${session.race.lap}/${LAPS} — keep pushing!`, color: '#ffd94d', ttl: 2.5 });
      }
      if (events.raceEvents & EVENT_FINISH) {
        report = session.race;
        break;
      }
    }
    // If the autopilot never finished (it should), fall back to the play scene's frame.
    if (!report) return { session, screen: SCREEN_PLAY, countdown: null, report: null };
    return { session, screen: SCREEN_OVER, countdown: null, report };
  }
  // play: the cover. Lap 2 on Sunset Bay, Laras mid-field on the home straight with the
  // chequered finish line ahead, speed up and the nitro bar burning.
  const session = createSession(trackIndex, seed);
  runToHomeStraight(session, 60);
  return { session, screen: SCREEN_PLAY, countdown: null, report: null };
}

export { TRACKS };
