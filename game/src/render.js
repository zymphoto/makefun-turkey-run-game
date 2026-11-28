// The renderer: everything on screen is drawn in code — the turkey, the farmer,
// the farmyard, the HUD and the screens. No images are loaded, so the game
// works offline from its own files. The canvas is 960x540 logical pixels and
// is scaled to fit the window.
import { GOAL_M, GROUND_Y, PLAYER_X, PX_PER_M, VIEW } from './config.js';
import { KIND_BALE, KIND_BRANCH, KIND_CORN, KIND_FENCE, KIND_FEATHER, KIND_KNIFE, KIND_OVEN } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function mixColor(c1, c2, t) {
  return [
    Math.round(lerp(c1[0], c2[0], t)),
    Math.round(lerp(c1[1], c2[1], t)),
    Math.round(lerp(c1[2], c2[2], t)),
  ];
}

function rgb(c, alpha = 1) {
  return `rgba(${c[0]},${c[1]},${c[2]},${alpha})`;
}

/** Sky palettes as the run goes on: dawn, morning, noon, golden hour, dusk.
 * Five stops so the mid-run sky stays blue instead of mixing to grey. */
const SKIES = [
  { top: [255, 183, 120], bottom: [255, 226, 178], sun: [255, 214, 130] },
  { top: [140, 200, 240], bottom: [220, 240, 250], sun: [255, 240, 170] },
  { top: [110, 190, 245], bottom: [205, 235, 250], sun: [255, 244, 180] },
  { top: [255, 170, 110], bottom: [255, 214, 150], sun: [255, 190, 90] },
  { top: [88, 80, 140], bottom: [255, 170, 130], sun: [255, 150, 110] },
];

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = VIEW.width * dpr;
    canvas.height = VIEW.height * dpr;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize);

  function sky(progress) {
    const stops = SKIES.length - 1;
    const f = Math.min(stops - 0.001, progress * stops);
    const i = Math.floor(f);
    const t = f - i;
    const top = mixColor(SKIES[i].top, SKIES[i + 1].top, t);
    const bottom = mixColor(SKIES[i].bottom, SKIES[i + 1].bottom, t);
    const sunC = mixColor(SKIES[i].sun, SKIES[i + 1].sun, t);
    const grad = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    grad.addColorStop(0, rgb(top));
    grad.addColorStop(1, rgb(bottom));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW.width, GROUND_Y + 2);
    // Sun, sinking as the run goes on.
    const sunX = VIEW.width - 140;
    const sunY = 70 + progress * 130;
    ctx.fillStyle = rgb(sunC);
    ctx.beginPath();
    ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = rgb(sunC, 0.25);
    ctx.beginPath();
    ctx.arc(sunX, sunY, 52, 0, Math.PI * 2);
    ctx.fill();
  }

  function clouds(distancePx) {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    const spots = [
      [120, 70, 1], [420, 46, 0.7], [700, 96, 1.2], [880, 60, 0.8],
    ];
    for (const [x, y, s] of spots) {
      const cx = ((x - distancePx * 0.05) % (VIEW.width + 240) + VIEW.width + 240) % (VIEW.width + 240) - 120;
      ctx.beginPath();
      ctx.ellipse(cx, y, 52 * s, 16 * s, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 30 * s, y + 6, 38 * s, 13 * s, 0, 0, Math.PI * 2);
      ctx.ellipse(cx - 32 * s, y + 7, 34 * s, 12 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function distantFarm(distancePx, progress) {
    // Rolling hills.
    ctx.fillStyle = '#8fae6d';
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y - 60);
    for (let x = 0; x <= VIEW.width; x += 60) {
      ctx.lineTo(x, GROUND_Y - 60 + Math.sin((x + distancePx * 0.3) * 0.008) * 18);
    }
    ctx.lineTo(VIEW.width, GROUND_Y);
    ctx.lineTo(0, GROUND_Y);
    ctx.closePath();
    ctx.fill();
    // The barn the turkey is running from, and a windmill, drifting by.
    const barnX = 820 - ((distancePx * 0.3) % 1400);
    if (barnX > -220 && barnX < VIEW.width + 40) {
      ctx.fillStyle = '#a63d2f';
      ctx.fillRect(barnX, GROUND_Y - 150, 170, 92);
      ctx.fillStyle = '#7c2b20';
      ctx.beginPath();
      ctx.moveTo(barnX - 12, GROUND_Y - 150);
      ctx.lineTo(barnX + 85, GROUND_Y - 198);
      ctx.lineTo(barnX + 182, GROUND_Y - 150);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f5e9c9';
      ctx.fillRect(barnX + 62, GROUND_Y - 108, 46, 50);
      ctx.strokeStyle = '#7c2b20';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(barnX + 62, GROUND_Y - 83);
      ctx.lineTo(barnX + 108, GROUND_Y - 83);
      ctx.moveTo(barnX + 85, GROUND_Y - 108);
      ctx.lineTo(barnX + 85, GROUND_Y - 58);
      ctx.stroke();
    }
    const millX = 300 - ((distancePx * 0.3 + 700) % 1400);
    if (millX > -120 && millX < VIEW.width + 40) {
      ctx.fillStyle = '#d9c9a8';
      ctx.fillRect(millX, GROUND_Y - 130, 34, 74);
      ctx.strokeStyle = '#8a6d3b';
      ctx.lineWidth = 5;
      const cx = millX + 17;
      const cy = GROUND_Y - 140;
      for (let i = 0; i < 4; i += 1) {
        const a = (i * Math.PI) / 2 + distancePx * 0.0004;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a) * 46, cy + Math.sin(a) * 46);
        ctx.stroke();
      }
    }
    // Forest gate ahead: the trees grow closer as progress nears 1.
    if (progress > 0.86) {
      const gateX = PLAYER_X + (GOAL_M * PX_PER_M - distancePx);
      if (gateX < VIEW.width + 200) {
        drawForestGate(gateX);
      }
    }
  }

  function drawForestGate(x) {
    // Two pines and an arch of branches: freedom.
    for (const [tx, s] of [[x - 70, 1.15], [x + 70, 1.3]]) {
      ctx.fillStyle = '#1e6b34';
      ctx.beginPath();
      ctx.moveTo(tx, GROUND_Y - 210 * s);
      ctx.lineTo(tx - 52 * s, GROUND_Y - 90 * s);
      ctx.lineTo(tx + 52 * s, GROUND_Y - 90 * s);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(tx, GROUND_Y - 250 * s);
      ctx.lineTo(tx - 40 * s, GROUND_Y - 150 * s);
      ctx.lineTo(tx + 40 * s, GROUND_Y - 150 * s);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#6b4a2f';
      ctx.fillRect(tx - 8 * s, GROUND_Y - 90 * s, 16 * s, 34);
    }
    ctx.fillStyle = '#2c7a3f';
    ctx.beginPath();
    ctx.ellipse(x, GROUND_Y - 168, 92, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f5e9c9';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('FREEDOM FOREST', x, GROUND_Y - 176);
  }

  function fenceLine(distancePx) {
    ctx.strokeStyle = '#8a6d3b';
    ctx.lineWidth = 4;
    const offset = distancePx * 0.7 % 90;
    for (let x = -offset; x < VIEW.width + 90; x += 90) {
      ctx.beginPath();
      ctx.moveTo(x, GROUND_Y - 44);
      ctx.lineTo(x, GROUND_Y);
      ctx.stroke();
    }
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y - 34);
    ctx.lineTo(VIEW.width, GROUND_Y - 34);
    ctx.moveTo(0, GROUND_Y - 16);
    ctx.lineTo(VIEW.width, GROUND_Y - 16);
    ctx.stroke();
  }

  function ground(distancePx) {
    ctx.fillStyle = '#c9a06a';
    ctx.fillRect(0, GROUND_Y, VIEW.width, VIEW.height - GROUND_Y);
    ctx.fillStyle = '#b98d55';
    ctx.fillRect(0, GROUND_Y, VIEW.width, 6);
    // Grass tufts scrolling with the ground.
    ctx.strokeStyle = '#5d8a3c';
    ctx.lineWidth = 2;
    const offset = distancePx % 70;
    for (let x = -offset; x < VIEW.width + 70; x += 70) {
      ctx.beginPath();
      ctx.moveTo(x, GROUND_Y + 26);
      ctx.lineTo(x - 4, GROUND_Y + 12);
      ctx.moveTo(x + 6, GROUND_Y + 26);
      ctx.lineTo(x + 10, GROUND_Y + 14);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    const pebbleOffset = (distancePx * 1.0) % 130;
    for (let x = -pebbleOffset; x < VIEW.width + 130; x += 130) {
      ctx.beginPath();
      ctx.ellipse(x + 40, GROUND_Y + 62, 14, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawTurkey(x, feetY, phase, sliding, invulnerable, blink) {
    if (invulnerable > 0 && blink) return; // flicker while invulnerable
    ctx.save();
    ctx.translate(x, feetY);
    if (sliding) ctx.scale(1.2, 0.7);
    const legSwing = Math.sin(phase) * 10;
    // Legs.
    ctx.strokeStyle = '#e8912d';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-6, -14);
    ctx.lineTo(-6 + legSwing, 0);
    ctx.moveTo(8, -14);
    ctx.lineTo(8 - legSwing, 0);
    ctx.stroke();
    // Tail fan.
    ctx.fillStyle = '#7a4a21';
    for (let i = -2; i <= 2; i += 1) {
      ctx.save();
      ctx.rotate(i * 0.32);
      ctx.beginPath();
      ctx.ellipse(-26, -34, 9, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#a06a2e';
    for (let i = -2; i <= 2; i += 1) {
      ctx.save();
      ctx.rotate(i * 0.32);
      ctx.beginPath();
      ctx.ellipse(-26, -34, 5, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // Body.
    ctx.fillStyle = '#8b5a2b';
    ctx.beginPath();
    ctx.ellipse(0, -26, 32, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#a06a2e';
    ctx.beginPath();
    ctx.ellipse(2, -30, 24, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    // Wing.
    const flap = Math.sin(phase * 1.4) * 0.25;
    ctx.save();
    ctx.translate(-2, -28);
    ctx.rotate(-0.5 + flap);
    ctx.fillStyle = '#6b4423';
    ctx.beginPath();
    ctx.ellipse(-8, 0, 18, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Neck and head.
    ctx.fillStyle = '#8b5a2b';
    ctx.beginPath();
    ctx.ellipse(24, -48, 9, 16, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8dcc8';
    ctx.beginPath();
    ctx.arc(28, -62, 12, 0, Math.PI * 2);
    ctx.fill();
    // Beak.
    ctx.fillStyle = '#e8912d';
    ctx.beginPath();
    ctx.moveTo(38, -64);
    ctx.lineTo(50, -60);
    ctx.lineTo(38, -56);
    ctx.closePath();
    ctx.fill();
    // Wattle.
    ctx.fillStyle = '#d43d2a';
    ctx.beginPath();
    ctx.ellipse(36, -52, 4, 7, 0.3, 0, Math.PI * 2);
    ctx.fill();
    // Eye.
    ctx.fillStyle = '#1a1a1a';
    ctx.beginPath();
    ctx.arc(30, -65, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawFarmer(x, feetY, phase) {
    if (x < -90) return;
    ctx.save();
    ctx.translate(x, feetY);
    const legSwing = Math.sin(phase) * 12;
    // Legs.
    ctx.strokeStyle = '#3b4a6b';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-8, -34);
    ctx.lineTo(-8 + legSwing, 0);
    ctx.moveTo(8, -34);
    ctx.lineTo(8 - legSwing, 0);
    ctx.stroke();
    // Overalls.
    ctx.fillStyle = '#3b5a8a';
    ctx.fillRect(-16, -78, 32, 46);
    ctx.fillStyle = '#c0392b';
    ctx.fillRect(-16, -78, 32, 12);
    // Shirt arms.
    ctx.strokeStyle = '#c0392b';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(-14, -72);
    ctx.lineTo(-26, -50 + legSwing * 0.4);
    ctx.moveTo(14, -72);
    ctx.lineTo(30, -58);
    ctx.stroke();
    // Pitchfork in the right hand.
    ctx.strokeStyle = '#8a6d3b';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(30, -58);
    ctx.lineTo(44, -108);
    ctx.stroke();
    ctx.strokeStyle = '#c0c0c0';
    ctx.lineWidth = 3;
    for (const dx of [-6, 0, 6]) {
      ctx.beginPath();
      ctx.moveTo(44 + dx, -108);
      ctx.lineTo(44 + dx, -122);
      ctx.stroke();
    }
    // Head + hat.
    ctx.fillStyle = '#e8b98a';
    ctx.beginPath();
    ctx.arc(0, -90, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8a6d3b';
    ctx.beginPath();
    ctx.ellipse(0, -100, 20, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-11, -116, 22, 16);
    // Angry eyes + moustache.
    ctx.fillStyle = '#1a1a1a';
    ctx.fillRect(2, -94, 5, 2);
    ctx.fillRect(9, -94, 5, 2);
    ctx.fillStyle = '#5b4636';
    ctx.fillRect(2, -84, 14, 3);
    ctx.restore();
  }

  function drawObstacle(ob, distancePx) {
    const x = ob.x;
    if (ob.kind === KIND_OVEN) {
      // Brick oven, fire glowing in its mouth, smoke from the chimney.
      ctx.fillStyle = '#9c4a2f';
      ctx.fillRect(x, GROUND_Y - 112, 84, 112);
      ctx.fillStyle = '#7c3a24';
      for (let r = 0; r < 4; r += 1) {
        ctx.fillRect(x, GROUND_Y - 112 + r * 28, 84, 2);
      }
      ctx.fillStyle = '#2b1a12';
      ctx.beginPath();
      ctx.arc(x + 42, GROUND_Y - 34, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff9d2e';
      ctx.beginPath();
      ctx.arc(x + 42, GROUND_Y - 30, 15 + Math.sin(ob.t * 9) * 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd23e';
      ctx.beginPath();
      ctx.arc(x + 42, GROUND_Y - 28, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#9c4a2f';
      ctx.fillRect(x + 56, GROUND_Y - 142, 16, 34);
      ctx.fillStyle = 'rgba(200,200,200,0.5)';
      ctx.beginPath();
      ctx.ellipse(x + 64, GROUND_Y - 158 - (ob.t * 20 % 40), 10, 7, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (ob.kind === KIND_FENCE) {
      ctx.strokeStyle = '#8a6d3b';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(x + 4, GROUND_Y - 54);
      ctx.lineTo(x + 4, GROUND_Y);
      ctx.moveTo(x + 66, GROUND_Y - 54);
      ctx.lineTo(x + 66, GROUND_Y);
      ctx.stroke();
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x, GROUND_Y - 44);
      ctx.lineTo(x + 70, GROUND_Y - 44);
      ctx.moveTo(x, GROUND_Y - 22);
      ctx.lineTo(x + 70, GROUND_Y - 22);
      ctx.stroke();
    } else if (ob.kind === KIND_BALE) {
      ctx.fillStyle = '#d9a441';
      ctx.beginPath();
      ctx.arc(x + 39, GROUND_Y - 33, 33, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#a67c2e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x + 39, GROUND_Y - 33, 24, 0, Math.PI * 2);
      ctx.arc(x + 39, GROUND_Y - 33, 14, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x + 6, GROUND_Y - 33);
      ctx.lineTo(x + 72, GROUND_Y - 33);
      ctx.stroke();
    } else if (ob.kind === KIND_BRANCH) {
      ctx.strokeStyle = '#5b4636';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(x - 6, ob.y + 4);
      ctx.lineTo(x + 96, ob.y + 4);
      ctx.stroke();
      ctx.fillStyle = '#4e7a2e';
      for (let i = 0; i < 5; i += 1) {
        ctx.beginPath();
        ctx.ellipse(x + 10 + i * 18, ob.y + 12, 12, 7, 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
      // Hanging carving knife — the branch is not the only danger.
      ctx.fillStyle = '#c0c0c0';
      ctx.beginPath();
      ctx.moveTo(x + 44, ob.y + 20);
      ctx.lineTo(x + 50, ob.y + 20);
      ctx.lineTo(x + 47, ob.y + 44);
      ctx.closePath();
      ctx.fill();
    } else if (ob.kind === KIND_KNIFE) {
      if (ob.state === 'telegraph') {
        // Warning shadow where it will land.
        ctx.fillStyle = 'rgba(214,48,49,0.35)';
        ctx.beginPath();
        ctx.ellipse(x + 13, GROUND_Y + 4, 26, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#d63031';
        ctx.font = 'bold 26px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('!', x + 13, GROUND_Y - 84 + Math.sin(ob.t * 12) * 4);
        ctx.strokeStyle = 'rgba(214,48,49,0.7)';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(x + 13, GROUND_Y - 140);
        ctx.lineTo(x + 13, GROUND_Y - 8);
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (ob.state === 'falling' || ob.state === 'stuck') {
        const y = ob.state === 'stuck' ? GROUND_Y - 64 : ob.y;
        ctx.save();
        ctx.translate(x + 13, y + 40);
        ctx.rotate(0.12);
        ctx.fillStyle = '#e8e8e8';
        ctx.beginPath();
        ctx.moveTo(-4, -40);
        ctx.lineTo(4, -40);
        ctx.lineTo(0, 18);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-1, -38, 2, 44);
        ctx.fillStyle = '#5b4636';
        ctx.fillRect(-6, 18, 12, 14);
        ctx.restore();
        if (ob.state === 'falling') {
          ctx.fillStyle = 'rgba(0,0,0,0.25)';
          ctx.beginPath();
          ctx.ellipse(x + 13, GROUND_Y + 4, 18, 5, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  function drawPickup(pk, time) {
    const bob = Math.sin(time * 3 + pk.x * 0.01) * 3;
    if (pk.kind === KIND_CORN) {
      ctx.save();
      ctx.translate(pk.x, pk.y + bob);
      ctx.rotate(-0.4);
      ctx.fillStyle = '#f1c40f';
      ctx.beginPath();
      ctx.ellipse(0, 0, 9, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#d4a017';
      for (let i = -1; i <= 1; i += 1) {
        ctx.fillRect(i * 5 - 1, -12, 2, 24);
      }
      ctx.fillStyle = '#4e7a2e';
      ctx.beginPath();
      ctx.moveTo(-8, 8);
      ctx.lineTo(-14, 22);
      ctx.lineTo(-2, 16);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else if (pk.kind === KIND_FEATHER) {
      ctx.save();
      ctx.translate(pk.x, pk.y + bob);
      ctx.rotate(Math.sin(time * 2) * 0.3);
      ctx.fillStyle = '#f39c12';
      ctx.beginPath();
      ctx.ellipse(0, 0, 7, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f7dc6f';
      ctx.beginPath();
      ctx.ellipse(0, -2, 3, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawParticles(state) {
    for (const pt of state.particles) {
      const alpha = Math.max(0, pt.life / pt.max);
      if (pt.kind === 'dust') {
        ctx.fillStyle = `rgba(201,160,106,${alpha * 0.7})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size * (1.6 - alpha * 0.6), 0, Math.PI * 2);
        ctx.fill();
      } else if (pt.kind === 'confetti') {
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.life * 4);
        ctx.fillStyle = pt.color;
        ctx.globalAlpha = alpha;
        ctx.fillRect(-pt.size / 2, -pt.size / 4, pt.size, pt.size / 2);
        ctx.restore();
        ctx.globalAlpha = 1;
      }
    }
    for (const leaf of state.leaves) {
      ctx.save();
      ctx.translate(leaf.x, leaf.y);
      ctx.rotate(leaf.x * 0.01);
      ctx.fillStyle = 'rgba(224,122,42,0.85)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 7 * leaf.s, 4 * leaf.s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawHud(state, best, muted) {
    const metres = Math.floor(state.distancePx / PX_PER_M);
    ctx.fillStyle = 'rgba(20,16,12,0.55)';
    ctx.fillRect(0, 0, VIEW.width, 46);
    // Hearts.
    for (let i = 0; i < 3; i += 1) {
      const x = 26 + i * 32;
      ctx.fillStyle = i < state.lives ? '#e74c3c' : 'rgba(255,255,255,0.25)';
      ctx.beginPath();
      ctx.arc(x - 6, 16, 7, 0, Math.PI * 2);
      ctx.arc(x + 6, 16, 7, 0, Math.PI * 2);
      ctx.moveTo(x - 12, 18);
      ctx.lineTo(x, 30);
      ctx.lineTo(x + 12, 18);
      ctx.fill();
    }
    // Score and best, left.
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`SCORE ${Math.floor(state.score)}`, 120, 29);
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.fillText(`BEST ${Math.max(best, Math.floor(state.score))}`, 120, 44);
    // Distance, right, with the progress bar underneath it.
    const progress = Math.min(1, state.distancePx / (GOAL_M * PX_PER_M));
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`${metres} m / ${GOAL_M} m`, VIEW.width - 12, 24);
    const barX = VIEW.width - 212;
    const barW = 180;
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.fillRect(barX, 32, barW, 9);
    ctx.fillStyle = '#2ecc71';
    ctx.fillRect(barX, 32, barW * progress, 9);
    // Little forest marker at the end of the bar.
    ctx.fillStyle = '#2c7a3f';
    ctx.beginPath();
    ctx.moveTo(barX + barW + 20, 26);
    ctx.lineTo(barX + barW + 12, 42);
    ctx.lineTo(barX + barW + 28, 42);
    ctx.closePath();
    ctx.fill();
    // Mute state, bottom-right corner, out of the way.
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.textAlign = 'right';
    ctx.fillText(muted ? 'MUTED (M)' : 'SOUND ON (M)', VIEW.width - 12, VIEW.height - 10);
  }

  function panel(title, lines, accent) {
    ctx.fillStyle = 'rgba(20,14,10,0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const w = 620;
    const h = 120 + lines.length * 30;
    const x = (VIEW.width - w) / 2;
    const y = (VIEW.height - h) / 2 - 10;
    ctx.fillStyle = 'rgba(255,248,235,0.97)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 18);
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(title, VIEW.width / 2, y + 62);
    ctx.fillStyle = '#3b2f23';
    ctx.font = '19px system-ui, sans-serif';
    lines.forEach((line, i) => {
      ctx.fillText(line, VIEW.width / 2, y + 102 + i * 30);
    });
  }

  function drawTitle(state, best) {
    // The world behind already shows the turkey running with the farmer
    // behind it; the title is just the overlay.
    ctx.fillStyle = 'rgba(20,14,10,0.45)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 84px system-ui, sans-serif';
    ctx.strokeStyle = 'rgba(60,30,10,0.9)';
    ctx.lineWidth = 8;
    ctx.strokeText('GOBBLE DASH', VIEW.width / 2, 150);
    ctx.fillText('GOBBLE DASH', VIEW.width / 2, 150);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText('The Great Turkey Escape', VIEW.width / 2, 196);
    ctx.font = '19px system-ui, sans-serif';
    ctx.fillStyle = '#ffe9c9';
    ctx.fillText('Thanksgiving is coming. The farmer is behind you, the oven is lit,', VIEW.width / 2, 246);
    ctx.fillText('and the carving knife is already out. Run 1,500 m to the forest!', VIEW.width / 2, 274);
    ctx.fillStyle = '#ffffff';
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillText('SPACE / ↑ / CLICK — jump (twice for a double jump)      ↓ — slide under branches', VIEW.width / 2, 322);
    ctx.fillText('Eat corn for points, grab golden feathers, dodge ovens, fences and falling knives.', VIEW.width / 2, 348);
    ctx.fillText('P — pause      R — restart      M — mute', VIEW.width / 2, 374);
    if (best > 0) {
      ctx.fillStyle = '#ffd23e';
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.fillText(`BEST SCORE ${best}`, VIEW.width / 2, 412);
    }
    const blink = Math.floor(state.time * 2) % 2 === 0;
    if (blink) {
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 24px system-ui, sans-serif';
      ctx.fillText('— PRESS SPACE OR CLICK TO START —', VIEW.width / 2, 462);
    }
  }

  function drawOver(state, best) {
    const metres = Math.floor(state.distancePx / PX_PER_M);
    if (state.ending === 'escaped') {
      panel('ESCAPED!', [
        `You made it to the Freedom Forest — ${metres} m in ${state.time.toFixed(1)} s.`,
        `Score ${Math.floor(state.score)}   •   Best ${Math.max(best, Math.floor(state.score))}`,
        'The turkey lives to gobble another day.',
        'Press R or click to run again.',
      ], '#2ecc71');
    } else {
      panel('CAUGHT!', [
        `The farmer got you at ${metres} m — so close to the forest.`,
        `Score ${Math.floor(state.score)}   •   Best ${Math.max(best, Math.floor(state.score))}`,
        'Next time, jump the ovens and slide the branches.',
        'Press R or click to run again.',
      ], '#e74c3c');
    }
  }

  function draw(state, screen, best, muted) {
    // The title is a menu, not a moment of the run: pin its sky to a bright
    // morning instead of the dawn the run starts in.
    const progress = screen === SCREEN_TITLE ? 0.35 : Math.min(1, state.distancePx / (GOAL_M * PX_PER_M));
    const blink = Math.floor(state.time * 6) % 2 === 0;
    ctx.clearRect(0, 0, VIEW.width, VIEW.height);
    sky(progress);
    clouds(state.distancePx);
    distantFarm(state.distancePx, progress);
    fenceLine(state.distancePx);
    ground(state.distancePx);
    // Pickups and obstacles, behind the turkey.
    for (const pk of state.pickups) drawPickup(pk, state.time);
    for (const ob of state.obstacles) drawObstacle(ob, state.distancePx);
    // The farmer, then the turkey.
    drawFarmer(PLAYER_X - state.farmerGap, GROUND_Y, state.player.phase);
    drawTurkey(PLAYER_X, state.player.y, state.player.phase, state.player.slide > 0, state.player.invulnerable, blink);
    drawParticles(state);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHud(state, best, muted);
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    else if (screen === SCREEN_OVER) drawOver(state, best);
    else if (screen === SCREEN_PAUSED) {
      panel('PAUSED', ['Take a breath. The farmer is waiting.', 'Press P or click to keep running.'], '#f1c40f');
    }
  }

  return { draw, resize };
}
