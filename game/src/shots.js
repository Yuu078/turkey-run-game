// The screenshot scenes behind ?shot=start|play|caught|escaped. Each one plays
// the real rules forward from a fresh world, steered by a simple autopilot that
// heads for the exit while pushing away from the farmer, the ovens and the
// knives — so every frame is what a real game looks like, and the same seed
// always gives the same frame. The caught scene steers blindly (a hurried
// player walks straight into the farmer); the escaped scene steers well and
// plays through all three stages to freedom.
import { FIELD, STEP } from './config.js';
import { EVENT_CAUGHT, EVENT_ESCAPED } from './world.js';
import { SCREEN_CAUGHT, SCREEN_ESCAPED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 6;
const LIMIT_SECONDS = 900;
const SAMPLE = STEP;

function clamp01(value) {
  return value < -1 ? -1 : value > 1 ? 1 : value;
}

// Segment/rectangle tests for the autopilot's wall routing (its own copy so
// shots.js stays independent of the world's internals).
function segmentsCross(ax, ay, bx, by, cx, cy, dx, dy) {
  const d1 = (dx - cx) * (ay - cy) - (dy - cy) * (ax - cx);
  const d2 = (dx - cx) * (by - cy) - (dy - cy) * (bx - cx);
  const d3 = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
  const d4 = (bx - ax) * (dy - ay) - (by - ay) * (dx - ax);
  return ((d1 > 0) !== (d2 > 0)) && ((d3 > 0) !== (d4 > 0));
}

function segmentHitsRect(x1, y1, x2, y2, rect) {
  if (x1 >= rect.x && x1 <= rect.x + rect.w && y1 >= rect.y && y1 <= rect.y + rect.h) return true;
  if (x2 >= rect.x && x2 <= rect.x + rect.w && y2 >= rect.y && y2 <= rect.y + rect.h) return true;
  const rx = rect.x;
  const ry = rect.y;
  const rw = rect.x + rect.w;
  const rh = rect.y + rect.h;
  return (
    segmentsCross(x1, y1, x2, y2, rx, ry, rw, ry) ||
    segmentsCross(x1, y1, x2, y2, rw, ry, rw, rh) ||
    segmentsCross(x1, y1, x2, y2, rw, rh, rx, rh) ||
    segmentsCross(x1, y1, x2, y2, rx, rh, rx, ry)
  );
}

// The first wall on the straight line from the turkey to the target, if any.
function blockingWall(state, tx, ty) {
  for (const wall of state.stage.walls) {
    if (segmentHitsRect(state.player.x, state.player.y, tx, ty, wall)) return wall;
  }
  return null;
}

// Steer toward the exit, repelled by the farmer (hard when he chases),
// the ovens, the sliding knives and the walls. `careful` scales how strongly
// danger pushes the turkey away: 1 is a good player, 0 is a hurried one.
function autopilot(state, careful) {
  const player = state.player;
  const farmer = state.farmer;
  const stage = state.stage;
  let fx = 0;
  let fy = 0;
  const exitCx = stage.exit.x + stage.exit.w / 2;
  const exitCy = stage.exit.y + stage.exit.h / 2;
  // Wall routing: if a wall blocks the straight line to the exit, steer for
  // the nearest corner of that wall with a clear line from the turkey, so the
  // pilot walks around counters instead of grinding against them.
  const blocker = blockingWall(state, exitCx, exitCy);
  let targetX = exitCx;
  let targetY = exitCy;
  if (blocker !== null) {
    const margin = 34;
    const corners = [
      { x: blocker.x - margin, y: blocker.y - margin },
      { x: blocker.x + blocker.w + margin, y: blocker.y - margin },
      { x: blocker.x - margin, y: blocker.y + blocker.h + margin },
      { x: blocker.x + blocker.w + margin, y: blocker.y + blocker.h + margin },
    ];
    let bestCorner = null;
    let bestD = Infinity;
    for (const corner of corners) {
      if (blockingWall(state, corner.x, corner.y) !== null) continue;
      // Greedy toward the goal: the clear corner nearest the exit wins, so
      // the pilot rounds the wall on the exit side instead of dawdling.
      const d = Math.hypot(corner.x - targetX, corner.y - targetY);
      if (d < bestD) {
        bestD = d;
        bestCorner = corner;
      }
    }
    if (bestCorner !== null) {
      targetX = bestCorner.x;
      targetY = bestCorner.y;
    }
  }
  const edx = targetX - player.x;
  const edy = targetY - player.y;
  const ed = Math.sqrt(edx * edx + edy * edy) || 1;
  fx += (edx / ed) * 1.0;
  fy += (edy / ed) * 1.0;
  const fdx = player.x - farmer.x;
  const fdy = player.y - farmer.y;
  const fd = Math.sqrt(fdx * fdx + fdy * fdy) || 1;
  const farmerPush = farmer.state === 'chase' ? 1.7 : 0.8;
  const range = farmer.state === 'chase' ? 320 : 200;
  if (fd < range) {
    const w = farmerPush * (1 - fd / range) * careful;
    fx += (fdx / fd) * w;
    fy += (fdy / fd) * w;
  }
  // Walls: push away from any wall close by, so the turkey slides around
  // corners instead of grinding against them forever.
  for (const wall of stage.walls) {
    const cx = Math.max(wall.x, Math.min(player.x, wall.x + wall.w));
    const cy = Math.max(wall.y, Math.min(player.y, wall.y + wall.h));
    const dx = player.x - cx;
    const dy = player.y - cy;
    const d = Math.sqrt(dx * dx + dy * dy) || 1;
    if (d < 70) {
      const w = 1.5 * (1 - d / 70) * careful;
      fx += (dx / d) * w;
      fy += (dy / d) * w;
    }
  }
  for (const oven of stage.ovens) {
    const cx = Math.max(oven.x, Math.min(player.x, oven.x + oven.w));
    const cy = Math.max(oven.y, Math.min(player.y, oven.y + oven.h));
    const dx = player.x - cx;
    const dy = player.y - cy;
    const d = Math.sqrt(dx * dx + dy * dy) || 1;
    if (d < 130) {
      const w = 1.6 * (1 - d / 130) * careful;
      fx += (dx / d) * w;
      fy += (dy / d) * w;
    }
  }
  for (const knife of state.knives) {
    if (!knife.active) continue;
    const dx = player.x - knife.x;
    const dy = player.y - knife.y;
    const d = Math.sqrt(dx * dx + dy * dy) || 1;
    if (d < 120) {
      const w = 1.8 * (1 - d / 120) * careful;
      fx += (dx / d) * w;
      fy += (dy / d) * w;
    }
  }
  const len = Math.sqrt(fx * fx + fy * fy) || 1;
  return { x: clamp01(fx / len), y: clamp01(fy / len) };
}

function shouldDash(state) {
  const farmer = state.farmer;
  const player = state.player;
  if (player.dashCd > 0) return false;
  if (farmer.state !== 'chase') return false;
  const dx = player.x - farmer.x;
  const dy = player.y - farmer.y;
  return Math.sqrt(dx * dx + dy * dy) < 150;
}

function shouldTossDecoy(state) {
  const farmer = state.farmer;
  const player = state.player;
  if (player.decoys <= 0) return null;
  if (farmer.state !== 'chase') return null;
  const dx = player.x - farmer.x;
  const dy = player.y - farmer.y;
  if (Math.sqrt(dx * dx + dy * dy) > 170) return null;
  // Toss it behind the turkey, away from the farmer.
  const d = Math.sqrt(dx * dx + dy * dy) || 1;
  return {
    x: Math.max(40, Math.min(FIELD.width - 40, player.x + (dx / d) * 90)),
    y: Math.max(40, Math.min(FIELD.height - 40, player.y + (dy / d) * 90)),
  };
}

function playForward(world, seconds, careful) {
  const steps = Math.floor(seconds / STEP);
  let lastX = world.state.player.x;
  let lastY = world.state.player.y;
  let stuckFor = 0;
  let detourSteps = 0;
  let detourSign = 1;
  for (let i = 0; i < steps; i += 1) {
    const state = world.state;
    let move = autopilot(state, careful);
    // Stuck detection: barely moved in 2 seconds of trying, so sidestep
    // around whatever is in the way instead of grinding against it.
    if (i % 120 === 0) {
      const moved = Math.hypot(state.player.x - lastX, state.player.y - lastY);
      if (moved < 40) {
        stuckFor += 1;
        detourSteps = 90;
        detourSign = stuckFor % 2 === 0 ? 1 : -1;
      } else {
        stuckFor = 0;
      }
      lastX = state.player.x;
      lastY = state.player.y;
    }
    if (detourSteps > 0) {
      detourSteps -= 1;
      const px = -move.y * detourSign;
      const py = move.x * detourSign;
      const len = Math.hypot(move.x + px, move.y + py) || 1;
      move = { x: (move.x + px) / len, y: (move.y + py) / len };
    }
    const events = world.step(STEP, move, shouldDash(state), shouldTossDecoy(state), false);
    if (events & EVENT_CAUGHT) return 'caught';
    if (events & EVENT_ESCAPED) return 'escaped';
  }
  return 'playing';
}

/**
 * Set `world` to the named scene and return the screen to draw over it and
 * the best score to show. Any other name stages the title screen.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'caught' && name !== 'escaped') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) {
      world.step(STEP, { x: 0, y: 0 }, false, null, true);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    playForward(world, PLAY_SECONDS, 1);
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'caught') {
    // A doomed player: walk straight at the farmer, no dash, no decoys.
    // He spots the turkey coming, gives chase, and catches it three times.
    const steps = Math.floor(LIMIT_SECONDS / STEP);
    for (let i = 0; i < steps; i += 1) {
      const state = world.state;
      const dx = state.farmer.x - state.player.x;
      const dy = state.farmer.y - state.player.y;
      const d = Math.sqrt(dx * dx + dy * dy) || 1;
      const events = world.step(STEP, { x: dx / d, y: dy / d }, false, null, false);
      if (events & EVENT_CAUGHT) break;
      if (events & EVENT_ESCAPED) break;
    }
    const over = world.state.lives === 0;
    return { screen: over ? SCREEN_CAUGHT : SCREEN_PLAY, best: world.state.score };
  }
  // Escaped: a careful player all the way to the back door.
  const outcome = playForward(world, LIMIT_SECONDS, 1);
  return { screen: outcome === 'escaped' ? SCREEN_ESCAPED : SCREEN_PLAY, best: world.state.score };
}

// Steering helpers, exported for headless tests of the staging pilot.
export { autopilot, shouldDash, shouldTossDecoy };
