// Boot and the one loop: input is read every frame, the session advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between five screens: title, countdown, play, paused and over.
//
// ?seed=N fixes the decoration and rival wobble. ?track=N picks the circuit (0, 1, 2).
// ?shot=title|play|drift|finish (with &seed=N and &track=N) stages that scene instead
// of running the loop, paints it twice and sets window.__shotReady for a screenshot.

import { BEST_KEY, LAPS, PALETTE, STEP } from './config.js';
import { createAudio } from './audio.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { EVENT_FINISH, EVENT_LAP, EVENT_OVERTAKE, EVENT_WRENCH, formatTime, raceReport } from './race.js';
import { createRenderer, SCREEN_COUNTDOWN, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, TITLE_BUTTONS } from './render.js';
import { autopilotDrive, createSession, stepSession } from './session.js';
import { EVENT_SCRAPE } from './car.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;
/** Seconds each countdown light stays on. */
const COUNT_STEP = 0.85;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);
const trackParam = Number.parseInt(params.get('track') ?? '', 10);
const trackIndex = Number.isInteger(trackParam) && trackParam >= 0 && trackParam <= 2 ? trackParam : 0;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return window.localStorage.getItem(BEST_KEY) ?? '';
  } catch {
    return '';
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, value);
  } catch {
    // Storage can be off (private windows): the best result then lasts this visit only.
  }
}

/** Convert a click in canvas CSS pixels to logical 1280x720 field pixels. */
function toLogical(click) {
  const rect = canvas.getBoundingClientRect();
  return { x: (click.x * 1280) / rect.width, y: (click.y * 720) / rect.height };
}

function inside(point, box) {
  return point.x >= box.x && point.x <= box.x + box.w && point.y >= box.y && point.y <= box.y + box.h;
}

function runShot(name) {
  const staged = stageShot(name, trackIndex, seed);
  const report = staged.report ? raceReport(staged.report) : null;
  renderer.setDecor(staged.session.decor);
  let painted = 0;
  function paint() {
    renderer.draw({
      screen: staged.screen,
      trackIndex,
      track: staged.session.track,
      player: staged.session.player,
      rivals: staged.session.rivals,
      race: staged.session.race,
      smoke: staged.session.smoke,
      sparks: staged.session.sparks,
      flashes: staged.session.flashes,
      countdown: staged.countdown,
      report,
      now: performance.now(),
      best: readBest(),
    });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let selectedTrack = trackIndex;
  let session = createSession(selectedTrack, seed);
  let best = readBest();
  let countdown = { count: 3, timer: 0, phase: 'count' };
  let report = null;
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startCountdown() {
    session = createSession(selectedTrack, seed);
    renderer.setDecor(session.decor);
    countdown = { count: 3, timer: 0, phase: 'count' };
    report = null;
    screen = SCREEN_COUNTDOWN;
    audio.unlock();
    audio.countBeep(false);
    announce(`Starting on ${session.track.definition.name}. 3, 2, 1, go!`);
  }

  function endRace() {
    screen = SCREEN_OVER;
    report = raceReport(session.race);
    const place = ['1st', '2nd', '3rd', '4th', '5th', '6th'][report.position - 1];
    if (report.position === 1) {
      const line = `🏆 WINNER — ${session.track.definition.name} — ${formatTime(report.totalMs)}`;
      best = line;
      saveBest(line);
    }
    audio.fanfare();
    announce(`Race over. ${place} place, total time ${formatTime(report.totalMs)}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    const choice = input.takeTrackChoice();
    const click = input.takeClick();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Muted.' : 'Sound on.');
    }
    if (choice >= 1 && choice <= 3 && screen === SCREEN_TITLE) {
      selectedTrack = choice - 1;
      session = createSession(selectedTrack, seed);
      renderer.setDecor(session.decor);
    }
    if (screen === SCREEN_TITLE) {
      if (click) {
        const point = toLogical(click);
        for (let i = 0; i < 3; i += 1) {
          if (inside(point, TITLE_BUTTONS.tracks[i])) {
            selectedTrack = i;
            session = createSession(selectedTrack, seed);
            renderer.setDecor(session.decor);
          }
        }
        if (inside(point, TITLE_BUTTONS.start)) startCountdown();
      } else if (actions & ACTION_CONFIRM) startCountdown();
    } else if (screen === SCREEN_OVER) {
      if (actions & ACTION_CONFIRM || click) {
        screen = SCREEN_TITLE;
        announce('Title screen. Choose a track and start the race.');
      }
    } else if (screen === SCREEN_PAUSED) {
      if (actions & (ACTION_PAUSE | ACTION_CONFIRM) || click) {
        screen = SCREEN_PLAY;
        announce('Racing.');
      }
    } else if (screen === SCREEN_PLAY && (actions & ACTION_PAUSE)) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
    if (actions & ACTION_CONFIRM) audio.unlock();
  }

  function step() {
    if (screen === SCREEN_COUNTDOWN) {
      countdown.timer += STEP;
      if (countdown.timer >= COUNT_STEP) {
        countdown.timer = 0;
        if (countdown.phase === 'count') {
          countdown.count -= 1;
          if (countdown.count <= 0) {
            countdown.phase = 'go';
            screen = SCREEN_PLAY;
            audio.countBeep(true);
            announce('Go! Race!');
          } else audio.countBeep(false);
        }
      }
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    const drive = input.drive();
    const { carEvents, raceEvents } = stepSession(session, drive, STEP);
    if (carEvents & EVENT_SCRAPE) audio.scrape();
    if (raceEvents & EVENT_LAP) {
      audio.lapChime();
      const lap = session.race.lap;
      session.flashes.push({
        text: lap >= LAPS ? 'FINAL LAP! Bring it home, Laras!' : `LAP ${lap}/${LAPS} — best ${formatTime(session.race.bestLapMs)}`,
        color: PALETTE.gold,
        ttl: 3,
      });
    }
    if (raceEvents & EVENT_OVERTAKE) {
      audio.overtake();
      session.flashes.push({ text: 'OVERTAKE! Position gained.', color: PALETTE.ok, ttl: 2 });
    }
    if (raceEvents & EVENT_WRENCH) {
      audio.wrench();
      session.flashes.push({ text: 'WRENCH! Damage repaired, nitro refilled.', color: PALETTE.gold, ttl: 2 });
    }
    if (raceEvents & EVENT_FINISH) endRace();
    audio.engine(Math.min(1, Math.abs(session.player.speed) / 450), session.player.nitroOn);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_COUNTDOWN || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_COUNTDOWN || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw({
      screen,
      trackIndex: selectedTrack,
      track: session.track,
      player: session.player,
      rivals: session.rivals,
      race: session.race,
      smoke: session.smoke,
      sparks: session.sparks,
      flashes: session.flashes,
      countdown,
      report,
      now,
      best,
    });
    // Live state for play-testing and debugging (screen, lap, position, speed, clock).
    window.__race = {
      screen,
      lap: session.race.lap,
      position: session.race.position,
      speedKmh: Math.round(Math.abs(session.player.speed) * 0.55),
      timeMs: session.race.elapsedMs,
      damage: Math.round(session.player.damage),
      playerS: Math.round(session.player.s),
      playerX: Math.round(session.player.x),
      playerY: Math.round(session.player.y),
      rivalProgs: session.rivals.map((r) => Math.round(r.progress)),
    };
  }

  // Leaving the tab pauses a running race rather than letting rivals pull away unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  renderer.setDecor(session.decor);
  announce("Laras' Sunset Grand Prix. Press Space or click Start to race.");
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
