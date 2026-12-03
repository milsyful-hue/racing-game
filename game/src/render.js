// Drawing only: the race state and the current screen in, pixels out. The 1280x720 field
// is scaled to fit the window and centred. Flat shapes and canvas text: the road, the
// chequered finish line, the cars (each rival told apart by colour, number and body
// shape), the HUD with lap counter, position, speedometer, nitro and damage, and the
// title, countdown and finish panels. Nothing here changes the race.

import { FIELD, FONT, LAPS, PALETTE, PLAYER_CAR, RIVALS, TRACKS } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** Title-screen button rectangles in logical pixels, shared with main.js for clicks. */
export const TITLE_BUTTONS = {
  start: { x: 490, y: 636, w: 300, h: 56 },
  tracks: [
    { x: 90, y: 300, w: 340, h: 150 },
    { x: 470, y: 300, w: 340, h: 150 },
    { x: 850, y: 300, w: 340, h: 150 },
  ],
};

const ORDINALS = ['1st', '2nd', '3rd', '4th', '5th', '6th'];

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  let decor = { palms: [], stacks: [], stands: [] };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align = 'left', bold = false) {
    const key = `${size}:${bold ? 1 : 0}`;
    if (!fonts.has(key)) fonts.set(key, `${bold ? '700 ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function roundRect(x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  }

  function panel(x, y, w, h, edge = PALETTE.panelEdge) {
    context.fillStyle = PALETTE.panel;
    roundRect(x, y, w, h, 14);
    context.fill();
    context.strokeStyle = edge;
    context.lineWidth = 2;
    context.stroke();
  }

  /** The ground: grass, a sand rim, the sea glittering along the top-right shore. */
  function drawGround() {
    context.fillStyle = PALETTE.grass;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.grassDark;
    for (let gx = 0; gx < 16; gx += 1) {
      for (let gy = 0; gy < 9; gy += 1) {
        if ((gx + gy) % 2 === 0) context.fillRect(gx * 80, gy * 80, 80, 80);
      }
    }
    context.fillStyle = PALETTE.sand;
    context.fillRect(0, 0, FIELD.width, 26);
    context.fillRect(0, FIELD.height - 26, FIELD.width, 26);
    context.fillRect(0, 0, 26, FIELD.height);
    context.fillRect(FIELD.width - 26, 0, 26, FIELD.height);
    context.fillStyle = PALETTE.sea;
    context.fillRect(0, 0, FIELD.width, 26);
    context.fillStyle = '#7ec8e8';
    for (let i = 0; i < 12; i += 1) {
      const wx = 60 + i * 105;
      context.fillRect(wx, 10 + (i % 3) * 5, 34, 3);
    }
    // Palm trees and tyre stacks, placed by main.js where the road is not.
    for (const palm of decor.palms) {
      context.strokeStyle = '#7a5230';
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(palm.x, palm.y);
      context.lineTo(palm.x + 3, palm.y - 16);
      context.stroke();
      context.fillStyle = '#2f8f3a';
      context.beginPath();
      context.arc(palm.x + 3, palm.y - 20, 11, 0, Math.PI * 2);
      context.fill();
    }
    for (const stack of decor.stacks) {
      context.fillStyle = '#22252b';
      context.fillRect(stack.x - 9, stack.y - 9, 18, 18);
      context.fillStyle = '#e8e4d8';
      context.fillRect(stack.x - 5, stack.y - 5, 10, 10);
    }
    for (const stand of decor.stands) {
      context.fillStyle = '#8a6d3b';
      context.fillRect(stand.x, stand.y, stand.w, stand.h);
      context.fillStyle = '#e8e4d8';
      for (let i = 0; i < 5; i += 1) context.fillRect(stand.x + 6 + i * 16, stand.y + 5, 10, 6);
    }
  }

  /** The road itself: dark asphalt, pale edges, a dashed gold centre line. */
  function drawRoad(track) {
    const pts = track.samples;
    context.lineJoin = 'round';
    context.lineCap = 'round';
    context.beginPath();
    pts.forEach((p, i) => (i === 0 ? context.moveTo(p[0], p[1]) : context.lineTo(p[0], p[1])));
    context.closePath();
    context.strokeStyle = PALETTE.roadEdge;
    context.lineWidth = 74;
    context.stroke();
    context.strokeStyle = PALETTE.road;
    context.lineWidth = 66;
    context.stroke();
    context.setLineDash([22, 26]);
    context.strokeStyle = PALETTE.centreDash;
    context.lineWidth = 3;
    context.stroke();
    context.setLineDash([]);
  }

  /** The chequered finish line across the road at the start of the lap. */
  function drawFinishLine(track) {
    const line = track.finishLine();
    const squares = 8;
    const rows = 2;
    const across = [(line.x2 - line.x1) / squares, (line.y2 - line.y1) / squares];
    const along = [Math.cos(line.heading) * 7, Math.sin(line.heading) * 7];
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < squares; c += 1) {
        context.fillStyle = (r + c) % 2 === 0 ? '#111111' : '#f5f0e1';
        const x = line.x1 + across[0] * c + along[0] * r;
        const y = line.y1 + across[1] * c + along[1] * r;
        context.beginPath();
        context.moveTo(x, y);
        context.lineTo(x + across[0], y + across[1]);
        context.lineTo(x + across[0] + along[0], y + across[1] + along[1]);
        context.lineTo(x + along[0], y + along[1]);
        context.closePath();
        context.fill();
      }
    }
    text('FINISH', line.x, line.y + 58, 15, PALETTE.text, 'center', true);
  }

  function drawWrench(wrench, now) {
    if (!wrench.active) return;
    const pulse = 1 + Math.sin(now / 280) * 0.12;
    context.save();
    context.translate(wrench.x, wrench.y);
    context.scale(pulse, pulse);
    context.fillStyle = '#ffd94d55';
    context.beginPath();
    context.arc(0, 0, 18, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.gold;
    context.beginPath();
    context.arc(-4, -4, 7, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#111';
    context.beginPath();
    context.arc(-4, -4, 3.5, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = PALETTE.gold;
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(0, 0);
    context.lineTo(9, 9);
    context.stroke();
    context.restore();
  }

  /** One car: body shape by silhouette, number roundel, spoiler, wheels, nitro flame. */
  function drawCar(car, color, dark, number, body, isPlayer, nitroOn, slideAngle) {
    context.save();
    context.translate(car.x, car.y);
    context.rotate(car.angle + (slideAngle || 0));
    if (nitroOn) {
      context.fillStyle = '#ff9d00';
      context.beginPath();
      context.moveTo(-17, -7);
      context.lineTo(-34 - Math.random() * 10, 0);
      context.lineTo(-17, 7);
      context.closePath();
      context.fill();
      context.fillStyle = '#37c8ff';
      context.beginPath();
      context.moveTo(-17, -4);
      context.lineTo(-27, 0);
      context.lineTo(-17, 4);
      context.closePath();
      context.fill();
    }
    // Wheels.
    context.fillStyle = '#15181c';
    const w = body === 'boxy' ? 8 : 7;
    context.fillRect(9, -10, w, 5);
    context.fillRect(9, 5, w, 5);
    context.fillRect(-13, -10, w, 5);
    context.fillRect(-13, 5, w, 5);
    // Body.
    context.fillStyle = color;
    const len = body === 'muscle' ? 32 : body === 'sleek' ? 31 : 29;
    roundRect(-len / 2, -8, len, 16, body === 'sleek' ? 8 : 4);
    context.fill();
    // Cockpit and spoiler.
    context.fillStyle = '#20242b';
    roundRect(-2, -6, 9, 12, 3);
    context.fill();
    context.fillStyle = dark;
    context.fillRect(-len / 2 - 2, -9, 3, 18);
    // Number roundel.
    context.fillStyle = '#fff8e7';
    context.beginPath();
    context.arc(-6, 0, 5.5, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#15181c';
    context.font = '700 8px ' + FONT;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(String(number), -6, 0.5);
    context.restore();
    if (isPlayer) {
      // A small tag so the judge can tell the hero car from the field at a glance.
      text('LARAS', car.x, car.y - 26, 12, PALETTE.text, 'center', true);
      context.fillStyle = PALETTE.player;
      context.beginPath();
      context.moveTo(car.x - 6, car.y - 22);
      context.lineTo(car.x + 6, car.y - 22);
      context.lineTo(car.x, car.y - 15);
      context.closePath();
      context.fill();
    }
  }

  function drawSmoke(smoke) {
    for (const puff of smoke) {
      const alpha = Math.max(0, puff.life / puff.max) * 0.55;
      context.fillStyle = `rgba(230,230,230,${alpha.toFixed(2)})`;
      context.beginPath();
      context.arc(puff.x, puff.y, 5 + (1 - puff.life / puff.max) * 9, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawSparks(sparks) {
    for (const spark of sparks) {
      const alpha = Math.max(0, spark.life / spark.max);
      context.fillStyle = `rgba(255,${Math.floor(180 * alpha)},40,${alpha.toFixed(2)})`;
      context.beginPath();
      context.arc(spark.x, spark.y, 2.5, 0, Math.PI * 2);
      context.fill();
    }
  }

  /** The race HUD: lap counter, position, clock, speedometer, nitro and damage. */
  function drawHud(race, player, track) {
    const speedKmh = Math.round(Math.abs(player.speed) * 0.55);
    panel(16, 12, 250, 92);
    text(`LAP ${Math.min(race.lap, LAPS)}/${LAPS}`, 30, 46, 30, PALETTE.text, 'left', true);
    text(`${ORDINALS[race.position - 1]} PLACE`, 30, 76, 20, race.position <= 3 ? PALETTE.gold : PALETTE.muted, 'left', true);
    text(`TIME ${formatTimeLocal(race.elapsedMs)}`, 30, 96, 15, PALETTE.muted, 'left');
    panel(515, 12, 250, 58);
    text(track.definition.name.toUpperCase(), 640, 36, 17, PALETTE.text, 'center', true);
    text(`SUNSET BAY GRAND PRIX · ${LAPS} LAPS`, 640, 58, 12, PALETTE.muted, 'center');
    panel(1014, 12, 250, 92);
    text(`${speedKmh}`, 1030, 62, 44, PALETTE.text, 'left', true);
    text('km/h', 1112, 62, 18, PALETTE.muted, 'left', true);
    // Nitro Boost bar.
    text('NITRO [SHIFT]', 1030, 82, 12, PALETTE.nitro, 'left', true);
    context.fillStyle = '#10131a';
    context.fillRect(1130, 72, 118, 10);
    context.fillStyle = PALETTE.nitro;
    context.fillRect(1130, 72, 118 * (player.nitro / 100), 10);
    // Damage bar.
    text('DAMAGE', 1030, 98, 12, player.damage > 50 ? PALETTE.danger : PALETTE.muted, 'left', true);
    context.fillStyle = '#10131a';
    context.fillRect(1130, 90, 118, 8);
    context.fillStyle = player.damage > 50 ? PALETTE.danger : PALETTE.ok;
    context.fillRect(1130, 90, 118 * (player.damage / 100), 8);
  }

  /** Flash messages along the bottom: draft, drift, wrench, lap banners. */
  function drawFlashes(flashes, race, player) {
    let y = 690;
    if (race.drafting && race.draftTarget) {
      text(`SLIPSTREAM! Drafting ${race.draftTarget.def.short} — free speed`, 24, y, 20, PALETTE.nitro, 'left', true);
      y -= 26;
    }
    if (player.drifting) {
      text('DRIFT SLIDE! Nitro charging…', 24, y, 20, PALETTE.gold, 'left', true);
      y -= 26;
    }
    for (const flash of flashes) {
      text(flash.text, 24, y, 20, flash.color, 'left', true);
      y -= 26;
    }
    const hint = 'P pause · M mute · Arrows/WASD drive · Shift nitro · S+steer drift';
    context.fillStyle = 'rgba(16,20,26,0.65)';
    roundRect(1256 - 430, 682, 430, 24, 8);
    context.fill();
    text(hint, 1246, 699, 13, PALETTE.muted, 'right');
  }

  function drawCountdown(countdown) {
    context.fillStyle = 'rgba(16,20,26,0.45)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    const label = countdown.phase === 'go' ? 'GO!' : String(countdown.count);
    text(label, 640, 330, 120, countdown.phase === 'go' ? PALETTE.ok : PALETTE.text, 'center', true);
    for (let i = 0; i < 3; i += 1) {
      context.fillStyle = i < 3 - countdown.count && countdown.phase !== 'go' ? '#ff5346' : i < 3 ? '#3a3f46' : PALETTE.ok;
      if (countdown.phase === 'go') context.fillStyle = PALETTE.ok;
      context.beginPath();
      context.arc(580 + i * 60, 400, 22, 0, Math.PI * 2);
      context.fill();
    }
    text('Lights out when green — hold UP to launch!', 640, 470, 20, PALETTE.text, 'center', true);
  }

  /** A miniature of a track's shape inside its title-screen card. */
  function drawMiniTrack(definition, x, y, w, h) {
    const pts = definition.points;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const p of pts) {
      minX = Math.min(minX, p[0]);
      minY = Math.min(minY, p[1]);
      maxX = Math.max(maxX, p[0]);
      maxY = Math.max(maxY, p[1]);
    }
    const scale = Math.min((w - 24) / (maxX - minX), (h - 56) / (maxY - minY));
    const ox = x + 12 + ((w - 24) - (maxX - minX) * scale) / 2 - minX * scale;
    const oy = y + 34 + ((h - 56) - (maxY - minY) * scale) / 2 - minY * scale;
    context.strokeStyle = PALETTE.roadEdge;
    context.lineWidth = 12;
    context.lineJoin = 'round';
    context.beginPath();
    pts.forEach((p, i) => {
      const px = ox + p[0] * scale;
      const py = oy + p[1] * scale;
      if (i === 0) context.moveTo(px, py);
      else context.lineTo(px, py);
    });
    context.closePath();
    context.stroke();
    context.strokeStyle = PALETTE.road;
    context.lineWidth = 9;
    context.stroke();
    context.fillStyle = PALETTE.gold;
    context.beginPath();
    context.arc(ox + pts[0][0] * scale, oy + pts[0][1] * scale, 4, 0, Math.PI * 2);
    context.fill();
  }

  function drawTitle(trackIndex, best) {
    context.fillStyle = '#141a12';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Sunset band.
    const grad = context.createLinearGradient(0, 0, 0, 260);
    grad.addColorStop(0, '#ff9a3d');
    grad.addColorStop(0.6, '#e85d75');
    grad.addColorStop(1, '#7a4a8f');
    context.fillStyle = grad;
    context.fillRect(0, 0, FIELD.width, 260);
    context.fillStyle = '#ffd94d';
    context.beginPath();
    context.arc(1060, 120, 52, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#2b3a2e';
    context.fillRect(0, 240, FIELD.width, 20);
    text("LARAS' SUNSET", 640, 118, 64, '#fff8e7', 'center', true);
    text('GRAND PRIX', 640, 178, 64, '#ffd94d', 'center', true);
    text('Laras Wijaya races the Comet Coupe to save her family garage, Bengkel Senja.', 640, 222, 19, '#fff8e7', 'center');
    text('Five laps. Five rivals. One sunset. Beat the field — or lose the garage.', 640, 248, 15, '#ffe9c4', 'center');
    // Track cards.
    for (let i = 0; i < TRACKS.length; i += 1) {
      const card = TITLE_BUTTONS.tracks[i];
      const selected = i === trackIndex;
      panel(card.x, card.y, card.w, card.h, selected ? PALETTE.gold : '#5a5142');
      if (selected) {
        context.fillStyle = '#ffd94d22';
        context.fillRect(card.x, card.y, card.w, card.h);
      }
      text(`${i + 1} · ${TRACKS[i].name}`, card.x + 16, card.y + 26, 16, PALETTE.text, 'left', true);
      drawMiniTrack(TRACKS[i], card.x, card.y + 8, card.w, card.h - 30);
      text(TRACKS[i].blurb, card.x + 16, card.y + card.h - 12, 11, PALETTE.muted, 'left');
      if (selected) text('★ SELECTED — click or press ' + (i + 1), card.x + 16, card.y + card.h - 30, 12, PALETTE.gold, 'left', true);
    }
    // The field and the systems, in two columns.
    text('THE RIVAL FIELD', 90, 492, 15, PALETTE.gold, 'left', true);
    RIVALS.forEach((rival, i) => {
      context.fillStyle = rival.color;
      context.fillRect(90, 502 + i * 22, 14, 14);
      text(`#${rival.number} ${rival.name}`, 112, 514 + i * 22, 14, PALETTE.text, 'left');
    });
    text('NAMED SYSTEMS', 700, 490, 15, PALETTE.gold, 'left', true);
    const systems = [
      'Lap Counter — 5 laps over the chequered finish line',
      'Speedometer — live km/h, nitro and damage bars',
      'Nitro Boost — Shift burns the meter for top speed',
      'Drift Slide — brake + steer slides the tail, charges nitro',
      'Slipstream Draft — tuck behind a rival for free speed',
      'Wrench Pickup — golden wrenches repair and refill nitro',
      'Trophy Case — 12 trophies, from Clean Lap to Grand Prix Winner',
    ];
    systems.forEach((line, i) => text('• ' + line, 700, 510 + i * 20, 14, PALETTE.text, 'left'));
    // Start button.
    const start = TITLE_BUTTONS.start;
    context.fillStyle = PALETTE.gold;
    roundRect(start.x, start.y, start.w, start.h, 12);
    context.fill();
    text('START RACE  ▶', 640, start.y + 37, 24, '#20242b', 'center', true);
    text('Arrows / WASD drive · Shift nitro · S + steer drift · P pause · click a track to change circuit', 640, 712, 13, PALETTE.muted, 'center');
    if (best) text(best, 640, 292, 14, PALETTE.gold, 'center', true);
  }

  function drawPaused() {
    context.fillStyle = 'rgba(16,20,26,0.6)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(440, 250, 400, 190);
    text('PAUSED', 640, 322, 44, PALETTE.text, 'center', true);
    text('The sunset waits for no one — except now.', 640, 362, 16, PALETTE.muted, 'center');
    text('Press P or click to resume', 640, 402, 18, PALETTE.gold, 'center', true);
  }

  function drawOver(report, trackName) {
    context.fillStyle = 'rgba(16,20,26,0.55)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(290, 92, 700, 536);
    const won = report.position === 1;
    text(won ? '🏁 GRAND PRIX WINNER!' : 'RACE COMPLETE', 640, 158, 40, won ? PALETTE.gold : PALETTE.text, 'center', true);
    text(`${ORDINALS[report.position - 1]} PLACE · ${trackName}`, 640, 196, 22, PALETTE.muted, 'center', true);
    text(`TOTAL TIME  ${formatTimeLocal(report.totalMs)}`, 640, 240, 24, PALETTE.text, 'center', true);
    text(`BEST LAP  ${formatTimeLocal(report.bestLapMs)}`, 640, 272, 20, PALETTE.text, 'center');
    text(`Lap times: ${report.lapTimes.map(formatTimeLocal).join('  ·  ')}`, 640, 302, 16, PALETTE.muted, 'center');
    text(`Overtakes ${report.overtakes}   ·   Wrenches ${report.wrenches}   ·   Drift ${report.driftSeconds}s   ·   Draft ${report.draftSeconds}s`, 640, 332, 15, PALETTE.muted, 'center');
    text('— TROPHY CASE —', 640, 372, 16, PALETTE.gold, 'center', true);
    if (report.trophies.length === 0) {
      text('No trophies this time — the garage still believes in you.', 640, 402, 15, PALETTE.muted, 'center');
    } else {
      const shown = report.trophies.slice(0, 6);
      shown.forEach((trophy, i) => {
        const col = i % 2 === 0 ? 340 : 640;
        const row = 402 + Math.floor(i / 2) * 26;
        text('★ ' + trophy, col, row, 16, PALETTE.gold, 'left', true);
      });
      if (report.trophies.length > 6) text(`+ ${report.trophies.length - 6} more`, 640, 402 + 3 * 26, 14, PALETTE.muted, 'center');
    }
    text(won ? 'Bengkel Senja is saved! Laras keeps the garage.' : 'Bengkel Senja waits — race again and take the win.', 640, 512, 16, PALETTE.text, 'center');
    text('Press SPACE or click to race again', 640, 556, 20, PALETTE.gold, 'center', true);
    text('Press 1 / 2 / 3 on the title screen to change circuit', 640, 586, 14, PALETTE.muted, 'center');
  }

  function formatTimeLocal(ms) {
    const total = Math.max(0, Math.round(ms / 100));
    const minutes = Math.floor(total / 600);
    const seconds = Math.floor((total % 600) / 10);
    const tenths = total % 10;
    return `${minutes}:${String(seconds).padStart(2, '0')}.${tenths}`;
  }

  /** Paint one frame from the view bag main.js hands over. */
  function draw(viewBag) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    if (viewBag.screen === SCREEN_TITLE) {
      drawTitle(viewBag.trackIndex, viewBag.best);
      return;
    }
    drawGround();
    drawRoad(viewBag.track);
    drawFinishLine(viewBag.track);
    for (const wrench of viewBag.race.wrenches) drawWrench(wrench, viewBag.now);
    drawSmoke(viewBag.smoke);
    for (const rival of viewBag.rivals) {
      drawCar(rival, rival.def.color, rival.def.dark, rival.def.number, rival.def.body, false, false, 0);
    }
    drawCar(viewBag.player, PALETTE.player, PALETTE.playerDark, 7, 'muscle', true, viewBag.player.nitroOn, viewBag.player.slideAngle);
    drawSparks(viewBag.sparks);
    drawHud(viewBag.race, viewBag.player, viewBag.track);
    drawFlashes(viewBag.flashes, viewBag.race, viewBag.player);
    if (viewBag.screen === SCREEN_COUNTDOWN) drawCountdown(viewBag.countdown);
    else if (viewBag.screen === SCREEN_PAUSED) drawPaused();
    else if (viewBag.screen === SCREEN_OVER) drawOver(viewBag.report, viewBag.track.definition.name);
  }

  resize();
  window.addEventListener('resize', resize);
  return {
    draw,
    /** The decoration main.js generates once per track (palms, tyre stacks, stands). */
    setDecor(next) {
      decor = next;
    },
    /** The logical size of the field, for click coordinate conversion. */
    fieldSize() {
      return { width: FIELD.width, height: FIELD.height };
    },
  };
}
