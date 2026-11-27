// All drawing on one 2D canvas, in the logical 1280 x 720 field.
// Everything is drawn from shapes: the turkey, the farmer and his vision cone,
// the farmyard, the barn, the kitchen, the HUD and every screen. No images.
import { FARMER, FIELD, HIDE_RADIUS, KNIFE_RADIUS, PLAYER } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_CAUGHT = 'caught';
export const SCREEN_ESCAPED = 'escaped';

function hash2(x, y) {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = (h ^ (h >> 13)) | 0;
  h = Math.imul(h, 1274126177);
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function resize() {
    const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
    canvas.width = Math.round(FIELD.width * scale);
    canvas.height = Math.round(FIELD.height * scale);
    canvas.style.width = `${canvas.width}px`;
    canvas.style.height = `${canvas.height}px`;
  }

  function drawFloor(stage) {
    const tile = 80;
    for (let ty = 0; ty < FIELD.height / tile; ty += 1) {
      for (let tx = 0; tx < FIELD.width / tile; tx += 1) {
        ctx.fillStyle = (tx + ty) % 2 === 0 ? stage.floor : stage.floorAlt;
        ctx.fillRect(tx * tile, ty * tile, tile, tile);
      }
    }
    // Stage flavour: grass tufts in the yard, planks in the barn, tiles in the kitchen.
    if (stage.name === 'THE FARMYARD') {
      ctx.strokeStyle = 'rgba(60,90,30,0.55)';
      ctx.lineWidth = 2;
      for (let ty = 0; ty < 9; ty += 1) {
        for (let tx = 0; tx < 16; tx += 1) {
          if (hash2(tx, ty) < 0.4) continue;
          const x = tx * 80 + 14 + hash2(tx, ty * 3) * 50;
          const y = ty * 80 + 14 + hash2(tx * 5, ty) * 50;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x - 4, y - 9);
          ctx.moveTo(x + 3, y);
          ctx.lineTo(x + 5, y - 10);
          ctx.stroke();
        }
      }
      // Autumn leaves scattered on the grass.
      for (let i = 0; i < 26; i += 1) {
        const x = hash2(i, 11) * FIELD.width;
        const y = hash2(i, 23) * FIELD.height;
        ctx.fillStyle = ['#c96a2b', '#d99a2b', '#a83c2a'][i % 3];
        ctx.beginPath();
        ctx.ellipse(x, y, 7, 4, hash2(i, 7) * 3, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (stage.name === 'THE BARN') {
      ctx.strokeStyle = 'rgba(40,26,12,0.5)';
      ctx.lineWidth = 2;
      for (let y = 40; y < FIELD.height; y += 80) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(FIELD.width, y);
        ctx.stroke();
      }
    } else {
      ctx.strokeStyle = 'rgba(90,80,66,0.45)';
      ctx.lineWidth = 1;
      for (let x = 0; x <= FIELD.width; x += 80) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, FIELD.height); ctx.stroke();
      }
      for (let y = 0; y <= FIELD.height; y += 80) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(FIELD.width, y); ctx.stroke();
      }
    }
  }

  function drawWalls(stage) {
    ctx.fillStyle = stage.wallColor;
    for (const wall of stage.walls) {
      ctx.fillRect(wall.x, wall.y, wall.w, wall.h);
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      ctx.fillRect(wall.x, wall.y, wall.w, 4);
      ctx.fillStyle = stage.wallColor;
    }
  }

  function drawExit(stage) {
    const exit = stage.exit;
    const glow = 0.5 + 0.5 * Math.sin(performance.now() / 280);
    ctx.fillStyle = `rgba(120,220,120,${0.25 + glow * 0.2})`;
    ctx.fillRect(exit.x - 8, exit.y - 6, exit.w + 16, exit.h + 14);
    ctx.fillStyle = '#2f7d32';
    ctx.fillRect(exit.x, exit.y, exit.w, exit.h);
    ctx.fillStyle = '#e8f5e9';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('EXIT', exit.x + exit.w / 2, exit.y + exit.h / 2 + 1);
    ctx.fillStyle = '#1b3a1c';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(stage.exitLabel, exit.x + exit.w / 2, exit.y + exit.h + 18);
  }

  function drawHay(hay, isHideout) {
    ctx.fillStyle = '#d9a441';
    ctx.beginPath();
    ctx.arc(hay.x, hay.y, HIDE_RADIUS - 6, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#c08a2e';
    ctx.beginPath();
    ctx.arc(hay.x, hay.y, HIDE_RADIUS - 16, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = '#8a6420';
    ctx.lineWidth = 2;
    for (let i = -2; i <= 2; i += 1) {
      ctx.beginPath();
      ctx.moveTo(hay.x + i * 14, hay.y - 6);
      ctx.lineTo(hay.x + i * 14, hay.y - 30 - Math.abs(i) * -4);
      ctx.stroke();
    }
    if (isHideout) {
      ctx.fillStyle = '#1b3a1c';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('HIDE HERE', hay.x, hay.y - HIDE_RADIUS - 6);
    }
  }

  function drawOven(oven) {
    const flicker = 0.6 + 0.4 * Math.sin(performance.now() / 120 + oven.x);
    ctx.fillStyle = '#4a4a4a';
    ctx.fillRect(oven.x, oven.y, oven.w, oven.h);
    ctx.fillStyle = `rgba(255,${Math.round(90 + flicker * 90)},20,0.85)`;
    ctx.fillRect(oven.x + 14, oven.y + 14, oven.w - 28, oven.h - 28);
    ctx.fillStyle = '#2b2b2b';
    ctx.fillRect(oven.x + oven.w / 2 - 30, oven.y + oven.h - 18, 60, 10);
    ctx.fillStyle = '#ffd54f';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('OVEN — HOT!', oven.x + oven.w / 2, oven.y + oven.h + 16);
  }

  function drawKnife(knife, path) {
    const angle = Math.atan2(path.y2 - path.y1, path.x2 - path.x1);
    ctx.save();
    ctx.translate(knife.x, knife.y);
    ctx.rotate(angle);
    // Steel blade with a dark handle, sliding along its line.
    ctx.fillStyle = '#c9ced6';
    ctx.beginPath();
    ctx.moveTo(-KNIFE_RADIUS, -7);
    ctx.lineTo(KNIFE_RADIUS - 10, -7);
    ctx.lineTo(KNIFE_RADIUS, 0);
    ctx.lineTo(KNIFE_RADIUS - 10, 7);
    ctx.lineTo(-KNIFE_RADIUS, 7);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#5d4037';
    ctx.fillRect(-KNIFE_RADIUS - 14, -6, 16, 12);
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.moveTo(path.x1, path.y1);
    ctx.lineTo(path.x2, path.y2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function drawCorn(corn) {
    const bob = Math.sin(performance.now() / 300 + corn.x) * 2;
    ctx.fillStyle = '#f7c948';
    ctx.beginPath();
    ctx.ellipse(corn.x, corn.y + bob, 11, 15, 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#c8901a';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(corn.x - 5, corn.y - 8 + bob);
    ctx.lineTo(corn.x + 5, corn.y + 8 + bob);
    ctx.stroke();
    ctx.fillStyle = '#4e9a3d';
    ctx.beginPath();
    ctx.ellipse(corn.x - 8, corn.y + 10 + bob, 6, 4, -0.7, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawFeather(feather) {
    const glow = 0.5 + 0.5 * Math.sin(performance.now() / 240);
    ctx.fillStyle = `rgba(255,215,0,${0.25 + glow * 0.25})`;
    ctx.beginPath();
    ctx.arc(feather.x, feather.y, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd700';
    ctx.beginPath();
    ctx.ellipse(feather.x, feather.y, 7, 16, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#b8860b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(feather.x, feather.y - 16);
    ctx.lineTo(feather.x + 6, feather.y + 16);
    ctx.stroke();
  }

  function drawTurkey(x, y, facing, walkPhase, invuln, hidden, scale) {
    if (invuln > 0 && Math.floor(performance.now() / 90) % 2 === 0) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(facing + Math.PI / 2);
    ctx.scale(scale || 1, scale || 1);
    const legSwing = Math.sin(walkPhase) * 5;
    // Tail fan behind the body.
    ctx.fillStyle = '#6d3f1d';
    for (let i = -2; i <= 2; i += 1) {
      ctx.save();
      ctx.rotate(i * 0.38);
      ctx.beginPath();
      ctx.ellipse(0, 26, 7, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#a0662c';
    ctx.beginPath();
    ctx.ellipse(0, 16, 9, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    // Legs.
    ctx.strokeStyle = '#e07b39';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-6, 12);
    ctx.lineTo(-6 + legSwing, 24);
    ctx.moveTo(6, 12);
    ctx.lineTo(6 - legSwing, 24);
    ctx.stroke();
    // Body.
    ctx.fillStyle = '#8b5a2b';
    ctx.beginPath();
    ctx.ellipse(0, 0, 17, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#a9743c';
    ctx.beginPath();
    ctx.ellipse(0, 4, 11, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    // Wing.
    ctx.fillStyle = '#6d3f1d';
    ctx.beginPath();
    ctx.ellipse(-13, 2, 6, 12, 0.5, 0, Math.PI * 2);
    ctx.fill();
    // Head, beak and wattle at the front.
    ctx.fillStyle = '#c98a4b';
    ctx.beginPath();
    ctx.arc(0, -20, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e07b39';
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.lineTo(9, -19);
    ctx.lineTo(0, -15);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#c0392b';
    ctx.beginPath();
    ctx.ellipse(2, -12, 3, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1a1a1a';
    ctx.beginPath();
    ctx.arc(-3, -22, 1.8, 0, Math.PI * 2);
    ctx.arc(4, -22, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    if (hidden) {
      ctx.fillStyle = '#1b3a1c';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('HIDDEN', x, y - 34);
    }
  }

  function drawFarmer(farmer) {
    const chasing = farmer.state === 'chase';
    // Vision cone, drawn under everything.
    ctx.save();
    ctx.translate(farmer.x, farmer.y);
    ctx.rotate(farmer.facing);
    ctx.fillStyle = chasing ? 'rgba(255,60,40,0.20)' : 'rgba(255,220,80,0.12)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, FARMER.sightRange, -FARMER.sightHalfAngle, FARMER.sightHalfAngle);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    // Body: blue overalls, red shirt.
    ctx.fillStyle = '#3a5a8c';
    ctx.beginPath();
    ctx.arc(farmer.x, farmer.y, FARMER.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#b03a2e';
    ctx.beginPath();
    ctx.arc(farmer.x, farmer.y - 6, 12, 0, Math.PI * 2);
    ctx.fill();
    // Head and straw hat.
    ctx.fillStyle = '#e8b98a';
    ctx.beginPath();
    ctx.arc(farmer.x, farmer.y - 14, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d9b45b';
    ctx.beginPath();
    ctx.ellipse(farmer.x, farmer.y - 18, 16, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(farmer.x, farmer.y - 20, 8, Math.PI, 0);
    ctx.fill();
    // Eyes look where he faces.
    const ex = Math.cos(farmer.facing) * 3;
    const ey = Math.sin(farmer.facing) * 3;
    ctx.fillStyle = '#1a1a1a';
    ctx.beginPath();
    ctx.arc(farmer.x - 4 + ex, farmer.y - 15 + ey, 1.6, 0, Math.PI * 2);
    ctx.arc(farmer.x + 4 + ex, farmer.y - 15 + ey, 1.6, 0, Math.PI * 2);
    ctx.fill();
    // State icon: ! when chasing, ? when searching, z when distracted.
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    if (chasing) {
      ctx.fillStyle = '#ff3b28';
      ctx.fillText('!', farmer.x, farmer.y - 40);
    } else if (farmer.state === 'search') {
      ctx.fillStyle = '#ffcc00';
      ctx.fillText('?', farmer.x, farmer.y - 40);
    } else if (farmer.state === 'distracted') {
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.fillText('nom nom', farmer.x, farmer.y - 40);
    }
  }

  function drawHud(worldState, best) {
    ctx.fillStyle = 'rgba(20,16,10,0.72)';
    ctx.fillRect(0, 0, FIELD.width, 46);
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffe9b0';
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.fillText(`SCORE ${worldState.score}`, 16, 24);
    ctx.fillText(`DIST ${Math.floor(worldState.distance)}m`, 190, 24);
    // Lives as hearts.
    ctx.fillStyle = '#ff5a5a';
    ctx.font = '20px system-ui, sans-serif';
    let hearts = '';
    for (let i = 0; i < worldState.lives; i += 1) hearts += '♥';
    ctx.fillText(hearts || '—', 330, 24);
    // Stage.
    ctx.fillStyle = '#ffe9b0';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${worldState.stage.name}  ·  ${worldState.stageIndex + 1}/3`, 640, 24);
    // Alarm meter.
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffe9b0';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText('ALARM', 830, 24);
    ctx.fillStyle = '#3a2c20';
    ctx.fillRect(900, 15, 110, 16);
    ctx.fillStyle = worldState.alarm > 70 ? '#ff3b28' : '#ffb020';
    ctx.fillRect(900, 15, Math.round(110 * worldState.alarm / 100), 16);
    // Decoys and dash.
    ctx.fillStyle = '#ffe9b0';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText(`CORN ×${worldState.player.decoys}  (click to toss)`, 1030, 24);
    ctx.textAlign = 'right';
    ctx.fillText(`BEST ${best}`, FIELD.width - 16, 24);
    ctx.textAlign = 'left';
    // Dash cooldown bar under the HUD.
    const cd = worldState.player.dashCd > 0 ? 1 - worldState.player.dashCd / 1.15 : 1;
    ctx.fillStyle = 'rgba(20,16,10,0.6)';
    ctx.fillRect(16, 52, 130, 8);
    ctx.fillStyle = cd >= 1 ? '#7ddc7d' : '#c9a86a';
    ctx.fillRect(16, 52, Math.round(130 * cd), 8);
    ctx.fillStyle = '#ffe9b0';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText('DASH [SPACE]', 152, 56);
    if (worldState.farmer.state === 'chase') {
      ctx.fillStyle = '#ff3b28';
      ctx.font = 'bold 26px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('SPOTTED! RUN!', FIELD.width / 2, 92);
      ctx.textAlign = 'left';
    }
  }

  function drawBackdropTitle(worldState, best) {
    drawWorld(worldState, true, best);
    ctx.fillStyle = 'rgba(20,12,6,0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffcf5c';
    ctx.font = 'bold 74px system-ui, sans-serif';
    ctx.fillText('GOBBLE OR GONE', FIELD.width / 2, 150);
    ctx.fillStyle = '#fff3d6';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText('The Thanksgiving Great Escape', FIELD.width / 2, 196);
    drawTurkey(FIELD.width / 2, 300, -Math.PI / 2, 0, 0, false, 2.1);
    ctx.fillStyle = '#ffe9b0';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText('You are the turkey. The farmer wants you for dinner.', FIELD.width / 2, 420);
    ctx.fillText('Sneak through the farmyard, the barn and the kitchen — then run out the back door.', FIELD.width / 2, 450);
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.fillText('WASD / ARROWS move   ·   SPACE dash (loud!)   ·   CLICK toss corn to lure the farmer', FIELD.width / 2, 500);
    ctx.fillText('Hide in the haystacks   ·   Grab corn +50   ·   Golden feather +150   ·   3 lives', FIELD.width / 2, 530);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px system-ui, sans-serif';
    const blink = Math.floor(performance.now() / 500) % 2 === 0;
    if (blink) ctx.fillText('PRESS SPACE OR CLICK TO START', FIELD.width / 2, 590);
    if (best > 0) {
      ctx.fillStyle = '#ffcf5c';
      ctx.font = 'bold 17px system-ui, sans-serif';
      ctx.fillText(`BEST SCORE ${best}`, FIELD.width / 2, 630);
    }
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(20,12,6,0.65)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff3d6';
    ctx.font = 'bold 56px system-ui, sans-serif';
    ctx.fillText('PAUSED', FIELD.width / 2, 320);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText('Press P or SPACE to keep running', FIELD.width / 2, 370);
  }

  function drawEnd(worldState, best, escaped) {
    drawWorld(worldState, false, best);
    ctx.fillStyle = escaped ? 'rgba(20,40,16,0.72)' : 'rgba(40,10,8,0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    if (escaped) {
      ctx.fillStyle = '#ffd700';
      ctx.font = 'bold 72px system-ui, sans-serif';
      ctx.fillText('ESCAPED!', FIELD.width / 2, 190);
      ctx.fillStyle = '#fff3d6';
      ctx.font = '24px system-ui, sans-serif';
      ctx.fillText('Past the farmyard, the barn AND the kitchen —', FIELD.width / 2, 250);
      ctx.fillText('no Thanksgiving dinner tonight. Gobble gobble!', FIELD.width / 2, 284);
      drawTurkey(FIELD.width / 2, 380, -Math.PI / 2, 0, 0, false, 1.8);
    } else {
      ctx.fillStyle = '#ff5a4a';
      ctx.font = 'bold 72px system-ui, sans-serif';
      ctx.fillText('CAUGHT!', FIELD.width / 2, 190);
      ctx.fillStyle = '#fff3d6';
      ctx.font = '24px system-ui, sans-serif';
      ctx.fillText('The farmer got you. Thanksgiving dinner is served…', FIELD.width / 2, 250);
      ctx.fillText('almost. The turkey always runs again.', FIELD.width / 2, 284);
      drawTurkey(FIELD.width / 2, 380, -Math.PI / 2, 0, 0, false, 1.8);
    }
    ctx.fillStyle = '#ffe9b0';
    ctx.font = 'bold 22px system-ui, sans-serif';
    const mins = Math.floor(worldState.elapsed / 60);
    const secs = Math.floor(worldState.elapsed % 60);
    ctx.fillText(
      `SCORE ${worldState.score}   ·   DISTANCE ${Math.floor(worldState.distance)}m   ·   TIME ${mins}:${String(secs).padStart(2, '0')}`,
      FIELD.width / 2, 490,
    );
    ctx.fillText(
      `STAGES CLEARED ${worldState.stageClears}/3   ·   CORN EATEN BY FARMER ${worldState.cornEaten}   ·   BEST ${best}`,
      FIELD.width / 2, 524,
    );
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px system-ui, sans-serif';
    const blink = Math.floor(performance.now() / 500) % 2 === 0;
    if (blink) ctx.fillText('PRESS SPACE OR CLICK TO RUN AGAIN', FIELD.width / 2, 590);
  }

  function drawWorld(worldState, titleBackdrop, best) {
    const stage = worldState.stage;
    drawFloor(stage);
    for (const hay of stage.hays) drawHay(hay, false);
    for (const oven of stage.ovens) drawOven(oven);
    for (let i = 0; i < stage.knives.length; i += 1) {
      if (worldState.knives[i].active) drawKnife(worldState.knives[i], stage.knives[i]);
    }
    for (const corn of worldState.corns) if (corn.active) drawCorn(corn);
    if (worldState.feather.active) drawFeather(worldState.feather);
    for (const decoy of worldState.decoys) {
      if (!decoy.active) continue;
      ctx.fillStyle = '#f7c948';
      ctx.beginPath();
      ctx.arc(decoy.x, decoy.y, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(247,201,72,0.5)';
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.arc(decoy.x, decoy.y, 24, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    drawWalls(stage);
    drawFarmer(worldState.farmer);
    const walkPhase = worldState.elapsed * 10;
    drawTurkey(
      worldState.player.x, worldState.player.y, worldState.player.facing,
      walkPhase, worldState.player.invuln, worldState.player.hidden, 1,
    );
    if (!titleBackdrop) drawHud(worldState, best);
    // The exit gate sits at the top edge, under the HUD bar's strip: paint it
    // last so its EXIT sign stays readable instead of half-hidden.
    drawExit(stage);
  }

  function draw(worldState, screen, best) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    ctx.save();
    ctx.scale(scale, scale);
    if (screen === SCREEN_TITLE) drawBackdropTitle(worldState, best);
    else if (screen === SCREEN_PAUSED) {
      drawWorld(worldState, false, best);
      drawPaused();
    } else if (screen === SCREEN_CAUGHT) drawEnd(worldState, best, false);
    else if (screen === SCREEN_ESCAPED) drawEnd(worldState, best, true);
    else drawWorld(worldState, false, best);
    ctx.restore();
  }

  return { draw, resize };
}
