// The game's rules and state, with no drawing and no browser in it.
// A top-down stealth escape in three stages: the turkey runs from the farmyard
// through the barn to the kitchen, while the farmer hunts in four states —
// patrol, search, chase, distracted — and the oven and the carving knives
// punish careless steps. step() advances one fixed step and returns what
// happened as bit flags, so the caller can react without the world knowing
// about screens or sound. Nothing here allocates after createWorld returns.
import {
  ALARM, CORN_POINTS, DECOYS_PER_STAGE, FARMER, FEATHER_POINTS, FIELD,
  HIDE_RADIUS, KNIFE_RADIUS, LIVES, PLAYER, STAGES, STAGE_BONUS,
} from './config.js';

export const EVENT_HIT = 1;
export const EVENT_CORN = 2;
export const EVENT_FEATHER = 4;
export const EVENT_STAGE = 8;
export const EVENT_CAUGHT = 16;
export const EVENT_ESCAPED = 32;
export const EVENT_SPOTTED = 64;
export const EVENT_DASH = 128;
export const EVENT_DECOY = 256;

function clamp(value, low, high) {
  return value < low ? low : value > high ? high : value;
}

function dist2(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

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

function circleHitsRect(px, py, radius, rect) {
  const cx = clamp(px, rect.x, rect.x + rect.w);
  const cy = clamp(py, rect.y, rect.y + rect.h);
  return dist2(px, py, cx, cy) < radius * radius;
}

// Push a circle out of a rectangle it overlaps; returns true when it pushed.
function pushOutOfRect(body, radius, rect) {
  const cx = clamp(body.x, rect.x, rect.x + rect.w);
  const cy = clamp(body.y, rect.y, rect.y + rect.h);
  let dx = body.x - cx;
  let dy = body.y - cy;
  let d2 = dx * dx + dy * dy;
  if (d2 >= radius * radius) return false;
  if (d2 === 0) {
    // Centre inside the rectangle: push out along the shortest side.
    const left = body.x - rect.x;
    const right = rect.x + rect.w - body.x;
    const top = body.y - rect.y;
    const bottom = rect.y + rect.h - body.y;
    const min = Math.min(left, right, top, bottom);
    if (min === left) body.x = rect.x - radius;
    else if (min === right) body.x = rect.x + rect.w + radius;
    else if (min === top) body.y = rect.y - radius;
    else body.y = rect.y + rect.h + radius;
    return true;
  }
  const d = Math.sqrt(d2);
  dx /= d;
  dy /= d;
  body.x = cx + dx * radius;
  body.y = cy + dy * radius;
  return true;
}

export function createWorld(random) {
  const player = {
    x: 0, y: 0, facing: -Math.PI / 2, dashT: 0, dashCd: 0,
    invuln: 0, hidden: false, decoys: DECOYS_PER_STAGE,
  };
  const farmer = {
    x: 0, y: 0, facing: 0, state: 'patrol', stateT: 0,
    patrolIdx: 0, lastSeenX: 0, lastSeenY: 0, loseT: 0, targetX: 0, targetY: 0,
  };
  const corns = [];
  const decoys = [];
  const knives = [];
  for (let i = 0; i < 24; i += 1) corns.push({ active: false, x: 0, y: 0 });
  for (let i = 0; i < 6; i += 1) decoys.push({ active: false, x: 0, y: 0 });
  for (let i = 0; i < 4; i += 1) knives.push({ active: false, x: 0, y: 0, clock: 0 });
  const feather = { active: false, x: 0, y: 0 };
  const state = {
    player, farmer, corns, decoys, knives, feather,
    stageIndex: 0, stage: STAGES[0],
    score: 0, lives: LIVES, distance: 0, alarm: 0,
    elapsed: 0, stageTime: 0, stageClears: 0, cornEaten: 0,
  };

  function loadStage(index) {
    const def = STAGES[index];
    state.stageIndex = index;
    state.stage = def;
    state.stageTime = 0;
    player.x = def.playerStart.x;
    player.y = def.playerStart.y;
    player.facing = -Math.PI / 2;
    player.dashT = 0;
    player.dashCd = 0;
    player.invuln = 0;
    player.hidden = false;
    player.decoys = DECOYS_PER_STAGE;
    farmer.x = def.farmerStart.x;
    farmer.y = def.farmerStart.y;
    farmer.facing = Math.PI / 2;
    farmer.state = 'patrol';
    farmer.stateT = 0;
    farmer.patrolIdx = 0;
    farmer.loseT = 0;
    farmer.targetX = def.patrol[0].x;
    farmer.targetY = def.patrol[0].y;
    for (const corn of corns) corn.active = false;
    for (let i = 0; i < def.corn.length; i += 1) {
      corns[i].active = true;
      corns[i].x = def.corn[i].x;
      corns[i].y = def.corn[i].y;
    }
    for (const decoy of decoys) decoy.active = false;
    for (let i = 0; i < def.knives.length; i += 1) {
      knives[i].active = true;
      knives[i].clock = def.knives[i].phase * Math.PI;
      knives[i].x = def.knives[i].x1;
      knives[i].y = def.knives[i].y1;
    }
    for (let i = def.knives.length; i < knives.length; i += 1) knives[i].active = false;
    // The golden feather lands near its planned spot, jittered by the seed.
    feather.active = true;
    feather.x = clamp(def.feather.x + (random() - 0.5) * 120, 60, FIELD.width - 60);
    feather.y = clamp(def.feather.y + (random() - 0.5) * 80, 60, FIELD.height - 60);
  }

  function reset() {
    state.score = 0;
    state.lives = LIVES;
    state.distance = 0;
    state.alarm = 0;
    state.elapsed = 0;
    state.stageClears = 0;
    state.cornEaten = 0;
    loadStage(0);
  }

  function resolveWalls(body, radius) {
    for (let pass = 0; pass < 2; pass += 1) {
      for (const wall of state.stage.walls) pushOutOfRect(body, radius, wall);
    }
    body.x = clamp(body.x, radius, FIELD.width - radius);
    body.y = clamp(body.y, radius, FIELD.height - radius);
  }

  function hasLineOfSight(ax, ay, bx, by) {
    for (const wall of state.stage.walls) {
      if (segmentHitsRect(ax, ay, bx, by, wall)) return false;
    }
    return true;
  }

  function farmerSeesPlayer() {
    if (player.hidden) return false;
    const d2 = dist2(farmer.x, farmer.y, player.x, player.y);
    if (d2 > FARMER.sightRange * FARMER.sightRange) return false;
    if (d2 < FARMER.nearSense * FARMER.nearSense) return hasLineOfSight(farmer.x, farmer.y, player.x, player.y);
    const angle = Math.atan2(player.y - farmer.y, player.x - farmer.x);
    let diff = angle - farmer.facing;
    while (diff > Math.PI) diff -= 2 * Math.PI;
    while (diff < -Math.PI) diff += 2 * Math.PI;
    if (Math.abs(diff) > FARMER.sightHalfAngle) return false;
    return hasLineOfSight(farmer.x, farmer.y, player.x, player.y);
  }

  function nearestDecoy(maxRange) {
    let best = null;
    let bestD2 = maxRange * maxRange;
    for (const decoy of decoys) {
      if (!decoy.active) continue;
      const d2 = dist2(farmer.x, farmer.y, decoy.x, decoy.y);
      if (d2 < bestD2) {
        bestD2 = d2;
        best = decoy;
      }
    }
    return best;
  }

  function moveToward(body, tx, ty, speed, dt) {
    const dx = tx - body.x;
    const dy = ty - body.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d < 1) return true;
    const stepLen = Math.min(d, speed * dt);
    body.x += (dx / d) * stepLen;
    body.y += (dy / d) * stepLen;
    body.facing = Math.atan2(dy, dx);
    return d <= speed * dt + 1;
  }

  function updateFarmer(dt, events) {
    const def = state.stage;
    const speedMul = def.farmerSpeed;
    const sees = farmerSeesPlayer();
    if (sees) {
      farmer.lastSeenX = player.x;
      farmer.lastSeenY = player.y;
      farmer.loseT = 0;
      if (farmer.state !== 'chase') {
        farmer.state = 'chase';
        farmer.stateT = 0;
        events.value |= EVENT_SPOTTED;
      }
    }

    if (farmer.state === 'chase') {
      if (!sees) {
        farmer.loseT += dt;
        if (farmer.loseT > FARMER.loseSightTime) {
          farmer.state = 'search';
          farmer.stateT = 0;
          farmer.targetX = farmer.lastSeenX;
          farmer.targetY = farmer.lastSeenY;
        }
      }
      // A tossed corn close by breaks the chase: the farmer cannot resist it.
      const lure = nearestDecoy(FARMER.decoyLureRange);
      if (lure !== null) {
        farmer.state = 'search';
        farmer.stateT = 0;
        farmer.targetX = lure.x;
        farmer.targetY = lure.y;
      } else if (sees || farmer.loseT <= FARMER.loseSightTime) {
        const chaseSpeed = FARMER.chaseSpeed * speedMul * (1 + state.alarm / 400);
        const tx = sees ? player.x : farmer.lastSeenX;
        const ty = sees ? player.y : farmer.lastSeenY;
        moveToward(farmer, tx, ty, chaseSpeed, dt);
      }
    } else if (farmer.state === 'search') {
      const decoy = nearestDecoy(FARMER.decoySmellRange);
      if (decoy !== null) {
        farmer.targetX = decoy.x;
        farmer.targetY = decoy.y;
      }
      const arrived = moveToward(farmer, farmer.targetX, farmer.targetY, FARMER.searchSpeed * speedMul, dt);
      if (arrived) {
        // Sniff the decoy if one is here, then look around before giving up.
        for (const d of decoys) {
          if (d.active && dist2(farmer.x, farmer.y, d.x, d.y) < 40 * 40) {
            d.active = false;
            farmer.state = 'distracted';
            farmer.stateT = 0;
            state.cornEaten += 1;
          }
        }
        if (farmer.state === 'search') {
          farmer.stateT += dt;
          farmer.facing += dt * 1.6;
          if (farmer.stateT > FARMER.searchTime) {
            farmer.state = 'patrol';
            farmer.stateT = 0;
          }
        }
      } else {
        farmer.stateT = 0;
      }
    } else if (farmer.state === 'distracted') {
      farmer.stateT += dt;
      if (farmer.stateT > FARMER.distractedTime) {
        farmer.state = 'patrol';
        farmer.stateT = 0;
      }
    } else {
      // Patrol: walk the waypoints, but a corn decoy within smell range wins.
      const decoy = nearestDecoy(FARMER.decoySmellRange);
      if (decoy !== null) {
        const arrived = moveToward(farmer, decoy.x, decoy.y, FARMER.patrolSpeed * speedMul, dt);
        if (arrived) {
          decoy.active = false;
          farmer.state = 'distracted';
          farmer.stateT = 0;
          state.cornEaten += 1;
        }
      } else {
        const wp = def.patrol[farmer.patrolIdx];
        const arrived = moveToward(farmer, wp.x, wp.y, FARMER.patrolSpeed * speedMul, dt);
        if (arrived) farmer.patrolIdx = (farmer.patrolIdx + 1) % def.patrol.length;
      }
    }
    resolveWalls(farmer, FARMER.radius);
  }

  function hurt(sourceX, sourceY, events) {
    if (player.invuln > 0) return events;
    state.lives -= 1;
    player.invuln = PLAYER.invulnerable;
    const dx = player.x - sourceX;
    const dy = player.y - sourceY;
    const d = Math.sqrt(dx * dx + dy * dy) || 1;
    player.x += (dx / d) * 46;
    player.y += (dy / d) * 46;
    resolveWalls(player, PLAYER.radius);
    events.value |= EVENT_HIT;
    if (state.lives <= 0) events.value |= EVENT_CAUGHT;
    return events;
  }

  /**
   * One fixed step. `move` is the normalized move direction, `wantDash` asks
   * for a dash, `dropAt` is a logical point for a corn decoy (or null).
   * With `harmless` set (the title screen's backdrop) the farmer patrols and
   * knives slide, but nothing touches the player and nothing scores.
   */
  function step(dt, move, wantDash, dropAt, harmless) {
    const events = { value: 0 };
    state.elapsed += dt;
    state.stageTime += dt;

    // Dash: a short burst of speed that is loud enough for the farmer to hear.
    if (player.dashCd > 0) player.dashCd -= dt;
    if (player.dashT > 0) player.dashT -= dt;
    let dashing = false;
    if (wantDash && player.dashCd <= 0 && player.dashT <= 0 && !harmless) {
      player.dashT = PLAYER.dashTime;
      player.dashCd = PLAYER.dashCooldown;
      dashing = true;
      events.value |= EVENT_DASH;
    }
    const speed = player.dashT > 0 ? PLAYER.dashSpeed : PLAYER.speed;
    const prevX = player.x;
    const prevY = player.y;
    player.x += move.x * speed * dt;
    player.y += move.y * speed * dt;
    if (move.x !== 0 || move.y !== 0) player.facing = Math.atan2(move.y, move.x);
    resolveWalls(player, PLAYER.radius);
    state.distance += Math.sqrt((player.x - prevX) ** 2 + (player.y - prevY) ** 2) / 50;

    if (player.invuln > 0) player.invuln -= dt;

    // Hiding: inside a haystack (or sack) the farmer cannot see the turkey.
    player.hidden = false;
    for (const hay of state.stage.hays) {
      if (dist2(player.x, player.y, hay.x, hay.y) < HIDE_RADIUS * HIDE_RADIUS) {
        player.hidden = true;
        break;
      }
    }

    // Toss a corn decoy at the clicked spot, if one is left and it is in reach.
    if (dropAt !== null && !harmless && player.decoys > 0) {
      const inReach = dist2(player.x, player.y, dropAt.x, dropAt.y) < 320 * 320;
      let insideWall = false;
      for (const wall of state.stage.walls) {
        if (dropAt.x > wall.x && dropAt.x < wall.x + wall.w && dropAt.y > wall.y && dropAt.y < wall.y + wall.h) {
          insideWall = true;
          break;
        }
      }
      if (inReach && !insideWall) {
        for (const decoy of decoys) {
          if (!decoy.active) {
            decoy.active = true;
            decoy.x = clamp(dropAt.x, 30, FIELD.width - 30);
            decoy.y = clamp(dropAt.y, 30, FIELD.height - 30);
            player.decoys -= 1;
            events.value |= EVENT_DECOY;
            break;
          }
        }
      }
    }

    // A fresh dash makes noise: a nearby farmer comes to investigate.
    if (dashing) {
      const d2 = dist2(farmer.x, farmer.y, player.x, player.y);
      if (d2 < PLAYER.dashNoise * PLAYER.dashNoise && farmer.state !== 'chase') {
        farmer.state = 'search';
        farmer.stateT = 0;
        farmer.targetX = player.x;
        farmer.targetY = player.y;
      }
    }

    // Carving knives slide along their patrol lines.
    const def = state.stage;
    for (let i = 0; i < def.knives.length; i += 1) {
      const path = def.knives[i];
      const k = knives[i];
      k.clock += dt * path.speed * 2 * Math.PI;
      const t = 0.5 + 0.5 * Math.sin(k.clock);
      k.x = path.x1 + (path.x2 - path.x1) * t;
      k.y = path.y1 + (path.y2 - path.y1) * t;
    }

    updateFarmer(dt, events);

    if (!harmless) {
      // Alarm climbs while the farmer chases, falls while he calms down.
      if (farmer.state === 'chase') state.alarm = Math.min(ALARM.max, state.alarm + ALARM.rise * dt);
      else state.alarm = Math.max(0, state.alarm - ALARM.fall * dt);

      // Corn and the golden feather.
      for (const corn of corns) {
        if (corn.active && dist2(player.x, player.y, corn.x, corn.y) < 28 * 28) {
          corn.active = false;
          state.score += CORN_POINTS;
          events.value |= EVENT_CORN;
        }
      }
      if (feather.active && dist2(player.x, player.y, feather.x, feather.y) < 30 * 30) {
        feather.active = false;
        state.score += FEATHER_POINTS;
        events.value |= EVENT_FEATHER;
      }

      // The farmer catches the turkey.
      if (player.invuln <= 0 && !player.hidden &&
          dist2(player.x, player.y, farmer.x, farmer.y) < (PLAYER.radius + FARMER.radius - 6) ** 2) {
        hurt(farmer.x, farmer.y, events);
      }
      // Ovens burn on touch.
      if (player.invuln <= 0) {
        for (const oven of def.ovens) {
          if (circleHitsRect(player.x, player.y, PLAYER.radius - 2, oven)) {
            hurt(player.x, player.y - 60, events);
            break;
          }
        }
      }
      // Carving knives cut on touch.
      if (player.invuln <= 0) {
        for (const knife of knives) {
          if (!knife.active) continue;
          if (dist2(player.x, player.y, knife.x, knife.y) < (KNIFE_RADIUS + PLAYER.radius - 8) ** 2) {
            hurt(knife.x, knife.y, events);
            break;
          }
        }
      }

      if (events.value & EVENT_CAUGHT) return events.value;

      // The exit gate: stage clear, or freedom on the last stage.
      const exit = def.exit;
      if (circleHitsRect(player.x, player.y, PLAYER.radius, exit)) {
        state.score += STAGE_BONUS;
        state.stageClears += 1;
        if (state.stageIndex >= STAGES.length - 1) {
          state.score += Math.max(0, Math.round((120 - state.elapsed) * 5));
          events.value |= EVENT_ESCAPED;
          return events.value;
        }
        loadStage(state.stageIndex + 1);
        events.value |= EVENT_STAGE;
      }
    }
    return events.value;
  }

  reset();
  return { state, reset, step, loadStage };
}
