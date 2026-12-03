// The circuit: a closed racing line built from the track's control points, smoothed with a
// Catmull-Rom spline and resampled into evenly spaced points. Everything the race needs —
// where the road is, how far along it a car sits, where the finish line is — comes from here.

/** Distance between resampled points along the racing line, in pixels. */
const SAMPLE_STEP = 8;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (p2[0] - p0[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (3 * p1[0] - p0[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (p2[1] - p0[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (3 * p1[1] - p0[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

/** Build the closed spline through `points`, sampled densely, then resample it evenly. */
function buildLoop(points) {
  const dense = [];
  const count = points.length;
  for (let i = 0; i < count; i += 1) {
    const p0 = points[(i - 1 + count) % count];
    const p1 = points[i];
    const p2 = points[(i + 1) % count];
    const p3 = points[(i + 2) % count];
    for (let step = 0; step < 24; step += 1) dense.push(catmullRom(p0, p1, p2, p3, step / 24));
  }
  // Walk the dense loop and keep a point every SAMPLE_STEP pixels.
  const even = [dense[0]];
  let carried = 0;
  for (let i = 1; i <= dense.length; i += 1) {
    const a = dense[i - 1];
    const b = dense[i % dense.length];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const seg = Math.hypot(dx, dy);
    let at = SAMPLE_STEP - carried;
    while (at < seg) {
      even.push([a[0] + (dx * at) / seg, a[1] + (dy * at) / seg]);
      at += SAMPLE_STEP;
    }
    carried = (carried + seg) % SAMPLE_STEP;
  }
  return even;
}

/**
 * Make a track from one of the circuits in config.js.
 * `samples` are the evenly spaced racing-line points; `length` is the lap distance.
 * The start/finish line sits at sample 0, on the straight leaving the first control point.
 */
export function createTrack(definition) {
  const samples = buildLoop(definition.points);
  const length = samples.length * SAMPLE_STEP;
  // Heading of the racing line at each sample, for placing cars and aiming rivals.
  const headings = samples.map((point, i) => {
    const next = samples[(i + 1) % samples.length];
    const prev = samples[(i - 1 + samples.length) % samples.length];
    return Math.atan2(next[1] - prev[1], next[0] - prev[0]);
  });
  // Curvature ahead of each sample (how sharply the road bends), for rival braking.
  const bends = samples.map((point, i) => {
    const ahead = headings[(i + 18) % samples.length];
    const here = headings[i];
    let diff = ahead - here;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return Math.abs(diff);
  });

  /** The racing-line point `distance` pixels along the lap (wraps around the loop). */
  function pointAt(distance) {
    const wrapped = ((distance % length) + length) % length;
    const index = Math.floor(wrapped / SAMPLE_STEP) % samples.length;
    const frac = (wrapped - index * SAMPLE_STEP) / SAMPLE_STEP;
    const a = samples[index];
    const b = samples[(index + 1) % samples.length];
    return { x: a[0] + (b[0] - a[0]) * frac, y: a[1] + (b[1] - a[1]) * frac, heading: headings[index], bend: bends[index] };
  }

  /**
   * The nearest racing-line point to (x, y): its distance along the lap, how far off the
   * line the point sits (signed, left positive), and the road point itself. A brute-force
   * scan is cheap at this sample count and exact enough for laps, walls and drafting.
   */
  function nearest(x, y) {
    let best = 0;
    let bestDist = Infinity;
    for (let i = 0; i < samples.length; i += 1) {
      const dx = samples[i][0] - x;
      const dy = samples[i][1] - y;
      const d = dx * dx + dy * dy;
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    }
    const road = samples[best];
    const heading = headings[best];
    // Signed lateral offset: cross product of road direction with (point - road).
    const lateral = -(x - road[0]) * Math.sin(heading) + (y - road[1]) * Math.cos(heading);
    return { s: best * SAMPLE_STEP, lateral, roadX: road[0], roadY: road[1], heading, distance: Math.sqrt(bestDist) };
  }

  /** Where the start/finish line crosses the road: two ends of the chequered strip. */
  function finishLine() {
    const p = pointAt(0);
    const nx = -Math.sin(p.heading);
    const ny = Math.cos(p.heading);
    return { x1: p.x - nx * 34, y1: p.y - ny * 34, x2: p.x + nx * 34, y2: p.y + ny * 34, x: p.x, y: p.y, heading: p.heading };
  }

  return { definition, samples, length, pointAt, nearest, finishLine, headings, bends };
}
